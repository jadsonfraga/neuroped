import assert from "node:assert/strict";
import {
  MockPrescriptionProvider,
  assertPrescriptionAllowed,
  requiresSncrNumbering,
  validateDraft,
  type PrescriptionDraft,
} from "../../shared/mevoPrescription";
import { clinicFeatureDefault } from "../../shared/clinicFeatures";

const draft: PrescriptionDraft = {
  clinicId: "clinica-sintetica",
  patientId: "paciente-sintetico",
  encounterId: "atendimento-sintetico",
  prescriberId: "prescritor-sintetico",
  kind: "controle_especial",
  draftId: "rascunho-1",
  items: [{ medicamento: "Medicamento Sintético", apresentacao: "10 mg", posologia: "1x/dia", quantidade: "30" }],
};

// Flag nasce desligada; sem parceria não há emissão real.
assert.equal(clinicFeatureDefault("mevo_prescription"), false);
const mock = new MockPrescriptionProvider();
assert.throws(
  () => assertPrescriptionAllowed({ flagEnabled: false, provider: mock, syntheticTest: true }),
  /MEVO_DISABLED/,
);
assert.throws(
  () => assertPrescriptionAllowed({ flagEnabled: true, provider: mock, syntheticTest: false }),
  /MEVO_NOT_CONNECTED/,
);
assertPrescriptionAllowed({ flagEnabled: true, provider: mock, syntheticTest: true });

// Validação e SNCR.
assert.deepEqual(validateDraft(draft), []);
assert.ok(validateDraft({ ...draft, items: [] }).length > 0);
assert.equal(requiresSncrNumbering("notificacao_b2"), true);
assert.equal(requiresSncrNumbering("controle_especial"), false);

// Emissão mock idempotente: repetir não duplica, numeração nunca inventada.
const first = await mock.issue(draft, "2026-12-12T10:00:00-03:00");
const again = await mock.issue(draft, "2026-12-12T10:01:00-03:00");
assert.equal(first.status, "emitida");
assert.equal(again.externalId, first.externalId);
assert.equal(first.sncrNumber, null);
assert.ok(first.pharmacyAccessUrl?.includes("mock.invalid"));
assert.deepEqual(first.history.map((h) => h.status), ["aguardando_assinatura", "emitida"]);

// Erro de envio não grava emissão parcial e a retentativa usa o mesmo rascunho.
const mock2 = new MockPrescriptionProvider();
mock2.failNextIssue = true;
const failed = await mock2.issue(draft, "2026-12-12T10:02:00-03:00");
assert.equal(failed.status, "erro_envio");
assert.equal(failed.externalId, null);
const retried = await mock2.issue(draft, "2026-12-12T10:03:00-03:00");
assert.equal(retried.status, "emitida");
assert.equal(retried.draftId, draft.draftId);

// Cancelamento idempotente; dispensada não cancela.
const cancelled = await mock.cancel(first, "2026-12-12T11:00:00-03:00", "prescritor-sintetico");
assert.equal(cancelled.status, "cancelada");
assert.equal((await mock.cancel(cancelled, "2026-12-12T11:01:00-03:00", "prescritor-sintetico")).status, "cancelada");
await assert.rejects(
  () => mock.cancel({ ...first, status: "dispensada" }, "2026-12-12T12:00:00-03:00", "prescritor-sintetico"),
  /ALREADY_DISPENSED/,
);

// Regressão 2026-12-12: mesmo draftId com outro paciente/itens não devolve
// a receita anterior em silêncio; é conflito explícito.
await assert.rejects(
  () =>
    mock.issue(
      {
        ...draft,
        patientId: "outro-paciente-sintetico",
        items: [{ medicamento: "Outro Sintético", apresentacao: "5 mg", posologia: "2x/dia", quantidade: "10" }],
      },
      "2026-12-12T12:30:00-03:00",
    ),
  /PRESCRIPTION_DRAFT_CONFLICT/,
);
// Repetir o conteúdo idêntico continua idempotente (mesmo registro).
assert.equal((await mock.issue(draft, "2026-12-12T12:31:00-03:00")).status, "cancelada");

// Regressão 2026-12-12: notificação sem numeração SNCR do provedor nunca
// sai como "emitida" com sncrNumber null; bloqueia sem inventar número.
for (const kind of ["notificacao_a", "notificacao_b1", "notificacao_b2", "notificacao_especial"] as const) {
  await assert.rejects(
    () => new MockPrescriptionProvider().issue({ ...draft, draftId: `sncr-${kind}`, kind }, "2026-12-12T12:32:00-03:00"),
    /PRESCRIPTION_SNCR_UNAVAILABLE/,
  );
}

// Validação: vínculo só com espaços e item sem apresentação são inválidos.
assert.ok(validateDraft({ ...draft, patientId: "   " }).length > 0);
assert.ok(
  validateDraft({ ...draft, items: [{ ...draft.items[0], apresentacao: " " }] }).length > 0,
);

console.log("mevo-prescription: OK");
