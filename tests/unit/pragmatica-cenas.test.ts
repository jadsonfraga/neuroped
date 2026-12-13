// Cenas animadas de pragmática (ordem do Dr. Jadson, 12/12/2026): cobertura por
// faixa, proposta aguardando aprovação, leitura de compreensão sem diagnóstico
// automático e registro salvável no prontuário. Dados 100% sintéticos.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { socialMindAgeBands } from "../../shared/social-mind-contract";
import {
  buildPragmaticSceneRows, comprehensionReading, pragmaticChildScreenAllowed,
  pragmaticScenes, pragmaticScenesEnabled, pragmaticScenesForAge, sceneStyleForAge,
} from "../../client/src/features/social-mind/pragmaticScenes";

test("quatro cenas por faixa etária existente, ids únicos e enredo completo", () => {
  assert.equal(pragmaticScenes.length, socialMindAgeBands.length * 4);
  assert.equal(new Set(pragmaticScenes.map((scene) => scene.id)).size, pragmaticScenes.length);
  for (const band of socialMindAgeBands) {
    const scenes = pragmaticScenesForAge(band.minMonths);
    assert.equal(scenes.length, 4, `faixa ${band.minMonths}`);
    assert.equal(pragmaticScenesForAge(band.maxMonths).length, 4, `faixa ${band.maxMonths}`);
    for (const scene of scenes) {
      assert.ok(scene.beats.length >= 3, scene.id);
      assert.ok(scene.beats.every((beat) => beat.caption.trim().length > 0), scene.id);
      assert.ok(scene.target.trim().length > 0, scene.id);
      assert.match(scene.question, /entendeu|Pergunte ao cuidador/i, scene.id);
      assert.ok(scene.expectedUnderstanding.trim().length > 0, scene.id);
      assert.equal(scene.approval, "aprovado-clinicamente-piloto-2026-12-12", scene.id);
      assert.equal(scene.mediated, band.minMonths < 24, scene.id);
    }
  }
  assert.equal(pragmaticScenesForAge(11).length, 0);
  assert.equal(pragmaticScenesForAge(216).length, 0);
});

test("visual kawaii até 59 meses e sóbrio de 60 em diante", () => {
  assert.equal(sceneStyleForAge(24), "kawaii");
  assert.equal(sceneStyleForAge(59), "kawaii");
  assert.equal(sceneStyleForAge(60), "sober");
  assert.equal(sceneStyleForAge(200), "sober");
});

test("compreender é indício de pragmática minimamente preservada; não entender não conclui déficit", () => {
  const scene = pragmaticScenesForAge(72)[0];
  assert.match(comprehensionReading(scene, "understood"), /pragmática minimamente preservada para a faixa/);
  assert.match(comprehensionReading(scene, "not-understood"), /não conclui déficit isoladamente/);
  assert.doesNotMatch(comprehensionReading(scene, "not-understood"), /minimamente preservada/);
  assert.match(comprehensionReading(scene, "no-response"), /não é ausência de habilidade/);
  for (const value of ["understood", "partial", "not-understood", "no-response"] as const) {
    assert.doesNotMatch(comprehensionReading(scene, value), /diagnóstico de|escore|percentil/i);
  }
});

