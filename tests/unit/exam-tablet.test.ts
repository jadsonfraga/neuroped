import assert from "node:assert/strict";
import test from "node:test";
import { examExamples } from "../../client/src/data/clinicalAssistantGuide";
import { tabletExamCards, tabletReviewLines } from "../../client/src/data/assistantTabletExam";

test("trilha virtual cobre as 17 faixas e 34 convites, dois em cada faixa", () => {
  assert.deepEqual(Object.keys(tabletExamCards), Object.keys(examExamples));
  const cards = Object.values(tabletExamCards).flat();
  assert.equal(cards.length, 34);
  assert.equal(new Set(cards.map(c => c.title)).size, 34);
  for (const [band, pair] of Object.entries(tabletExamCards)) {
    assert.equal(pair.length, 2, band);
    for (const c of pair) {
      assert.ok(c.prepare.length > 24 && c.say.length > 8 && c.observe.length > 24 && c.limit.length > 24, c.title);
      assert.ok(c.frames.length >= 2 && c.frames.every(f => f.icons.length > 0 && f.caption.length > 8), c.title);
      assert.ok(!Object.hasOwn(c, "materials"), c.title);
    }
  }
});

test("antes dos 2 anos os estímulos orientam o adulto; não há prancha para o bebê", () => {
  const bands = Object.values(tabletExamCards);
  assert.ok(bands.slice(0, 8).flat().every(card => card.audience === "adult" && !card.draw));
  assert.ok(bands.slice(8).flat().every(card => card.audience === "participant"));
});

test("abrir recurso não fabrica observação; modalidades e limites preservados", () => {
  const example = tabletExamCards["2 anos"][1];
  assert.deepEqual(tabletReviewLines(example, []), []);
  const audited = tabletReviewLines(example, ["Sem oportunidade de observar."]);
  assert.match(audited[0], /tablet/i);
  assert.ok(audited.includes("Sem oportunidade de observar."));
  assert.ok(audited.includes("Limite da atividade: " + example.limit));
});

test("modo tablet ligado ao guia existente sem mixar materiais e registros", async () => {
  const { readFileSync } = await import("node:fs");
  const page = readFileSync(new URL("../../client/src/pages/exame-via-assistente.tsx", import.meta.url), "utf8");
  const card = readFileSync(new URL("../../client/src/components/TabletExamCard.tsx", import.meta.url), "utf8");
  assert.match(page, /<TabsTrigger value="tablet" disabled=\{hasRecords\}[^]*?Só tablet/);
  assert.match(page, /if \(!hasRecords && \(value === "presence" \|\| value === "tablet"\)\) setMode\(value\)/);
  assert.match(page, /mode === "presence"[^]*?ExamResourceChecklist/);
  assert.match(page, /tabletReviewLines\(card, lines\)/);
  assert.match(page, /TabletExamActivity/);
  assert.match(card, /Somente para a equipe: não exiba a tela à criança/);
  assert.match(card, /prefers-reduced-motion/);
  assert.doesNotMatch(card, /localStorage|sessionStorage|fetch\(|analytics|indexedDB|https?:\/\//);
});
