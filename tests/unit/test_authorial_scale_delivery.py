"""Blank-template delivery contract; no real SMTP or account mutation."""
import copy
import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("delivery", ROOT / "scripts/authorial_scale_delivery.py")
delivery = importlib.util.module_from_spec(spec)
spec.loader.exec_module(delivery)

class DeliveryTest(unittest.TestCase):
    def setUp(self):
        self.rows = json.loads((ROOT / "client/src/data/authorialMonitoring.json").read_text(encoding="utf-8"))
    def test_originals_are_already_sent(self):
        receipts = json.loads((ROOT / "config/authorial-mail-bootstrap.json").read_text(encoding="utf-8"))
        originals = json.loads((ROOT / "tests/fixtures/authorial-originals-20260905.json").read_text(encoding="utf-8"))
        self.assertEqual(len(originals), 3)
        self.assertEqual(delivery.select_pending(originals, receipts["receipts"]), [])
    def test_reviewed_originals_require_updated_delivery(self):
        receipts = json.loads((ROOT / "config/authorial-mail-bootstrap.json").read_text(encoding="utf-8"))
        originals = [r for r in self.rows if r["id"] in {"afi12-sdg", "sdrd12-sdg", "sarf12-sdg"}]
        self.assertEqual(len(originals), 3)
        self.assertTrue(all(r.get("clinicalReviewStatus") == "reviewed" for r in originals))
        self.assertEqual(delivery.select_pending(originals, receipts["receipts"]), originals)
    def test_reviewed_originals_require_their_own_receipts(self):
        spec = importlib.util.spec_from_file_location("prepare", ROOT / "scripts/prepare_authorial_delivery_sources.py")
        prepare = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(prepare)
        originals = json.loads((ROOT / "tests/fixtures/authorial-originals-20260905.json").read_text(encoding="utf-8"))
        path = ROOT / "client/src/data/authorialMonitoringReview20260908.json"
        overlay = json.loads(path.read_text(encoding="utf-8"))
        overlay["overrides"] = {r["id"]: overlay["overrides"][r["id"]] for r in originals}
        reviewed = prepare.apply_overlays(copy.deepcopy(originals), [(path, overlay)])
        receipts = json.loads((ROOT / "config/authorial-mail-bootstrap.json").read_text(encoding="utf-8"))["receipts"]
        self.assertEqual(delivery.select_pending(reviewed, receipts), reviewed)
        for original, revised in zip(originals, reviewed):
            self.assertEqual(revised["deliveryReview"]["predecessorFingerprint"], delivery.fingerprint(original))
            self.assertNotEqual(delivery.fingerprint(original), delivery.fingerprint(revised))
            key = delivery.fingerprint(revised)
            with self.assertRaisesRegex(RuntimeError, "resultado incerto"):
                delivery.select_pending([revised], {**receipts, key: {"status": "pending"}})
            self.assertEqual(delivery.select_pending([revised], {**receipts, key: {"status": "smtp_accepted"}}), [])
    def test_future_model_remains_pending(self):
        row = copy.deepcopy(self.rows[0]); row["id"] = "fixture-novo-modelo"
        receipts = json.loads((ROOT / "config/authorial-mail-bootstrap.json").read_text(encoding="utf-8"))
        self.assertEqual(delivery.select_pending([row], receipts["receipts"]), [row])
    def test_fingerprint_order_independent(self):
        self.assertEqual(delivery.fingerprint(self.rows[0]), delivery.fingerprint(dict(reversed(list(self.rows[0].items())))))
    def test_content_change_changes_fingerprint(self):
        changed = copy.deepcopy(self.rows[0]); changed["items"][0]["text"] += " Exemplo sintético."
        self.assertNotEqual(delivery.fingerprint(changed), delivery.fingerprint(self.rows[0]))
    def test_editorial_review_reuses_predecessor_receipt_when_delivery_content_is_unchanged(self):
        row = copy.deepcopy(self.rows[0])
        predecessor = delivery.fingerprint(row)
        predecessor_delivery = delivery.delivery_content_fingerprint(row)
        row["reviewProvenance"] = "Synthetic editorial review."
        row["deliveryReview"] = {
            "predecessorFingerprint": predecessor,
            "predecessorDeliveryFingerprint": predecessor_delivery,
            "deliveryContentChanged": False,
        }
        receipts = {predecessor: {"status": "sent_via_gmail"}}
        self.assertEqual(delivery.select_pending([row], receipts), [])

    def test_rendered_review_status_is_delivery_content(self):
        row = copy.deepcopy(self.rows[0])
        before = delivery.delivery_content_fingerprint(row)
        row["clinicalReviewStatus"] = "reviewed" if row.get("clinicalReviewStatus") != "reviewed" else "pending"
        self.assertNotEqual(delivery.delivery_content_fingerprint(row), before)

    def test_predecessor_receipt_never_hides_delivery_content_change(self):
        row = copy.deepcopy(self.rows[0])
        predecessor = delivery.fingerprint(row)
        predecessor_delivery = delivery.delivery_content_fingerprint(row)
        row["items"][0]["text"] += " Synthetic clinical change."
        row["deliveryReview"] = {
            "predecessorFingerprint": predecessor,
            "predecessorDeliveryFingerprint": predecessor_delivery,
            "deliveryContentChanged": False,
        }
        receipts = {predecessor: {"status": "sent_via_gmail"}}
        self.assertEqual(delivery.select_pending([row], receipts), [row])

    def test_pending_never_retries(self):
        with self.assertRaisesRegex(RuntimeError, "resultado incerto"):
            delivery.select_pending(self.rows, {delivery.fingerprint(self.rows[0]): {"status": "pending"}})
    def test_unknown_receipt_blocks(self):
        with self.assertRaises(ValueError):
            delivery.select_pending(self.rows, {delivery.fingerprint(self.rows[0]): {"status": "unknown"}})
    def test_missing_transport_fails_explicitly(self):
        with patch.dict(os.environ, {}, clear=True), self.assertRaisesRegex(RuntimeError, "BLOCKED_EXTERNAL_SCALE_MAIL"):
            delivery.smtp_settings()
    def test_no_plaintext_smtp(self):
        config = {"SMTP_HOST": "smtp.invalid", "SMTP_PORT": "25", "SMTP_USERNAME": "fixture", "SMTP_PASSWORD": "fixture", "SMTP_FROM": "sender@example.invalid"}
        with patch.dict(os.environ, config), self.assertRaises(ValueError): delivery.smtp_settings()
    def test_duplicate_items_block(self):
        row = copy.deepcopy(self.rows[0]); row["items"][1]["id"] = row["items"][0]["id"]
        with self.assertRaises(ValueError): delivery.validate(row)
    def test_nonstring_version_blocks(self):
        row = copy.deepcopy(self.rows[0]); row["version"] = 1
        with self.assertRaises(ValueError): delivery.validate(row)
    def test_qualitative_does_not_acquire_total(self):
        row = {"id": "fixture-diario", "version": "1.0", "sourceType": "autoral_diario", "validationStatus": "nao_validado_psicometricamente", "items": [{"id": "1", "text": "Item sintético."}], "scoring": {"totalScoreEnabled": True}}
        with self.assertRaisesRegex(ValueError, "não pode ganhar total"):
            delivery.validate(row)
    def test_daily_canonical_id_is_accepted_without_normalization(self):
        row = {
            "id": "NEUROPED-DIARIO-20260905-006",
            "version": "1.0.0",
            "sourceType": "autoral_diario",
            "validationStatus": "nao_validado_psicometricamente",
            "items": [{"id": "CT01", "text": "Item sintético."}],
            "responseOptions": [{"code": "N", "label": "Não observado", "value": 0}],
            "timeframe": "Últimos sete dias.",
            "scoring": {"totalScoreEnabled": False},
        }
        before = delivery.fingerprint(row)
        self.assertIs(delivery.validate(row), row)
        self.assertEqual(row["id"], "NEUROPED-DIARIO-20260905-006")
        self.assertEqual(delivery.fingerprint(row), before)
    def test_daily_id_contract_rejects_malformed_uppercase_ids(self):
        row = {
            "id": "NEUROPED-DIARIO-2026-09-05-006",
            "version": "1.0.0",
            "sourceType": "autoral_diario",
            "validationStatus": "nao_validado_psicometricamente",
            "items": [{"id": "CT01", "text": "Item sintético."}],
            "responseOptions": [{"code": "N", "label": "Não observado", "value": 0}],
            "timeframe": "Últimos sete dias.",
            "scoring": {"totalScoreEnabled": False},
        }
        with self.assertRaisesRegex(ValueError, "ID de instrumento inválido"):
            delivery.validate(row)
    def test_render_pdf_is_real_and_deterministic(self):
        with tempfile.TemporaryDirectory() as temp:
            first = Path(temp)/"one.pdf"; second = Path(temp)/"two.pdf"
            delivery.render_pdf(self.rows, first); delivery.render_pdf(self.rows, second)
            self.assertTrue(first.read_bytes().startswith(b"%PDF-"))
            self.assertGreater(len(first.read_bytes()), 10000)
            self.assertEqual(first.read_bytes(), second.read_bytes())
    def test_vs1_source_preserves_unscored_no(self):
        row = next(r for r in self.rows if r["id"] == "irritabilidade-desregulacao-vs1")
        self.assertTrue(row["responseLabels"][-1].startswith("NO"))
        self.assertIn(len(row["responseLabels"]) - 1, row["unscoredOptionIndexes"])
        self.assertIn("NO", row["scoringNote"])
    def test_pending_artifacts_exist_before_transport_preflight(self):
        row = copy.deepcopy(self.rows[0]); row["id"] = "fixture-novo-arquivo"
        with tempfile.TemporaryDirectory() as temp:
            total = delivery.render_pending_artifacts([row], {}, Path(temp))
            files = list(Path(temp).glob("*.pdf"))
            self.assertEqual(total, 1)
            self.assertEqual(len(files), 2)
            self.assertTrue(all(p.read_bytes().startswith(b"%PDF-") for p in files))
    def test_uncertain_receipt_preserves_fresh_pdfs_but_blocks_all_transport(self):
        uncertain, fresh = copy.deepcopy(self.rows[:2])
        uncertain["id"], fresh["id"] = "fixture-recibo-incerto", "fixture-novo-pdf"
        receipts = {delivery.fingerprint(uncertain): {"status": "pending"}}
        with (
            tempfile.TemporaryDirectory() as temp,
            patch.object(delivery, "load_records", return_value=[uncertain, fresh]),
            patch.object(delivery, "ReceiptStore") as store,
            patch.object(delivery, "smtp_settings") as config,
            patch.object(delivery, "send_records") as send,
            patch("sys.argv", ["authorial_scale_delivery.py", "--send", "--output", temp]),
        ):
            store.return_value.data = {"receipts": receipts}
            with self.assertRaisesRegex(RuntimeError, "resultado incerto"):
                delivery.main()
            outputs = list(Path(temp).glob("*.pdf"))
            self.assertEqual(len(outputs), 2)
            self.assertTrue(any(p.name.startswith("fixture-novo-pdf-") for p in outputs))
            self.assertTrue(all(p.read_bytes().startswith(b"%PDF-") for p in outputs))
            self.assertFalse(any("incerto" in p.name for p in outputs))
            config.assert_not_called()
            send.assert_not_called()
            store.return_value.save.assert_not_called()

    def test_empty_receipt_fails_closed_in_both_modes(self):
        row = self.rows[0]
        receipts = {delivery.fingerprint(row): {}}
        with self.assertRaisesRegex(ValueError, "Estado de recibo desconhecido"):
            delivery.select_pending([row], receipts)
        with tempfile.TemporaryDirectory() as temp, self.assertRaisesRegex(ValueError, "Estado de recibo desconhecido"):
            delivery.render_pending_artifacts([row], receipts, Path(temp))

    def test_only_uncertain_receipt_is_not_reported_as_empty_success(self):
        row = self.rows[0]
        receipts = {delivery.fingerprint(row): {"status": "pending"}}
        with (
            tempfile.TemporaryDirectory() as temp,
            patch.object(delivery, "load_records", return_value=[row]),
            patch.object(delivery, "ReceiptStore") as store,
            patch.object(delivery, "smtp_settings") as config,
            patch("sys.argv", ["authorial_scale_delivery.py", "--send", "--output", temp]),
        ):
            store.return_value.data = {"receipts": receipts}
            with self.assertRaisesRegex(RuntimeError, "resultado incerto"):
                delivery.main()
            self.assertEqual(list(Path(temp).glob("*.pdf")), [])
            config.assert_not_called()

    def test_smtp_acceptance_with_failed_receipt_cannot_trigger_blind_retry(self):
        class Store:
            def __init__(self):
                self.data = {"receipts": {}}
                self.durable = {"receipts": {}}
                self.calls = 0

            def save(self):
                self.calls += 1
                if self.calls == 2:
                    raise RuntimeError("synthetic receipt write failure")
                self.durable = copy.deepcopy(self.data)

        class SMTP:
            def __init__(self):
                self.calls = 0

            def ehlo(self): pass
            def login(self, *_): pass
            def close(self): pass
            def send_message(self, _msg):
                self.calls += 1
                return {}

        store, smtp = Store(), SMTP()
        config = {"SMTP_HOST": "smtp.invalid", "SMTP_PORT": "465", "SMTP_USERNAME": "fixture", "SMTP_PASSWORD": "fixture", "SMTP_FROM": "sender@example.invalid"}
        row = self.rows[0]
        with tempfile.TemporaryDirectory() as temp, patch.object(delivery.smtplib, "SMTP_SSL", return_value=smtp) as connect:
            with self.assertRaisesRegex(RuntimeError, "synthetic receipt write failure"):
                delivery.send_records([row], store, Path(temp), config)
            self.assertEqual(smtp.calls, 1)
            self.assertEqual(store.durable["receipts"][delivery.fingerprint(row)]["status"], "pending")
            recovered = Store()
            recovered.data = copy.deepcopy(store.durable)
            with self.assertRaisesRegex(RuntimeError, "resultado incerto"):
                delivery.send_records([row], recovered, Path(temp), config)
            self.assertEqual(smtp.calls, 1)
            connect.assert_called_once()

    def test_tls_mime_and_receipt_order(self):
        class Store:
            data = {"receipts": {}}
            saves = []
            def save(self): self.saves.append(copy.deepcopy(self.data))
        class SMTP:
            message = None
            def ehlo(self): pass
            def login(self, *_): pass
            def close(self): pass
            def send_message(self, msg): self.message=msg; return {}
        store = Store(); smtp = SMTP()
        cfg = {"SMTP_HOST": "smtp.invalid", "SMTP_PORT": "465", "SMTP_USERNAME": "fixture", "SMTP_PASSWORD": "fixture", "SMTP_FROM": "sender@example.invalid"}
        with tempfile.TemporaryDirectory() as temp, patch.object(delivery.smtplib, "SMTP_SSL", return_value=smtp):
            self.assertEqual(delivery.send_records(self.rows[:1], store, Path(temp), cfg), 1)
        self.assertEqual(smtp.message["To"], "jadsonfraga@hotmail.com")
        self.assertEqual(len(list(smtp.message.iter_attachments())), 2)
        self.assertTrue(all(x.get_content_type()=="application/pdf" for x in smtp.message.iter_attachments()))
        self.assertEqual(next(iter(store.saves[0]["receipts"].values()))["status"], "pending")
        self.assertEqual(next(iter(store.saves[1]["receipts"].values()))["status"], "smtp_accepted")

if __name__ == "__main__": unittest.main()
