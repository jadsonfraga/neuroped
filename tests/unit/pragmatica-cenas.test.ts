// Cenas animadas de pragmática (ordem do Dr. Jadson, 12/12/2026): cobertura por
// faixa, conteúdo aprovado para piloto, leitura de compreensão sem diagnóstico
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
      assert.equal(scene.approval, "aprovada-piloto-2026-12-13", scene.id);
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
  assert.match(text, /aprovado para piloto pelo Dr\. Jadson em 13\/12\/2026/);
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
  assert.match(socialMind, /pragmaticScenesEnabled\(import\.meta\.env\?\.VITE_PRAGMATICA_CENAS, import\.meta\.env\?\.PROD\)/);
  assert.match(socialMind, /<PragmaticScenes months=\{months\} patientId=\{patientId\} \/>/);
  const scenes = readFileSync("client/src/features/social-mind/PragmaticScenes.tsx", "utf8");
  assert.match(scenes, /SaveToPatient/);
  assert.match(scenes, /existingPatientsOnly/);
  assert.match(scenes, /observational/);
  const child = scenes.slice(scenes.indexOf("<Dialog.Root"));
  assert.doesNotMatch(child, /comprehension|expectedUnderstanding|target|literal/);
  assert.doesNotMatch(scenes, /localStorage|sessionStorage/);
});

test("piloto ligado por padrão em produção (13/12/2026), reversível com flag 0", () => {
  for (const value of [undefined, null, "", "sim", 1, true]) {
    assert.equal(pragmaticScenesEnabled(value), false, String(value));
    assert.equal(pragmaticScenesEnabled(value, false), false, String(value));
  }
  assert.equal(pragmaticScenesEnabled(undefined, true), true);
  assert.equal(pragmaticScenesEnabled("", true), true);
  assert.equal(pragmaticScenesEnabled("0", true), false);
  assert.equal(pragmaticScenesEnabled("false", true), false);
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

test("animação simples e fluida: só transform/opacity, sem distorção, ritmo calmo e reduced-motion", () => {
  const css = readFileSync("client/src/features/social-mind/PragmaticScenes.css", "utf8");
  // Keyframes só mexem em transform/opacity (GPU); nada de layout nem distorção.
  const keyframes = css.split("\n").filter((line) => line.startsWith("@keyframes pc-"));
  assert.ok(keyframes.length >= 8, "keyframes das cenas presentes");
  for (const body of keyframes) {
    const props = [...body.matchAll(/(transform|opacity|left|top|width|height|margin|padding)\s*:/g)].map((m) => m[1]);
    assert.ok(props.every((prop) => prop === "transform" || prop === "opacity"), "keyframe só usa transform/opacity");
    assert.doesNotMatch(body, /scaleX|scaleY|skew/, "sem distorção do personagem");
  }
  // Todo elemento animado gira/desliza em torno da própria caixa, nunca da origem do SVG.
  assert.match(css, /transform-box:\s*fill-box/);
  assert.match(css, /\.pc-actor--laugh[^}]*transform-origin:\s*center bottom/);
  // Ritmo calmo e constante: nenhuma animação infinita abaixo de 1,2s.
  for (const match of css.matchAll(/animation:[^;]*?([\d.]+)s[^;]*infinite/g)) {
    assert.ok(Number(match[1]) >= 1.2, `animação infinita lenta: ${match[0]}`);
  }
  assert.match(css, /animation-duration:\s*26s/);
  // Movimento reduzido do sistema desliga tudo.
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{\s*\.pc-stage \*, \.pc-bubble \{ animation: none !important; \}/);
});

test("saída da tela da criança só por gesto de adulto (pressionar e segurar)", () => {
  const scenes = readFileSync("client/src/features/social-mind/PragmaticScenes.tsx", "utf8");
  assert.match(scenes, /pressione e segure para voltar ao painel/);
  assert.match(scenes, /onPointerDown=\{startExitHold\}/);
  assert.match(scenes, /onEscapeKeyDown=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.match(scenes, /onInteractOutside=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.doesNotMatch(scenes, /Voltar ao painel da assistente\s*<\/Button>/);
});
