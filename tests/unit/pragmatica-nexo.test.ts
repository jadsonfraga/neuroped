// Nexo cena↔faixa↔alvo↔domínio/estação↔registro das cenas animadas de
// pragmática (ordem do Dr. Jadson, 12/12/2026). Dados 100% sintéticos.
import assert from "node:assert/strict";
import test from "node:test";
import { socialMindAgeBands } from "../../shared/social-mind-contract";
import {
  buildPragmaticSceneRows, pragmaticScenes, pragmaticScenesForAge,
} from "../../client/src/features/social-mind/pragmaticScenes";
import {
  pragmaticNexus, pragmaticNexusByBand, pragmaticNexusForAge, pragmaticSceneNexus,
} from "../../client/src/features/social-mind/pragmaticNexus";

test("todas as cenas têm nexo completo com faixa, alvo, domínio e estação", () => {
  assert.equal(pragmaticNexus.length, pragmaticScenes.length);
  assert.equal(pragmaticNexus.length, socialMindAgeBands.length * 4);
  for (const scene of pragmaticScenes) {
    const nexus = pragmaticSceneNexus(scene);
    assert.equal(nexus.sceneId, scene.id);
    assert.equal(nexus.band.minMonths, scene.minMonths);
    assert.equal(nexus.band.maxMonths, scene.maxMonths);
    assert.equal(nexus.target, scene.target);
    assert.equal(nexus.primaryDomain, "linguagem");
    assert.equal(nexus.crossDomain, "social");
    assert.match(nexus.circuitoStation, /Circuito Amanda 60/);
    assert.equal(nexus.mediated, scene.minMonths < 24, scene.id);
    assert.equal(nexus.approval, "aprovado-clinicamente-piloto-2026-12-12");
    assert.match(nexus.readingWhenUnderstood, /pragmática minimamente preservada/);
    assert.match(nexus.readingWhenUnderstood, /não conclui déficit/);
    assert.ok(nexus.recordFields.length >= 8);
  }
});

test("nexo por idade respeita a faixa e some fora de 12–215 meses", () => {
  for (const band of socialMindAgeBands) {
    assert.equal(pragmaticNexusForAge(band.minMonths).length, 4, `faixa ${band.minMonths}`);
    assert.equal(pragmaticNexusForAge(band.maxMonths).length, 4, `faixa ${band.maxMonths}`);
    for (const nexus of pragmaticNexusForAge(band.minMonths)) {
      assert.equal(nexus.band.minMonths, band.minMonths);
    }
  }
  assert.equal(pragmaticNexusForAge(11).length, 0);
  assert.equal(pragmaticNexusForAge(216).length, 0);
  const byBand = pragmaticNexusByBand();
  assert.equal(byBand.length, socialMindAgeBands.length);
  assert.ok(byBand.every((entry) => entry.sceneCount === 4));
  assert.equal(byBand[0].mediated, true);
});

test("registro salvável carrega o nexo: faixa, alvo, compreensão e leitura", () => {
  const months = 48;
  const scene = pragmaticScenesForAge(months)[0];
  const rows = buildPragmaticSceneRows(months, [{
    sceneId: scene.id,
    comprehension: "understood",
    literalResponse: "Resposta sintética de teste.",
    observation: "Contexto sintético.",
    recordedAt: "2026-12-12T17:00:00.000Z",
    recordedBy: "Assistente sintética",
  }]);
  const text = rows.map((row) => `${row.question}\n${row.answer}`).join("\n");
  assert.match(text, new RegExp(scene.id));
  assert.match(text, /48–59 meses/);
  assert.ok(text.includes(scene.target));
  assert.match(text, /Entendeu/);
  assert.match(text, /Resposta sintética de teste/);
  assert.match(text, /pragmática minimamente preservada/);
  assert.match(text, /aprovado clinicamente pelo Dr\. Jadson em 12\/12\/2026 para uso piloto/);
  assert.match(text, /sem validação psicométrica/i);
  assert.doesNotMatch(text, /aguardando aprovação|validad[oa] psicometricamente|instrumento validado/i);
  assert.doesNotMatch(text, /escore de|percentil|diagnóstico de/i);
  assert.throws(() => buildPragmaticSceneRows(24, [{
    sceneId: scene.id, comprehension: "partial", literalResponse: "",
    observation: "", recordedAt: "2026-12-12T17:00:00.000Z",
  }]), /fora da faixa/);
});
