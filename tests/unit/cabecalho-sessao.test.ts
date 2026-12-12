import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScaleResponseText, sessionHeaderLines } from "../../client/src/lib/scaleResponseReport";

const start = new Date(Date.UTC(2026, 0, 5, 12, 0, 0)) // 09:00 em America/Recife;
const end = new Date(Date.UTC(2026, 0, 5, 12, 18, 0));

test("sem sessão, o registro não muda", () => {
  assert.deepEqual(sessionHeaderLines(undefined, end), []);
  const text = buildScaleResponseText({ scaleName: "Escala fictícia", items: [{ question: "Q", answer: "A" }], applicationDate: end });
  assert.doesNotMatch(text, /Conduzido por|Duração|Situação/);
});

test("sessão completa: início, duração, quem conduziu e situação", () => {
  assert.deepEqual(sessionHeaderLines({ startedAt: start, conductedBy: "Aplicadora Teste", completed: 10, planned: 10 }, end), [
    "Início: 09:00", "Duração: 18 min", "Conduzido por: Aplicadora Teste", "Situação: concluída (10 de 10)",
  ]);
});

test("sessão encerrada antes do fim mostra onde parou; dados ausentes ficam explícitos", () => {
  const lines = sessionHeaderLines({ completed: 6, planned: 10 }, end);
  assert.deepEqual(lines, ["Conduzido por: Não informado", "Situação: encerrada antes do fim, parou em 6 de 10"]);
  const text = buildScaleResponseText({ scaleName: "DIRECT-5", items: [{ question: "Q", answer: "A" }], applicationDate: end, session: { startedAt: start, completed: 6, planned: 10 } });
  assert.match(text, /Início: 09:00\nDuração: 18 min\nConduzido por: Não informado\nSituação: encerrada antes do fim, parou em 6 de 10\nItens registrados/);
});

test("início inválido ou posterior ao fim não gera duração", () => {
  assert.deepEqual(sessionHeaderLines({ startedAt: "x", conductedBy: " " }, end), ["Conduzido por: Não informado"]);
  assert.ok(!sessionHeaderLines({ startedAt: new Date(Date.UTC(2026, 0, 5, 13)), conductedBy: "A" }, end).some(l => l.startsWith("Duração")));
});
