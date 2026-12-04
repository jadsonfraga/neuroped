import assert from "node:assert/strict";
import test from "node:test";
import { amandaPlan } from "../../client/src/features/amanda/plan";
import { describeAmandaCapture, hasAmandaCapture } from "../../client/src/features/amanda/capture";
import { amandaRecordState, amandaTally, amandaTallyLabel } from "../../client/src/features/amanda/observation";
import {
  DIRECT_TAP_LIMIT, advanceDirectRound, describeDirect, directRules, emptyDirectCapture, hasDirectCapture, openDirect, tapDirect,
} from "../../client/src/features/direct5/capture";
import {
  EON_SINGLE_PIECE_LIMIT, adultEonPiece, describeEon, emptyEonSingle, hasEonCapture, openEonSingle, removeEonPiece, revealEonSingle, selectEonPiece,
} from "../../client/src/features/eon-digital/singleMission";
import { eonMissionsForAge } from "../../client/src/features/eon-digital/protocol";

const rules = directRules["d5-48-06"];
const run = <T>(initial: T, ...steps: ((value: T) => T)[]) => steps.reduce((value, step) => step(value), initial);
const piece = (label: string) => ({ art: label.slice(0, 1), label });

test("DIRECT-5 aos 48 meses: toques ficam separados por regra e na ordem em que ocorreram", () => {
  assert.equal(rules.length, 2);
  const capture = run(emptyDirectCapture,
    openDirect, c => tapDirect(c, "🔴"), c => tapDirect(c, "🔴"),
    c => advanceDirectRound(c, rules.length), c => tapDirect(c, "🔵"), c => tapDirect(c, "🔴"));
  assert.deepEqual(capture.taps.map(t => [t.round, t.value]), [[0, "🔴"], [0, "🔴"], [1, "🔵"], [1, "🔴"]]);
  assert.deepEqual(describeDirect(capture, rules), [
    "Tela infantil aberta 1 vez.",
    "Primeira regra · vermelho: 🔴 → 🔴.",
    "Segunda regra · azul: 🔵 → 🔴.",
  ]);
});

test("DIRECT-5: a rodada só avança, reabrir continua na rodada corrente e a reapresentação é marcada", () => {
  const second = run(emptyDirectCapture, openDirect, c => tapDirect(c, "🔴"), c => advanceDirectRound(c, 2));
  assert.equal(advanceDirectRound(second, 2).round, 1, "não passa da última rodada");
  const reopened = run(second, openDirect, c => tapDirect(c, "🔵"));
  assert.equal(reopened.presentations, 2);
  assert.equal(reopened.round, 1);
  assert.deepEqual(describeDirect(reopened, rules), [
    "Tela infantil aberta 2 vezes.",
    "Primeira regra · vermelho: 🔴.",
    "Segunda regra · azul: reapresentação 1: 🔵.",
  ]);
});

test("DIRECT-5: abrir a tela sem toque é preservado e rodada não iniciada não vira resposta", () => {
  const opened = openDirect(emptyDirectCapture);
  assert.equal(hasDirectCapture(emptyDirectCapture), false);
  assert.equal(hasDirectCapture(opened), true);
  assert.deepEqual(describeDirect(emptyDirectCapture, rules), []);
  assert.deepEqual(describeDirect(opened, rules), [
    "Tela infantil aberta 1 vez.",
    "Primeira regra · vermelho: nenhum toque.",
    "Segunda regra · azul: rodada não iniciada.",
  ]);
  assert.deepEqual(describeDirect(run(opened, c => tapDirect(c, "🟡")), undefined), [
    "Tela infantil aberta 1 vez.", "Seleções em ordem: 🟡.",
  ]);
});

