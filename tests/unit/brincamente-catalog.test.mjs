import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const catalog = new URL("../../shared/brincamente/catalog.json", import.meta.url);
const groups = [
  "pareamento-identico", "pareamento-relacao", "memoria-visual",
  "atencao-instrucao", "emocoes", "cores-formas", "letras-numeros",
];
test("14 atividades autorais: duas dificuldades por objetivo, com guia e duas rodadas", async () => {
  const bank = JSON.parse(await readFile(catalog, "utf8"));
  assert.equal(bank.length, 14);
  assert.equal(new Set(bank.map(a => a.id)).size, bank.length);
  const bands = await readFile(new URL("../../shared/cognitiva.ts", import.meta.url), "utf8");
  const available = [...bands.matchAll(/id: "(b\d+)", label: "[^"]+", min: (\d+), max: (\d+)/g)]
    .map(([, id, min, max]) => ({ id, min: Number(min), max: Number(max) }));
  for (const group of groups) {
    const activities = bank.filter(a => a.group === group);
    assert.deepEqual(activities.map(a => a.level), ["primeiros-passos", "mais-escolhas"]);
    assert.ok(available.find(b => b.id === activities[0].fromBand).min <= available.find(b => b.id === activities[1].fromBand).min);
    for (const a of activities) {
      assert.ok(a.title.length >= 8);
      assert.ok(available.some(b => b.id === a.fromBand && b.min >= 24));
      assert.ok(available.some(b => b.id === a.toBand && b.max < 216));
      assert.ok(available.find(b => b.id === a.fromBand).min <= available.find(b => b.id === a.toBand).min);
      for (const key of ["present", "observe", "whenToStop", "praise", "withoutScreen"]) {
        assert.ok(typeof a.guide[key] === "string" && a.guide[key].length > 20, a.id + ": " + key);
      }
      assert.equal(a.rounds.length, 2);
      assert.notEqual(a.rounds[0].options[0].label, a.rounds[1].options[0].label);
      for (const round of a.rounds) {
        assert.ok(round.prompt.length >= 12);
        assert.equal(round.options.length, a.level === "primeiros-passos" ? 2 : 3);
        assert.equal(new Set(round.options.map(o => o.label)).size, round.options.length);
        assert.ok(round.options.every(o => o.label && o.symbol));
        assert.ok(round.stimulus?.label && round.stimulus?.symbol);
        assert.equal("answer" in round, false, "Não há pontuação nem gabarito automático");
      }
    }
  }
});
