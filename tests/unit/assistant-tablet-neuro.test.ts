import assert from "node:assert/strict";
import test from "node:test";
import { tabletExamCards } from "../../client/src/data/assistantTabletExam";
import { briefNeuroForBand, neuroDomains } from "../../client/src/data/assistantTabletNeuro";

test("cinco domínios em cada uma das 17 faixas; tônus e plantar não são testados na tela", () => {
  assert.equal(neuroDomains.length, 5);
  const cranial = new Set<string>();
  for (const band of Object.keys(tabletExamCards)) {
    const guide = briefNeuroForBand(band);
    assert.ok(guide, band);
    assert.equal(guide.length, 5);
    assert.deepEqual(guide.map(x => x.id), neuroDomains.map(x => x.id));
    assert.equal(guide.find(x => x.id === "tone")?.status, "presencial");
    assert.equal(guide.find(x => x.id === "plantar")?.status, "presencial");
    assert.match(guide.find(x => x.id === "plantar")?.observe ?? "", /Não estimule/);
    assert.match(guide.find(x => x.id === "balance")?.limit ?? "", /não testar equilíbrio/i);
    cranial.add(guide.find(x => x.id === "cranial")?.observe ?? "");
  }
  assert.ok(cranial.size >= 12);
  assert.equal(briefNeuroForBand(""), undefined);
  assert.equal(briefNeuroForBand("constructor"), undefined);
});