test("DIRECT-5: limite de 24 seleções e imutabilidade do estado anterior", () => {
  let capture = openDirect(emptyDirectCapture);
  for (let i = 0; i < DIRECT_TAP_LIMIT + 5; i++) capture = tapDirect(capture, "🔴");
  assert.equal(capture.taps.length, DIRECT_TAP_LIMIT);
  assert.ok(describeDirect(capture, rules).includes(`Limite de ${DIRECT_TAP_LIMIT} seleções atingido.`));
  assert.equal(emptyDirectCapture.taps.length, 0);
  assert.equal(emptyDirectCapture.presentations, 0);
});

test("EON sequência: figura repetida não duplica a sequência, mas o toque fica contado", () => {
  const [crescida, semente, rega] = ["Planta crescida", "Semente brotando", "Regar a planta"].map(piece);
  const state = run(emptyEonSingle, openEonSingle,
    s => selectEonPiece(s, "sequence", semente), s => selectEonPiece(s, "sequence", semente),
    s => selectEonPiece(s, "sequence", rega), s => selectEonPiece(s, "sequence", crescida));
  assert.deepEqual(state.assembled.map(o => o.label), ["Semente brotando", "Regar a planta", "Planta crescida"]);
  assert.equal(state.repeated, 1);
  assert.equal(state.first, "Semente brotando");
  const lines = describeEon(state, "sequence");
  assert.ok(lines.includes("Primeira escolha: Semente brotando."));
  assert.ok(lines.includes("Sequência ao encerrar: Semente brotando → Regar a planta → Planta crescida."));
  assert.ok(lines.some(l => l.startsWith("Toques repetidos em figura já colocada")));
});

test("EON sequência: a primeira escolha e a retirada pela aplicadora permanecem no registro", () => {
  const [a, b] = ["Planta crescida", "Semente brotando"].map(piece);
  const state = run(emptyEonSingle, openEonSingle, s => selectEonPiece(s, "sequence", a), s => selectEonPiece(s, "sequence", b), removeEonPiece);
  assert.deepEqual(state.assembled.map(o => o.label), ["Planta crescida"]);
  assert.equal(state.removed, 1);
  assert.equal(state.first, "Planta crescida");
  assert.ok(state.events.some(e => e.actor === "assistente" && e.action === "Retirada da última peça: Semente brotando"));
  assert.equal(removeEonPiece(emptyEonSingle), emptyEonSingle, "sem peça, nada a retirar");
  const again = selectEonPiece(state, "sequence", b);
  assert.deepEqual(again.assembled.map(o => o.label), ["Planta crescida", "Semente brotando"], "figura retirada pode voltar");
});

test("EON turno e pista: vez da assistente, sem bloqueio de repetição e sem montar peças na pista", () => {
  const [a, b] = [piece("Bloco azul"), piece("Bloco verde")];
  const turn = run(emptyEonSingle, s => selectEonPiece(s, "turn", a));
  assert.equal(turn.adultTurn, true);
  assert.equal(selectEonPiece(turn, "turn", b), turn, "durante a vez da assistente a tela não registra");
  const back = adultEonPiece(turn, b);
  assert.equal(back.adultTurn, false);
  assert.deepEqual(selectEonPiece(back, "turn", a).assembled.map(o => o.label), ["Bloco azul", "Bloco verde", "Bloco azul"]);
  const reveal = run(emptyEonSingle, s => selectEonPiece(s, "reveal", a), revealEonSingle);
  assert.deepEqual(reveal.assembled, []);
  assert.equal(reveal.first, "Bloco azul");
  assert.ok(describeEon(reveal, "reveal").includes("Pista revelada pela aplicadora."));
  assert.ok(!describeEon(reveal, "reveal").some(l => l.startsWith("Sequência")));
});

