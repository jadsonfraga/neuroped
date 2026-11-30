import assert from "node:assert/strict";
import { authorialDrive2026OperationalItems } from "../../client/src/data/interactiveScaleItemsDrive2026Autorais.ts";
import { makeInteractiveConfig } from "../../client/src/data/interactiveScaleItems.ts";
import { allScalesComFichas } from "../../client/src/data/scaleFilter.ts";

const generated = Object.entries(authorialDrive2026OperationalItems).filter(([, definition]) =>
  definition.infoBox?.startsWith("Versão operacional harmonizada"),
);
assert.equal(generated.length, 20);

const mariaClara = authorialDrive2026OperationalItems["escala-maria-clara-ansiedade"];
assert.equal(mariaClara.descriptiveDomainSummary, true);
assert.equal(mariaClara.instrumentVersion, "authorial-descriptive-v2");
assert.deepEqual(mariaClara.bands.map((band) => band.minPct), [0]);

for (const [id, definition] of [...generated, ["escala-maria-clara-ansiedade", mariaClara]]) {
  const catalogEntry = allScalesComFichas.find((scale) => scale.id === id);
  assert.match(catalogEntry?.scoringCutoff ?? "", /^Sem ponto de corte validado\./, `${id}: catálogo sem classificação arbitrária`);
  assert.equal(definition.descriptiveDomainSummary, true, `${id}: apresentação descritiva`);
  assert.equal(definition.instrumentVersion, "authorial-descriptive-v2", `${id}: versão do novo contrato`);
  assert.deepEqual(definition.bands.map((band) => band.minPct), [0], `${id}: sem faixas percentuais arbitrárias`);

  const config = makeInteractiveConfig({ id, name: id, fullName: id }, definition);
  assert.equal(config.instrumentVersion, "authorial-descriptive-v2", `${id}: versão chega à aplicação`);
  const allItems = definition.domains.flatMap((domain, domainIndex) =>
    domain.items.map((_, itemIndex) => `${domainIndex}-${itemIndex}`),
  );
  const absent = Object.fromEntries(allItems.map((key) => [key, 0]));
  const present = Object.fromEntries(allItems.map((key) => [key, 3]));
  const absentResult = config.onCalculate(absent);
  const presentResult = config.onCalculate(present);

  assert.equal(absentResult.classification, presentResult.classification, `${id}: soma não determina gravidade clínica`);
  assert.match(absentResult.classification, /descritivo/i);
  assert.ok(absentResult.domainResults?.every((result) => /descritivo/i.test(result.classification)));
  assert.ok(presentResult.total > absentResult.total, `${id}: respostas originais seguem representadas na soma`);
}
