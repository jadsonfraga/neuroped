// Regressão (auditoria 12/12/2026): a Pragmática ia ao prontuário com o nome
// "NeuroPed Social Mind" e listava como não aplicadas as tarefas de teoria da
// mente; a opção tocada pela criança apagava a resposta digitada.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { tasksForAge } from "../../client/src/features/social-mind/bank";
import {
  buildSocialMindRows, mergeChildChoice, pragmaticaTitle, socialMindRecordTitle, socialMindTitle,
} from "../../client/src/features/social-mind/reportRows";
import type { AssessmentEntry } from "../../client/src/features/social-mind/taskTypes";

test("nome do registro segue a tela usada", () => {
  assert.equal(socialMindRecordTitle(false), socialMindTitle);
  assert.equal(socialMindRecordTitle(true), pragmaticaTitle);
  assert.match(pragmaticaTitle, /Pragmática/);
  const src = readFileSync("client/src/features/social-mind/SocialMindReport.tsx", "utf8");
  assert.ok(!src.includes("scaleName={socialMindTitle}"));
});

test("relatório da Pragmática lista só tarefas de pragmática", () => {
  const pragmatics = tasksForAge(60).filter(t => t.domain === "pragmatics");
  const other = tasksForAge(60).filter(t => t.domain !== "pragmatics");
  assert.ok(pragmatics.length > 0 && other.length > 0, "premissa: a faixa tem os dois domínios");
  const task = pragmatics[0];
  const entry: AssessmentEntry = {
    taskId: task.id, outcome: "independent", modality: "oral", response: "Resposta ficcional",
    mediation: "", interference: "", notes: "", controlResults: task.controls.map(() => "pass"),
  };
  const rows = buildSocialMindRows(60, [entry], undefined, true);
  const text = rows.map(r => r.question).join("\n");
  for (const t of other) assert.ok(!text.includes(t.id), `tarefa fora do recorte listada: ${t.id}`);
  for (const t of pragmatics) assert.ok(text.includes(t.id), `tarefa do recorte ausente: ${t.id}`);
  assert.match(rows[0].answer, /Recorte desta sessão: Pragmática/);
  // Sessão completa do Social Mind continua listando todas.
  const full = buildSocialMindRows(60, [entry]).map(r => r.question).join("\n");
  for (const t of other) assert.ok(full.includes(t.id));
});

test("escolha da criança não apaga o que o profissional digitou", () => {
  assert.equal(mergeChildChoice("", "Ele ficou triste"), "Escolha na tela da criança: Ele ficou triste");
  assert.equal(mergeChildChoice("Disse que o amigo chorou", undefined), "Disse que o amigo chorou");
  const once = mergeChildChoice("Disse que o amigo chorou", "Triste");
  assert.equal(once, "Disse que o amigo chorou\nEscolha na tela da criança: Triste");
  assert.equal(mergeChildChoice(once, "Bravo"), "Disse que o amigo chorou\nEscolha na tela da criança: Bravo");
  const src = readFileSync("client/src/features/social-mind/SocialMind.tsx", "utf8");
  assert.ok(!src.includes("response: choice ?? currentDraft.response"));
});
