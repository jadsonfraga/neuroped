import assert from "node:assert/strict";
import test from "node:test";
import { fresh, session, socialNotObserved, socialNoOpportunity, socialObservedAfterSupport, socialObservationLines, socialStopped } from "../../client/src/components/observacao-social/session.ts";

test("escolha explícita da idade e navegação não inferem observação clínica", () => {
  assert.equal(fresh.band, null);
  assert.equal(session(fresh, { type: "open", scene: 0 }), fresh);
  const start = session(fresh, { type: "age", band: 5 });
  const prepare = session(start, { type: "open", scene: 1 });
  assert.equal(prepare.stage, "prepare");
  const record = session(prepare, { type: "stage", stage: "record" });
  assert.deepEqual(record.records, {});
});
test("revisitar, editar, apagar e encerrar preservam o vínculo com cada atividade", () => {
  let state = session(fresh, { type: "age", band: 0 });
  state = session(state, { type: "edit", field: "reaction", value: "Exemplo A" });
  state = session(state, { type: "open", scene: 2 });
  state = session(state, { type: "edit", field: "context", value: "Exemplo B" });
  state = session(state, { type: "stage", stage: "review" });
  assert.equal(state.records["0/0"].reaction, "Exemplo A");
  assert.equal(state.records["0/2"].context, "Exemplo B");
  state = session(state, { type: "edit", field: "context", value: " " });
  assert.deepEqual(Object.keys(state.records), ["0/0"]);
  assert.deepEqual(session(state, { type: "reset" }), fresh);
});

test("idade fica vinculada à sessão após o primeiro registro", () => {
  let state = session(fresh, { type: "age", band: 1 });
  state = session(state, { type: "edit", field: "context", value: "Observação sintética" });
  assert.equal(session(state, { type: "age", band: 5 }), state);
});
test("anotação de vídeo fica separada da observação presencial e da hipótese", () => {
  let state = session(fresh, { type: "age", band: 0 });
  state = session(state, { type: "edit", field: "reaction", value: "Ao vivo" });
  state = session(state, { type: "edit", field: "video", value: "Vídeo 1 · 00:04 — gesto" });
  state = session(state, { type: "edit", field: "interpretation", value: "Possível convite" });
  assert.equal(state.records["0/0"].reaction, "Ao vivo");
  assert.equal(state.records["0/0"].interpretation, "Possível convite");
  assert.match(state.records["0/0"].video, /00:04/);
  const cleared = session(state, {type: "edit", field: "video", value: ""});
  assert.equal(cleared.records["0/0"].video, "");
  assert.equal(cleared.records["0/0"].reaction, "Ao vivo");
});
test("marca de tempo identifica o vídeo e rejeita duração indefinida", async () => {
  const { videoStamp } = await import("../../client/src/components/observacao-social/session.ts");
  assert.equal(videoStamp(2, 64.8), "Vídeo 2 · 01:04");
  assert.equal(videoStamp(1, Infinity), null);
  assert.equal(videoStamp(1, -1), null);
});

test("modalidade, apoio e limite descrevem fatos independentes", () => {
  let state = session(fresh, { type: "age", band: 2 });
  state = session(state, { type: "edit", field: "condition", value: socialObservedAfterSupport });
  state = session(state, { type: "toggle-modality", modality: "symbols" });
  state = session(state, { type: "toggle-modality", modality: "gesture" });
  state = session(state, { type: "edit", field: "reaction", value: "Indicou a figura da bola." });
  state = session(state, { type: "edit", field: "accessSupport", value: "Adulto modelou uma vez e aguardou." });
  state = session(state, { type: "edit", field: "context", value: "Não houve oportunidade de observar em grupo." });
  assert.deepEqual(socialObservationLines(state.records["2/0"]), [
    socialObservedAfterSupport,
    "Observação direta: Indicou a figura da bola.",
    "Modalidade observada: Gesto ou apontar; Figuras, símbolos ou prancha (CAA).",
    "Apoio oferecido: Adulto modelou uma vez e aguardou.",
    "Contexto e limites: Não houve oportunidade de observar em grupo.",
  ]);
  state = session(state, { type: "open", scene: 1 });
  state = session(state, { type: "toggle-modality", modality: "speech" });
  assert.equal(state.records["2/1"], undefined, "a modalidade não abre um registro sem interação observada");
});

test("parar ou não ter oportunidade não se transforma em resposta nem em déficit", () => {
  let state = session(fresh, { type: "age", band: 2 });
  state = session(state, { type: "edit", field: "condition", value: socialObservedAfterSupport });
  state = session(state, { type: "toggle-modality", modality: "symbols" });
  state = session(state, { type: "edit", field: "accessSupport", value: "A prancha estava disponível." });
  for (const condition of [socialStopped, socialNoOpportunity, socialNotObserved]) {
    const changed = session(state, { type: "edit", field: "condition", value: condition });
    assert.deepEqual(socialObservationLines(changed.records["2/0"]), [
      condition,
      "Apoio oferecido: A prancha estava disponível.",
      "Este registro não permite concluir ausência de habilidade.",
    ]);
    assert.equal(session(changed, { type: "toggle-modality", modality: "speech" }), changed);
    const corrected = session(changed, { type: "edit", field: "condition", value: socialObservedAfterSupport });
    assert.deepEqual(corrected.records["2/0"].modalities, ["symbols"], "correção recupera a anotação manual");
  }
  assert.deepEqual(session(state, { type: "reset" }), fresh);
});

test("desmarcar uma condição remove as modalidades vinculadas e não deixa registro vazio", () => {
  let state = session(fresh, { type: "age", band: 2 });
  state = session(state, { type: "edit", field: "condition", value: socialObservedAfterSupport });
  state = session(state, { type: "toggle-modality", modality: "symbols" });
  state = session(state, { type: "edit", field: "condition", value: "" });
  assert.deepEqual(state.records, {});
});
