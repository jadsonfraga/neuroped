#!/usr/bin/env python3
"""Read-only PANT PDF gate and one controlled, source-preserving rerender.

This is an external candidate for a V12 integration. It does not alter a sealed
kit, approve clinical text, sign a PDF, or release a document by itself.
"""

import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

import fitz


FOLIO = re.compile(r"fl\.\s*(\d+)\s+de\s+(\d+)", re.I)
DIGITAL_CLAIM = re.compile(r"assinad[oa]\s+digitalmente|assinatura digital em validar\.iti", re.I)
PENDING = re.compile(r"assinatura digital pendente", re.I)
RECOVERABLE = ("header_missing", "footer_missing", "folio_invalid", "margin", "text_overlap", "residual_page_")


def normalized_letters(value):
    return re.sub(r"\s+", "", value).casefold()


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def body_lines(page, header):
    height = page.rect.height
    lines = []
    # Clip individual lines, not whole blocks: one block can cross a page zone.
    for block in page.get_text("dict")["blocks"]:
        for line in block.get("lines", []):
            if line["bbox"][3] <= 105 or line["bbox"][1] >= height - 65:
                continue
            text = "".join(span["text"] for span in line["spans"]).strip()
            if text:
                lines.append(text)
    return lines


def clinical_fingerprint(pdf, header):
    """Compare literal body text across layout changes, ignoring page furniture."""
    with fitz.open(pdf) as doc:
        return " ".join(" ".join(line for page in list(doc)[1:] for line in body_lines(page, header)).split())


def digital_statement(pdf):
    with fitz.open(pdf) as doc:
        text = " ".join(page.get_text() for page in doc)
    return (bool(DIGITAL_CLAIM.search(text)), bool(PENDING.search(text)))


def audit(pdf, *, header="SUPERNEUROPED", residual_chars=600):
    issues = []
    with fitz.open(pdf) as doc:
        count = len(doc)
        if count < 2:
            issues.append("missing_content_page")
        # A signature field alone is not an embedded cryptographic signature.
        has_signature = bool(doc.get_sigflags() & 2) and any(
            widget.field_type == fitz.PDF_WIDGET_TYPE_SIGNATURE
            and bool(doc.xref_get_key(widget.xref, "V")[1].strip())
            for page in doc for widget in (page.widgets() or ())
        )
        for index, page in enumerate(doc):
            if index == 0:
                continue
            n = index + 1
            full_text = page.get_text()
            top = page.get_textbox(fitz.Rect(0, 0, page.rect.width, min(110, page.rect.height)))
            bottom = page.get_textbox(fitz.Rect(0, page.rect.height - 65, page.rect.width, page.rect.height))
            if normalized_letters(header) not in normalized_letters(top):
                issues.append(f"page_{n}:header_missing")
            folios = FOLIO.findall(bottom)
            if (str(index), str(count - 1)) not in folios:
                issues.append(f"page_{n}:folio_invalid")
            if not bottom.strip() or not FOLIO.search(bottom):
                issues.append(f"page_{n}:footer_missing")
            words = sorted(page.get_text("words"), key=lambda word: (round(word[1], 1), word[0]))
            body_words = []
            for word in words:
                x0, y0, x1, y1, value = word[:5]
                if 110 <= y0 <= page.rect.height - 100:
                    if x0 < 40 or x1 > page.rect.width - 40 or y1 > page.rect.height - 60:
                        issues.append(f"page_{n}:margin")
                    body_words.append((fitz.Rect(x0, y0, x1, y1), value))
            # Only substantial intersection between distinct words is actionable.
            for i, (a, av) in enumerate(body_words):
                for b, bv in body_words[i + 1:]:
                    if b.y0 > a.y1:
                        break
                    area = (a & b).get_area()
                    if av != bv and area > min(a.get_area(), b.get_area()) * .35:
                        issues.append(f"page_{n}:text_overlap")
                        break
                if f"page_{n}:text_overlap" in issues:
                    break
            if DIGITAL_CLAIM.search(full_text) and not has_signature:
                issues.append(f"page_{n}:digital_signature_claim_without_signature")
        if count > 1:
            chars = len("".join(body_lines(doc[-1], header)))
            if chars < residual_chars:
                issues.append(f"page_{count}:residual_page_{chars}_chars")
    return {"pdf_sha256": sha256(pdf), "pages": count, "issues": sorted(set(issues))}


def run(pdf, source, retry_command=None, header="SUPERNEUROPED", residual_chars=600, approved_sha256=None):
    baseline = audit(pdf, header=header, residual_chars=residual_chars)
    result = {"before": baseline, "after": baseline, "attempts": 0, "status": "passed" if not baseline["issues"] else "blocked"}
    if not baseline["issues"] or not retry_command:
        return result
    if any(not any(marker in issue for marker in RECOVERABLE) for issue in baseline["issues"]):
        return result
    if not approved_sha256 or not re.fullmatch(r"[0-9a-f]{64}", approved_sha256):
        result["after"] = {**baseline, "issues": baseline["issues"] + ["approved_sha256_required"]}
        return result
    # The caller supplies a renderer command with {source} and {output} tokens.
    # The renderer writes a separate candidate; the original PDF is untouched.
    source = Path(source)
    source_digest = sha256(source)
    if source_digest != approved_sha256:
        result["after"] = {**baseline, "issues": baseline["issues"] + ["approved_sha256_mismatch"]}
        return result
    candidate = Path(pdf).with_name(Path(pdf).stem + ".retry.pdf")
    if candidate.exists():
        raise FileExistsError(candidate)
    command = [arg.replace("{source}", str(source)).replace("{output}", str(candidate)) for arg in retry_command]
    result["attempts"] = 1
    subprocess.run(command, check=True, timeout=120)
    if sha256(source) != source_digest:
        raise RuntimeError("Approved source bytes changed during rerender")
    if not candidate.is_file():
        raise RuntimeError("Renderer did not create the candidate PDF")
    result["after"] = audit(candidate, header=header, residual_chars=residual_chars)
    if clinical_fingerprint(pdf, header) != clinical_fingerprint(candidate, header):
        result["after"]["issues"].append("clinical_text_changed_requires_new_approval")
    if digital_statement(pdf) != digital_statement(candidate):
        result["after"]["issues"].append("visible_digital_statement_changed_requires_new_approval")
    result["status"] = "passed" if not result["after"]["issues"] else "blocked"
    result["candidate"] = str(candidate)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--source", type=Path, help="Frozen approved source; required for retry")
    parser.add_argument("--approved-sha256", help="SHA-256 of the exactly approved source bytes")
    parser.add_argument("--header", default="SUPERNEUROPED")
    parser.add_argument("--residual-chars", type=int, default=600)
    parser.add_argument("--retry-command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.retry_command and not args.source:
        parser.error("--source is required with --retry-command")
    report = run(args.pdf, args.source, args.retry_command, args.header, args.residual_chars, args.approved_sha256)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    raise SystemExit(0 if report["status"] == "passed" else 2)


if __name__ == "__main__":
    main()

