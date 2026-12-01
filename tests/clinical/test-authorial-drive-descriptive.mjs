import assert from "node:assert/strict";
import { authorialDrive2026OperationalItems } from "../../client/src/data/interactiveScaleItemsDrive2026Autorais.ts";
import { interactiveScaleItems, makeInteractiveConfig } from "../../client/src/data/interactiveScaleItems.ts";
import { allScales, allScalesComFichas } from "../../client/src/data/scaleFilter.ts";
import { getScaleScoringDisplay } from "../../client/src/lib/scaleScoringDisplay.ts";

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

// O acervo autoral legado ainda contém faixas percentuais sem norma registrada.
// Uma soma bruta pode ser guardada para rastreabilidade, mas não pode gerar
// gravidade, normalidade ou diagnóstico. O teste percorre o catálogo operacional
// para incluir automaticamente definições novas com a mesma fragilidade.
const authorialPercentageBands = allScales.filter((scale) => {
  const definition = interactiveScaleItems[scale.id];
  return scale.licencaUso === "autoral" && !definition?.descriptiveDomainSummary &&
    definition?.bands.some((band) => band.minPct > 0);
});
assert.ok(authorialPercentageBands.length >= 95, "o catálogo perdeu parte da linha de base autoral de 95 instrumentos");

for (const scale of authorialPercentageBands) {
  const definition = interactiveScaleItems[scale.id];
  const config = makeInteractiveConfig(scale, definition);
  assert.match(getScaleScoringDisplay(scale), /não há ponto de corte psicométrico validado/i,
    `${scale.id}: catálogo exibido sem corte arbitrário`);
  assert.equal(config.instrumentVersion, "authorial-descriptive-v2", `${scale.id}: nova interpretação versionada`);
  const absent = Object.fromEntries(definition.domains.flatMap((domain, domainIndex) =>
    domain.items.map((_, itemIndex) => [`${domainIndex}-${itemIndex}`, 0]),
  ));
  const present = Object.fromEntries(definition.domains.flatMap((domain, domainIndex) =>
    domain.items.map((item, itemIndex) => [
      `${domainIndex}-${itemIndex}`,
      typeof item !== "string" && item.sentinel ? 0 : definition.labels.length - 1,
    ]),
  ));
  const low = config.onCalculate(absent);
  const high = config.onCalculate(present);
  assert.equal(low.classification, high.classification, `${scale.id}: soma não define gravidade`);
  assert.match(low.classification ?? "", /descritivo.*sem ponto de corte/i, `${scale.id}: sem faixa normativa`);
  assert.match(low.description, /sem validação|sem ponto de corte/i, `${scale.id}: limitações explícitas`);
  assert.ok(low.domainResults?.every((domain) => /descritivo|sentinela/i.test(domain.classification)),
    `${scale.id}: domínios sem gravidade arbitrária`);
  const unanswered = config.onCalculate({});
  assert.ok(unanswered.domainResults?.every((domain) => /sem respostas|sentinelas/i.test(domain.classification)),
    `${scale.id}: falta de resposta não equivale a ausência observada`);

  for (const [domainIndex, domain] of definition.domains.entries()) {
    for (const [itemIndex, item] of domain.items.entries()) {
      if (typeof item === "string" || !item.sentinel) continue;
      const option = item.sentinel.positiveOptionIndexes[0];
      const sentinelOnly = config.onCalculate({ ...absent, [`${domainIndex}-${itemIndex}`]: option });
      assert.equal(sentinelOnly.total, low.total, `${scale.id}: item sentinela fora da soma`);
    }
  }
}

const validatedControl = allScales.find((scale) => scale.id === "nddie");
assert.ok(validatedControl);
const validatedConfig = makeInteractiveConfig(validatedControl, interactiveScaleItems.nddie);
assert.notEqual(validatedConfig.instrumentVersion, "authorial-descriptive-v2", "escala não autoral preservada");
assert.equal(getScaleScoringDisplay(validatedControl), validatedControl.scoringCutoff ?? "",
  "metadado de escala não autoral preservado");

const ipnTea = allScales.find((scale) => scale.id === "ipn-tea-familia-100");
const ipnTeaConfig = makeInteractiveConfig(ipnTea, interactiveScaleItems[ipnTea.id]);
const missingOpportunity = ipnTeaConfig.onCalculate({ "0-0": 4 });
const observedAbsent = ipnTeaConfig.onCalculate({ "0-0": 0 });
assert.equal(missingOpportunity.total, 0, "N/O não acrescenta pontos");
assert.equal(observedAbsent.total, 0, "ausência observada pode ter soma zero");
assert.match(missingOpportunity.domainResults[0].classification, /sem respostas/i,
  "N/O fica distinto de ausência observada");
assert.match(observedAbsent.domainResults[0].classification, /itens respondidos/i);
