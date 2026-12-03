import assert from "node:assert/strict";
import test from "node:test";
import { tabletExamCards } from "../../client/src/data/assistantTabletExam";
import { motorGuideForBand, motorLimits } from "../../client/src/data/assistantTabletMotor";

test("as 17 faixas têm micro-observações próprias, e faixa desconhecida não herda recomendação", () => {
  const guides = Object.keys(tabletExamCards).map(motorGuideForBand);
  assert.equal(guides.length, 17);
  assert.equal(new Set(guides.map(guide => guide?.observe)).size, 17);
  for (const [index, guide] of guides.entries()) {
    assert.ok(guide?.title && guide.observe && guide.record);
    assert.equal(guide.mode, index < 8 ? "spontaneous" : "voluntary");
  }
  assert.equal(motorGuideForBand("20 anos"), undefined);
  assert.equal(motorGuideForBand("constructor"), undefined);
});
test("o painel não trata força, tônus e reflexos como medidas de tablet", () => {
  assert.match(motorLimits, /não mede força, tônus, reflexos/);
  assert.match(motorLimits, /não use resistência/);
});