test("registro salvável traz cena, faixa, alvo, pergunta, literal, classificação e quem/quando", () => {
  const scene = pragmaticScenesForAge(48)[0];
  const rows = buildPragmaticSceneRows(50, [{
    sceneId: scene.id, comprehension: "understood",
    literalResponse: "Ela escondeu para fazer surpresa (fictício)",
    observation: "Respondeu sem apoio (fictício)",
    recordedAt: "2026-12-12T17:00:00.000Z", recordedBy: "Assistente Fictícia",
  }]);
  const text = rows.map((row) => `${row.question}\n${row.answer}`).join("\n");
  assert.match(text, /48–59 meses/);
  assert.match(text, new RegExp(scene.target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(text, /Compreensão registrada: Entendeu/);
  assert.match(text, /Ela escondeu para fazer surpresa/);
  assert.match(text, /minimamente preservada para a faixa/);
  assert.match(text, /2026-12-12T17:00:00\.000Z · por Assistente Fictícia/);
  assert.match(text, /aprovado clinicamente pelo Dr\. Jadson em 12\/12\/2026 para uso piloto/);
  assert.match(text, /sem validação psicométrica/i);
  assert.doesNotMatch(text, /aguardando aprovação|validad[oa] psicometricamente|instrumento validado/i);
  assert.throws(() => buildPragmaticSceneRows(50, [
    { sceneId: scene.id, comprehension: "understood", literalResponse: "", observation: "", recordedAt: "x" },
    { sceneId: scene.id, comprehension: "partial", literalResponse: "", observation: "", recordedAt: "x" },
  ]), /repetida/);
  assert.throws(() => buildPragmaticSceneRows(90, [
    { sceneId: scene.id, comprehension: "understood", literalResponse: "", observation: "", recordedAt: "x" },
  ]), /fora da faixa/);
});

test("aba Pragmática integra as cenas e a tela da criança não mostra registro clínico", () => {
  const socialMind = readFileSync("client/src/features/social-mind/SocialMind.tsx", "utf8");
  assert.match(socialMind, /pragmaticsOnly && months !== null && band/);
  assert.match(socialMind, /pragmaticScenesEnabled\(import\.meta\.env\?\.VITE_PRAGMATICA_CENAS\)/);
  assert.match(socialMind, /<PragmaticScenes months=\{months\} patientId=\{patientId\} \/>/);
  const scenes = readFileSync("client/src/features/social-mind/PragmaticScenes.tsx", "utf8");
  assert.match(scenes, /SaveToPatient/);
  assert.match(scenes, /existingPatientsOnly/);
  assert.match(scenes, /observational/);
  const child = scenes.slice(scenes.indexOf("<Dialog.Root"));
  assert.doesNotMatch(child, /comprehension|expectedUnderstanding|target|literal/);
  assert.doesNotMatch(scenes, /localStorage|sessionStorage/);
});

test("flag desligada por padrão: merge sem aprovação não expõe as cenas", () => {
  for (const value of [undefined, null, "", "0", "false", "sim", 1, true]) {
    assert.equal(pragmaticScenesEnabled(value), false, String(value));
  }
  assert.equal(pragmaticScenesEnabled("1"), true);
  assert.equal(pragmaticScenesEnabled("true"), true);
  assert.match(readFileSync(".env.example", "utf8"), /^VITE_PRAGMATICA_CENAS=$/m);
});

test("<24m mediada sem tela da criança; >=24m não mediada pode abrir", () => {
  for (const scene of pragmaticScenes) {
    assert.equal(pragmaticChildScreenAllowed(scene), scene.minMonths >= 24, scene.id);
    if (scene.mediated) assert.equal(pragmaticChildScreenAllowed(scene), false, scene.id);
  }
  assert.equal(pragmaticChildScreenAllowed({ mediated: false, minMonths: 12 }), false);
  assert.equal(pragmaticChildScreenAllowed({ mediated: true, minMonths: 48 }), false);
  const scenes = readFileSync("client/src/features/social-mind/PragmaticScenes.tsx", "utf8");
  // Botão e diálogo condicionados; cena mediada mostra roteiro textual, sem animação.
  assert.match(scenes, /\{childScreenAllowed && \(/);
  assert.match(scenes, /open=\{childOpen && childScreenAllowed\}/);
  assert.match(scenes, /scene\.mediated \? \(/);
  assert.match(scenes, /não há tela da criança nem animação para o bebê/);
  assert.equal(scenes.match(/Abrir tela da criança/g)?.length, 1);
});

test("saída da tela da criança só por gesto de adulto (pressionar e segurar)", () => {
  const scenes = readFileSync("client/src/features/social-mind/PragmaticScenes.tsx", "utf8");
  assert.match(scenes, /pressione e segure para voltar ao painel/);
  assert.match(scenes, /onPointerDown=\{startExitHold\}/);
  assert.match(scenes, /onEscapeKeyDown=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.match(scenes, /onInteractOutside=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.doesNotMatch(scenes, /Voltar ao painel da assistente\s*<\/Button>/);
});

test("piloto: build de produção liga as duas flags aprovadas e a tela diz aprovação sem validação", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/deploy-cloudflare.yml", import.meta.url), "utf8");
  const buildStep = workflow.slice(workflow.indexOf("- name: Compilar frontend para Cloudflare Pages"));
  const env = buildStep.slice(0, buildStep.indexOf("run:"));
  assert.match(env, /VITE_PRAGMATICA_CENAS: "1"/);
  assert.match(env, /VITE_CIRCUITO_AMANDA_60: "1"/);
  const ui = readFileSync(new URL("../../client/src/features/social-mind/PragmaticScenes.tsx", import.meta.url), "utf8");
  assert.match(ui, /aprovado clinicamente pelo Dr\. Jadson em 12\/12\/2026 para uso piloto/);
  assert.match(ui, /sem validação psicométrica/);
  assert.doesNotMatch(ui, /aguardando aprovação clínica/);
});
