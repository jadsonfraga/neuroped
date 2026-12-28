// J26 sem fonte original: saída decidida pelo Dr. em 28/12/2026 ("seguir a
// tabela inteira"). As 34 saem do banco, do filtro e da aplicação; 17 apontam
// a substituta, 2 saem por duplicidade e 15 aguardam a leitura do Dr.
// Nada é apagado: ficha, itens e classificação ficam no app.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  allScales,
  allScalesComFichas,
  J26_SAIDA_DECIDIDA_PELO_DR,
  J26_SUSPENSAS_ATE_LEITURA_DO_DR,
  PENDENCIA_J26_LEITURA_DO_DR,
  pendenciaJ26,
  getDeliveredInteractiveItemCount,
} from "../../client/src/data/scaleFilter";
import { aplicacaoInterativaLiberada } from "../../client/src/data/advancedFilterLogic";
import { searchScaleCatalog } from "../../client/src/lib/scaleSearch";

const saidas = Object.values(J26_SAIDA_DECIDIDA_PELO_DR);
assert.equal(J26_SUSPENSAS_ATE_LEITURA_DO_DR.size, 34, "34 escalas");
assert.equal(saidas.filter((s) => s.saida === "substituida").length, 17);
assert.equal(saidas.filter((s) => s.saida === "retirada").length, 2);
assert.equal(saidas.filter((s) => s.saida === "aguarda_leitura").length, 15);

for (const [id, saida] of Object.entries(J26_SAIDA_DECIDIDA_PELO_DR)) {
  assert.match(id, /^j26-\d{3}$/);
  assert.ok(!allScales.some((s) => s.id === id), `${id} não aparece no banco nem no filtro`);
  const ficha = allScalesComFichas.find((s) => s.id === id);
  assert.ok(ficha, `${id} mantém a ficha documental`);
  assert.equal(ficha.implementationStatus, "metadata_only");
  assert.equal(ficha.pendente_validacao_clinica, true);
  assert.equal(ficha.pendencia, pendenciaJ26(id));
  assert.equal(aplicacaoInterativaLiberada(ficha), false, `${id} não abre a aplicação`);
  assert.ok(getDeliveredInteractiveItemCount(id) > 0, `${id} mantém os itens no acervo`);
  if (saida.saida === "substituida") {
    assert.ok(saida.substitutas.length > 0);
    for (const alt of saida.substitutas) {
      assert.ok(allScales.some((s) => s.id === alt), `${id}: substituta ${alt} aplicável no app`);
    }
    assert.match(ficha.pendencia ?? "", /Substituída por/);
  } else if (saida.saida === "retirada") {
    assert.ok(J26_SAIDA_DECIDIDA_PELO_DR[saida.duplicaDe], `${id} duplica outra J26 do mesmo lote`);
    assert.match(ficha.pendencia ?? "", /Retirada por duplicar/);
  } else {
    assert.equal(ficha.pendencia, PENDENCIA_J26_LEITURA_DO_DR);
  }
}
assert.ok(allScales.some((s) => s.id === "j26-001"), "j26-001 segue no banco");

// Os termos das J26 substituídas levam à substituta na busca do filtro.
for (const [termo, alvo] of [
  ["atenção compartilhada", "q-chat-10"],
  ["comunicação alternativa", "cfcs"],
  ["flexibilidade", "adapta-18-sdg"],
  ["inclusão escolar", "porta-20-sdg"],
  ["higiene do sono", "ritmo-sono-20-sdg"],
] as const) {
  const ids = searchScaleCatalog(allScales, termo).map((hit) => hit.scale.id);
  assert.ok(ids.slice(0, 5).includes(alvo), `${termo}: ${alvo} entre os 5 primeiros`);
  assert.ok(!ids.some((id) => J26_SAIDA_DECIDIDA_PELO_DR[id]), `${termo}: nenhuma J26 suspensa na busca`);
}

const page = readFileSync("client/src/pages/generic-scale.tsx", "utf8");
assert.match(page, /data-testid="j26-substitutas"/);
assert.match(page, /J26_SAIDA_DECIDIDA_PELO_DR\[scaleId/);
console.log("j26-suspensas-leitura: OK");
