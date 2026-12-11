import sys
import hashlib
import tempfile
import unittest
from pathlib import Path

import fitz

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
from pant_pdf_gate import audit, run


def approved_hash(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def fixture(path, *, broken, false_claim=False):
    doc = fitz.open()
    cover = doc.new_page()
    cover.insert_text((90, 120), "Capa ficticia")
    lines = [f"Trecho ficticio {i:02d} com palavras repetidas para o teste de paginação." for i in range(22)]
    pivot = 14 if broken else 11
    for number, rows in enumerate((lines[:pivot], lines[pivot:]), 1):
        page = doc.new_page()
        if not broken or number == 1:
            page.insert_text((70, 55), "SUPERNEUROPED")
        for index, line in enumerate(rows):
            page.insert_text((70, 140 + index * 24), line)
        page.insert_text((490, 800), f"fl. {number} de 2")
        if false_claim and number == 2:
            page.insert_text((70, 780), "assinatura digital em validar.iti.gov.br")
        elif number == 2:
            page.insert_text((70, 780), "assinatura digital pendente")
    doc.save(path)
    doc.close()


class PantPdfGateTest(unittest.TestCase):
    def test_gate_detects_missing_header_residual_and_false_digital_claim(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            fixture(pdf, broken=True, false_claim=True)
            issues = audit(pdf)["issues"]
            self.assertIn("page_3:header_missing", issues)
            self.assertIn("page_3:digital_signature_claim_without_signature", issues)
            self.assertTrue(any(issue.startswith("page_3:residual_page_") for issue in issues))

    def test_one_rerender_requires_identical_source_and_body(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            corrected = Path(tmp) / "corrected.pdf"
            source = Path(tmp) / "approved.md"
            fixture(pdf, broken=True)
            fixture(corrected, broken=False)
            source.write_text("Texto ficticio aprovado", encoding="utf-8")
            result = run(pdf, source, [sys.executable, "-c", "import shutil,sys;shutil.copyfile(sys.argv[1],sys.argv[2])", str(corrected), "{output}"], approved_sha256=approved_hash(source))
            self.assertEqual(result["attempts"], 1)
            self.assertEqual(result["status"], "passed")
            self.assertEqual(source.read_text(encoding="utf-8"), "Texto ficticio aprovado")
            self.assertEqual(result["after"]["issues"], [])

    def test_false_digital_claim_is_not_retried(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            corrected = Path(tmp) / "corrected.pdf"
            source = Path(tmp) / "approved.md"
            fixture(pdf, broken=True, false_claim=True)
            fixture(corrected, broken=False)
            source.write_text("Texto ficticio aprovado", encoding="utf-8")
            result = run(pdf, source, [sys.executable, "-c", "import shutil,sys;shutil.copyfile(sys.argv[1],sys.argv[2])", str(corrected), "{output}"], approved_sha256=approved_hash(source))
            self.assertEqual(result["status"], "blocked")
            self.assertEqual(result["attempts"], 0)
            self.assertIn("page_3:digital_signature_claim_without_signature", result["after"]["issues"])

    def test_visible_signature_status_change_still_requires_approval(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            corrected = Path(tmp) / "corrected.pdf"
            source = Path(tmp) / "approved.md"
            fixture(pdf, broken=True)
            fixture(corrected, broken=False, false_claim=True)
            source.write_text("Texto ficticio aprovado", encoding="utf-8")
            result = run(pdf, source, [sys.executable, "-c", "import shutil,sys;shutil.copyfile(sys.argv[1],sys.argv[2])", str(corrected), "{output}"], approved_sha256=approved_hash(source))
            self.assertEqual(result["attempts"], 1)
            self.assertEqual(result["status"], "blocked")
            self.assertIn("visible_digital_statement_changed_requires_new_approval", result["after"]["issues"])

    def test_changed_body_is_blocked_after_layout_retry(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            corrected = Path(tmp) / "corrected.pdf"
            source = Path(tmp) / "approved.md"
            fixture(pdf, broken=True)
            fixture(corrected, broken=False)
            doc = fitz.open(corrected)
            doc[1].insert_text((70, 670), "EXTRA SYNTHETIC WORD")
            changed = Path(tmp) / "changed.pdf"
            doc.save(changed)
            doc.close()
            source.write_text("Synthetic approved text", encoding="utf-8")
            command = [sys.executable, "-c", "import shutil,sys;shutil.copyfile(sys.argv[1],sys.argv[2])", str(changed), "{output}"]
            result = run(pdf, source, command, approved_sha256=approved_hash(source))
            self.assertEqual(result["status"], "blocked")
            self.assertIn("clinical_text_changed_requires_new_approval", result["after"]["issues"])

    def test_geometry_and_folio_are_checked_on_every_content_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "geometry.pdf"
            fixture(pdf, broken=False)
            doc = fitz.open(pdf)
            doc[1].insert_text((9, 600), "Fora")
            doc[1].insert_text((70, 640), "Colisao")
            doc[1].insert_text((73, 641), "Outra")
            doc[2].add_redact_annot(fitz.Rect(485, 785, 580, 811), fill=(1, 1, 1))
            doc[2].apply_redactions()
            doc.save(pdf.with_name("modified.pdf"))
            doc.close()
            issues = audit(pdf.with_name("modified.pdf"))["issues"]
            self.assertIn("page_2:margin", issues)
            self.assertIn("page_2:text_overlap", issues)
            self.assertIn("page_3:folio_invalid", issues)

    def test_retry_rejects_missing_or_mismatched_approval_hash(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "before.pdf"
            source = Path(tmp) / "source.md"
            fixture(pdf, broken=True)
            source.write_text("Synthetic source", encoding="utf-8")
            command = [sys.executable, "-c", "raise Exception('must not execute')"]
            for digest, issue in ((None, "approved_sha256_required"), ("0" * 64, "approved_sha256_mismatch")):
                result = run(pdf, source, command, approved_sha256=digest)
                self.assertEqual(result["attempts"], 0)
                self.assertIn(issue, result["after"]["issues"])

    def test_spaced_header_and_false_claim_even_with_pending_statement(self):
        with tempfile.TemporaryDirectory() as tmp:
            pdf = Path(tmp) / "spaced.pdf"
            fixture(pdf, broken=False, false_claim=True)
            doc = fitz.open(pdf)
            doc[1].add_redact_annot(fitz.Rect(68, 40, 240, 68), fill=(1, 1, 1))
            doc[1].apply_redactions()
            doc[1].insert_text((70, 55), "S U P E R N E U R O P E D")
            doc[2].insert_text((70, 760), "assinatura digital pendente")
            modified = Path(tmp) / "modified.pdf"
            doc.save(modified)
            doc.close()
            issues = audit(modified)["issues"]
            self.assertNotIn("page_2:header_missing", issues)
            self.assertIn("page_3:digital_signature_claim_without_signature", issues)


if __name__ == "__main__":
    unittest.main()

