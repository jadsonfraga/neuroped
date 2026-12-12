import assert from "node:assert/strict";
import test from "node:test";
import { buildToolReportItems } from "../../client/src/lib/toolReportProntuario";

test("grava o texto da ferramenta literalmente, uma seção por item", () => {
  const items = buildToolReportItems([
    { label: "Resumo factual para a consulta", text: "Linha 1\nLinha 2" },
    { label: "Registro completo", text: "  Registro\ncom espaços internos  " },
  ]);
  assert.deepEqual(items, [
    { question: "Resumo factual para a consulta", answer: "Linha 1\nLinha 2" },
    { question: "Registro completo", answer: "Registro\ncom espaços internos" },
  ]);
});

test("ignora seção vazia e não inventa conteúdo", () => {
  assert.deepEqual(buildToolReportItems([{ label: "Registro", text: "   " }]), []);
});

test("divide texto longo em partes sem perder nenhum caractere", () => {
  const text = ["aaaa", "bbbb", "cccc", "dddddddddddd"].join("\n");
  const items = buildToolReportItems([{ label: "Registro", text }], 10);
  assert.ok(items.length > 1);
  items.forEach((item, index) => {
    assert.equal(item.question, `Registro (parte ${index + 1} de ${items.length})`);
    assert.ok(item.answer.length <= 10);
  });
  const rebuilt = items.map((item) => item.answer);
  assert.equal(rebuilt.join("\n").replace(/\n/g, ""), text.replace(/\n/g, ""));
});
