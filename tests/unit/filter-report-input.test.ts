import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestReportSignals } from "../../client/src/lib/filterReportInput";

const ids = (value: string) => suggestReportSignals(value).map(s => s.id);
test("negação, contexto familiar e passado não são sintomas atuais", () => {
  assert.deepEqual(ids("A mãe tem sonolência diurna. Nega crises, mas desperta várias vezes à noite."), ["sono-despertares"]);
  assert.deepEqual(ids("Aos três anos apresentava sonolência diurna; atualmente isso não ocorre."), []);
  assert.deepEqual(ids("Sem queixa de sonolência diurna ou despertares noturnos frequentes."), []);
  assert.deepEqual(ids("Hipótese de sonolência diurna a investigar."), []);
  assert.deepEqual(ids("Sonolência diurna negada pelo pai."), []);
});
test("separa os trechos e preserva sua redação", () => {
  const result = suggestReportSignals("Em casa demora a dormir. A escola relata sono diurno.");
  assert.deepEqual(result.map(s => [s.id, s.evidence]), [
    ["sono-inicio-demorado", "Em casa demora a dormir"],
    ["sono-sonolencia-diurna", "A escola relata sono diurno"],
  ]);
});
test("não usa contexto de medicação como achado e conserva relato explícito", () => {
  assert.deepEqual(ids("Em uso de risperidona para sonolência diurna."), []);
  assert.deepEqual(ids("Em uso de risperidona. O pai relata sonolência diurna após mudança de horário."), ["sono-sonolencia-diurna"]);
  assert.deepEqual(ids("O pai relata que não aponta para mostrar objetos."), ["tea-nao-aponta"]);
});
