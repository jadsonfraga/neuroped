/**
 * Escore exibido e identificação de rascunho (falhas médias de 2026-12-11):
 * SNAP-IV e GAD-7 respondidos por completo não mostravam pontuação, a lista
 * de respostas aparecia duplicada e o rascunho restaurado não dizia de
 * quando era nem quantas respostas trazia (sem paciente vinculado).
 *
 * Rodar: node --import tsx --test tests/unit/scale-score-draft.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { snapRawScores } from "../../client/src/data/scales";
import { config as gad7Config } from "../../client/src/pages/gad7";
import {
  createScaleDraftEnvelope,
  restoreScaleDraft,
} from "../../client/src/lib/scaleDraftCore";

test("SNAP-IV: soma bruta total e por subescala, sem classificação", () => {
  const allMax = Object.fromEntries(
    Array.from({ length: 18 }, (_, index) => [index, 3]),
  );
  assert.deepEqual(snapRawScores(allMax), {
    inattention: 27,
    hyperactivity: 27,
    total: 54,
  });
  const allZero = Object.fromEntries(
    Array.from({ length: 18 }, (_, index) => [index, 0]),
  );
  assert.deepEqual(snapRawScores(allZero), {
    inattention: 0,
    hyperactivity: 0,
    total: 0,
  });
  // Itens 1–9 = desatenção; 10–18 = hiperatividade/impulsividade.
  assert.deepEqual(snapRawScores({ 0: 2, 8: 1, 9: 3, 17: 3 }), {
    inattention: 3,
    hyperactivity: 6,
    total: 9,
  });
  assert.deepEqual(snapRawScores({}), {
    inattention: 0,
    hyperactivity: 0,
    total: 0,
  });
});

test("GAD-7: regra existente calcula total e classificação; tela opta por exibir", () => {
  assert.equal(gad7Config.showScore, true);
  const allMax = Object.fromEntries(
    Array.from({ length: 7 }, (_, index) => [`0-${index}`, 3]),
  );
  const result = gad7Config.onCalculate(allMax);
  assert.equal(result.total, 21);
  assert.equal(result.classification, "Ansiedade Grave");
  const allZero = Object.fromEntries(
    Array.from({ length: 7 }, (_, index) => [`0-${index}`, 0]),
  );
  assert.equal(gad7Config.onCalculate(allZero).total, 0);
  assert.equal(gad7Config.onCalculate(allZero).classification, "Ansiedade Mínima");
});

test("resultado não duplica a lista de respostas", () => {
  const generic = readFileSync("client/src/components/GenericScale.tsx", "utf8");
  const snap = readFileSync("client/src/pages/snap.tsx", "utf8");
  // A transcrição por extenso fica só no ClinicalReport; o card próprio
  // "Perguntas e respostas" foi removido das duas telas.
  assert.doesNotMatch(generic, />\s*Perguntas e respostas\s*</);
  assert.doesNotMatch(snap, />\s*Perguntas e respostas\s*</);
  assert.match(generic, /data-testid="scale-score-result"/);
  assert.match(snap, /data-testid="snap-score-result"/);
  assert.match(snap, /soma bruta/i);
});

test("rascunho restaurado informa quando foi salvo", async () => {
  const savedAt = Date.UTC(2026, 11, 11, 13, 32);
  const store = {
    async get() {
      return createScaleDraftEnvelope(1, { "0-0": 2 }, savedAt);
    },
    async set() {
      return true;
    },
    async clear() {},
  };
  const restored = await restoreScaleDraft({
    store,
    storageKey: "scale-draft:test",
    schemaVersion: 1,
    sanitize: (value) => value as Record<string, number>,
    hasContent: (value) => Object.keys(value).length > 0,
    createEmpty: () => ({}),
  });
  assert.equal(restored.restored, true);
  assert.equal(restored.restoredAt, savedAt);

  const empty = await restoreScaleDraft({
    store: { ...store, async get() { return null; } },
    storageKey: "scale-draft:test",
    schemaVersion: 1,
    sanitize: (value) => value as Record<string, number>,
    hasContent: (value) => Object.keys(value).length > 0,
    createEmpty: () => ({}),
  });
  assert.equal(empty.restored, false);
  assert.equal(empty.restoredAt, null);
});

test("aviso de rascunho identifica vínculo e pede confirmação", () => {
  const notice = readFileSync(
    "client/src/components/ScaleDraftLoading.tsx",
    "utf8",
  );
  assert.match(notice, /sem paciente vinculado/);
  assert.match(notice, /Manter respostas/);
  assert.match(notice, /Começar do zero/);
  const generic = readFileSync("client/src/components/GenericScale.tsx", "utf8");
  assert.match(generic, /draftPendingConfirmation/);
  const snap = readFileSync("client/src/pages/snap.tsx", "utf8");
  assert.match(snap, /draftAcknowledged/);
});