test("EON: limite de peças, registro vazio e imutabilidade do estado inicial", () => {
  assert.equal(hasEonCapture(emptyEonSingle), false);
  assert.deepEqual(describeEon(emptyEonSingle, "sequence"), []);
  const opened = openEonSingle(emptyEonSingle);
  assert.deepEqual(describeEon(opened, "sequence"), [
    "Tela infantil aberta 1 vez.", "Nenhuma escolha registrada na tela.", "Sequência ao encerrar: vazia.",
    "Ações em ordem: Abertura da tela infantil (assistente).",
  ]);
  let state = opened;
  for (let i = 0; i < EON_SINGLE_PIECE_LIMIT + 4; i++) {
    state = selectEonPiece(state, "turn", piece("P" + i));
    state = { ...state, adultTurn: false };
  }
  assert.equal(state.assembled.length, EON_SINGLE_PIECE_LIMIT);
  assert.equal(adultEonPiece(state, piece("X")), state);
  assert.equal(emptyEonSingle.assembled.length, 0);
  assert.equal(emptyEonSingle.events.length, 0);
  assert.equal(emptyEonSingle.presentations, 0);
});

test("Amanda aos 48 meses: o resumo da etapa mostra o registro do EON e do DIRECT-5", () => {
  const plan = amandaPlan("48");
  assert.ok(plan);
  const eonStep = plan.steps.find(s => s.id === "eon");
  const directStep = plan.steps.find(s => s.id === "direct");
  assert.ok(eonStep?.mission && directStep?.directTask);
  assert.equal(eonStep.mission.kind, "sequence");
  assert.ok(directRules[directStep.directTask.id], "a tarefa de 48 meses declara as duas regras");
  assert.equal(describeAmandaCapture(eonStep, undefined).length, 0);
  assert.equal(hasAmandaCapture({}), false);
  const [crescida, semente] = eonMissionsForAge(4).find(m => m.id === "eon-4-language")!.options;
  const eon = run(emptyEonSingle, openEonSingle, s => selectEonPiece(s, "sequence", semente), s => selectEonPiece(s, "sequence", crescida));
  const direct = run(emptyDirectCapture, openDirect, c => tapDirect(c, "🔴"), c => advanceDirectRound(c, 2), c => tapDirect(c, "🔵"));
  const capture = { eon, direct };
  assert.equal(hasAmandaCapture(capture), true);
  assert.ok(describeAmandaCapture(eonStep, capture).includes("Primeira escolha: Semente brotando."));
  assert.deepEqual(describeAmandaCapture(directStep, capture).slice(1), ["Primeira regra · vermelho: 🔴.", "Segunda regra · azul: 🔵."]);
  assert.deepEqual(describeAmandaCapture(directStep, { eon }), [], "só descreve o que a etapa registrou");
});

test("Amanda: registro da tela infantil sem anotação aparece como parcial, nunca como etapa pulada ou vazia", () => {
  assert.equal(amandaRecordState(undefined, true), "Sem registro nesta etapa");
  assert.equal(amandaRecordState(undefined, true, true), "Anotação parcial · desfecho não registrado");
  assert.equal(amandaRecordState(undefined, false), "Etapa não alcançada");
  assert.equal(amandaRecordState({ outcome: "Observado com apoio", format: "", access: "", support: "", note: "" }, true, true), "Observado com apoio");
});

test("Amanda: a contagem de preenchimento trata registro da tela infantil como anotação parcial", () => {
  const ids = ["warmup", "eon", "tablet", "visual"];
  const done = { warmup: { outcome: "Observado com apoio", format: "", access: "", support: "", note: "" } };
  assert.equal(amandaTallyLabel(amandaTally(ids, done, 2)), "1 etapa com desfecho · 2 sem registro · 1 ainda por vir");
  assert.equal(amandaTallyLabel(amandaTally(ids, done, 2, ["eon"])), "1 etapa com desfecho · 1 com anotação parcial · 1 sem registro · 1 ainda por vir");
  const withOutcome = { eon: { outcome: "Observado após convite", format: "", access: "", support: "", note: "" } };
  assert.equal(amandaTally(ids, withOutcome, 2, ["eon"]).partial, 0, "desfecho da aplicadora prevalece sobre o registro da tela");
});
