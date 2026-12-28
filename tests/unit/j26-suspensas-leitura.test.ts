// J26 suspensas até a leitura do Dr. (28/12/2026): saem do banco, do filtro e
// da aplicação, mas a ficha e os itens continuam no app, sem nada apagado.
import assert from "node:assert/strict";
import {
  allScales,
  allScalesComFichas,
  J26_SUSPENSAS_ATE_LEITURA_DO_DR,
  PENDENCIA_J26_LEITURA_DO_DR,
  getDeliveredInteractiveItemCount,
} from "../../client/src/data/scaleFilter";
import { aplicacaoInterativaLiberada } from "../../client/src/data/advancedFilterLogic";

assert.equal(J26_SUSPENSAS_ATE_LEITURA_DO_DR.size, 34, "a lista tem exatamente 34 escalas");
for (const id of J26_SUSPENSAS_ATE_LEITURA_DO_DR) {
  assert.match(id, /^j26-\d{3}$/);
  assert.ok(!allScales.some((s) => s.id === id), `${id} não aparece no banco nem no filtro`);
  const ficha = allScalesComFichas.find((s) => s.id === id);
  assert.ok(ficha, `${id} mantém a ficha documental`);
  assert.equal(ficha.implementationStatus, "metadata_only");
  assert.equal(ficha.pendente_validacao_clinica, true);
  assert.equal(ficha.pendencia, PENDENCIA_J26_LEITURA_DO_DR);
  assert.equal(aplicacaoInterativaLiberada(ficha), false, `${id} não abre a aplicação`);
  assert.ok(getDeliveredInteractiveItemCount(id) > 0, `${id} mantém os itens no acervo`);
}
// J26 fora da lista seguem como estavam.
assert.ok(allScales.some((s) => s.id === "j26-001"), "j26-001 segue no banco");
console.log("j26-suspensas-leitura: OK");
