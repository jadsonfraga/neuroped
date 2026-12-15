import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { participantTerm } from "../../client/src/lib/participantTerm";

const read = (path: string) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

/** Dossiê 11/12/2026, itens 11/16/17/18 — só dados sintéticos, sem validação clínica. */

test("18: linguagem por faixa, sem infantilizar adolescente nem jovem adulto", () => {
  assert.equal(participantTerm(24).adjust, "Ajustar para esta criança");
  assert.equal(participantTerm(143).adjust, "Ajustar para esta criança");
  assert.equal(participantTerm(144).adjust, "Ajustar para este adolescente");
  assert.equal(participantTerm(180).adjust, "Ajustar para este adolescente");
  assert.equal(participantTerm(215).adjust, "Ajustar para este adolescente");
  assert.equal(participantTerm(216).adjust, "Ajustar para este jovem adulto");
  assert.equal(participantTerm(239).adjust, "Ajustar para este jovem adulto");
  assert.equal(participantTerm(180).screen, "Tela do adolescente");
  assert.equal(participantTerm(180).showStimulus, "Mostrar estímulo ao adolescente");
  assert.doesNotMatch(participantTerm(180).howResponds, /criança/);
  // Sem idade conhecida, o padrão histórico dos outros fluxos é preservado.
  assert.equal(participantTerm(undefined).adjust, "Ajustar para esta criança");
  const access = read("client/src/components/AssistantAccess.tsx");
  assert.match(access, /participantTerm\(months\)\.adjust/);
  assert.doesNotMatch(access, />Ajustar para esta criança</);
  const amanda = read("client/src/features/amanda/Amanda.tsx");
  assert.match(amanda, /<AssistantAccess tablet=\{step\.mode === "tablet"\} months=\{plan\.months\} \/>/);
});

test("11: descartar confirma na página, sem depender de window.confirm", () => {
  const amanda = read("client/src/features/amanda/Amanda.tsx");
  assert.match(amanda, /<ConfirmDialog/);
  assert.match(amanda, /confirmLabel="Descartar e iniciar outro"/);
  assert.match(amanda, /cancelLabel="Manter roteiro"/);
  assert.doesNotMatch(amanda, /window\.confirm\("Descartar as anotações/);
});

test("16: Escape não contorna o segurar-1s nas telas infantis da Amanda", () => {
  const access = read("client/src/components/AssistantAccess.tsx");
  assert.match(access, /useEscapeHold\(onClose, adultHold/);
  const amanda = read("client/src/features/amanda/Amanda.tsx");
  assert.match(amanda, /onCancel=\{event => \{ if \(adultHold\) event\.preventDefault\(\); \}\}/);
  const tablet = read("client/src/components/TabletExamCard.tsx");
  assert.match(tablet, /onCancel=\{event => \{ if \(adultHold && !adult\) event\.preventDefault\(\); \}\}/);
  const direct = read("client/src/features/direct5/Direct5.tsx");
  assert.match(direct, /useEscapeHold\(onBack, adultHold/);
});

test("17: controles da aplicadora ficam alcançáveis (rodapé fixo na rolagem interna)", () => {
  const access = read("client/src/components/AssistantAccess.tsx");
  assert.match(access, /sticky bottom-0/);
  const direct = read("client/src/features/direct5/Direct5.tsx");
  assert.match(direct, /sticky top-0/);
});
