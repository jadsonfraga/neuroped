// Dr. Jadson Eye (laboratório) — testes do motor com gabarito sintético
// conhecido. Nenhum dado real: todos os fluxos são gerados neste arquivo com
// verdade-terreno declarada, e as asserções cobram o motor contra ela.
// Rodar: node --import tsx --test tests/unit/eye-lab-engine.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fitAffine,
  applyAffine,
  invertAffine,
  pointMedian,
  pointErrorsPx,
  pxToDeg,
  signalQuality,
  sessionVerdict,
  detectFixations,
  detectSaccades,
  dwellByAoi,
  pursuitError,
  firstEntryLatency,
  type AffineModel,
  type GazeSample,
  type RawSample,
} from "../../client/src/features/eye-lab/engine";

// Ruído determinístico (LCG) — o teste precisa ser reproduzível.
function makeNoise(seed = 42) {
  let s = seed;
  return (amp: number) => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return ((s / 2147483648) * 2 - 1) * amp;
  };
}

const TRUE_MODEL: AffineModel = {
  ax: 2.2,
  bx: 0.15,
  cx: -0.55,
  ay: 0.1,
  by: 2.6,
  cy: -0.75,
};

test("calibração: o ajuste afim recupera o modelo verdadeiro a partir de 9 pontos", () => {
  const noise = makeNoise();
  const obs = [];
  for (const rx of [0.3, 0.5, 0.7]) {
    for (const ry of [0.3, 0.5, 0.7]) {
      const target = applyAffine(TRUE_MODEL, rx, ry);
      obs.push({ rawX: rx + noise(0.004), rawY: ry + noise(0.004), x: target.x, y: target.y });
    }
  }
  const fitted = fitAffine(obs);
  assert.ok(fitted, "o ajuste deve existir com 9 pontos não degenerados");
  // Pontos de validação FORA do conjunto de ajuste.
  const checks = [
    { rawX: 0.4, rawY: 0.6 },
    { rawX: 0.62, rawY: 0.38 },
    { rawX: 0.5, rawY: 0.5 },
  ].map((p) => ({
    predicted: applyAffine(fitted, p.rawX, p.rawY),
    target: applyAffine(TRUE_MODEL, p.rawX, p.rawY),
  }));
  const errs = pointErrorsPx(
    checks.map((c) => ({
      predicted: { x: c.predicted.x * 1280, y: c.predicted.y * 800 },
      target: { x: c.target.x * 1280, y: c.target.y * 800 },
    })),
  );
  assert.ok(errs && errs.meanPx < 25, `erro médio de validação deveria ser < 25px, foi ${errs?.meanPx}`);
});

test("calibração: menos de 4 pontos ou pontos degenerados não produzem modelo", () => {
  assert.equal(fitAffine([]), null);
  assert.equal(
    fitAffine([
      { rawX: 0.5, rawY: 0.5, x: 0.5, y: 0.5 },
      { rawX: 0.5, rawY: 0.5, x: 0.5, y: 0.5 },
      { rawX: 0.5, rawY: 0.5, x: 0.5, y: 0.5 },
      { rawX: 0.5, rawY: 0.5, x: 0.5, y: 0.5 },
    ]),
    null,
  );
});

test("calibração: inversão do modelo faz ida e volta sem perda", () => {
  const inv = invertAffine(TRUE_MODEL);
  assert.ok(inv);
  const raw = { rawX: 0.42, rawY: 0.58 };
  const screen = applyAffine(TRUE_MODEL, raw.rawX, raw.rawY);
  const back = applyAffine(inv, screen.x, screen.y);
  assert.ok(Math.abs(back.x - raw.rawX) < 1e-9);
  assert.ok(Math.abs(back.y - raw.rawY) < 1e-9);
});

test("ponto de calibração: mediana ignora piscada, ausência de rosto e fora da janela", () => {
  const samples: RawSample[] = [
    { t: 100, rawX: 0.9, rawY: 0.9, face: true, blink: 0 }, // fora da janela
    { t: 600, rawX: 0.4, rawY: 0.5, face: true, blink: 0 },
    { t: 700, rawX: 0.99, rawY: 0.99, face: true, blink: 0.9 }, // piscando
    { t: 800, rawX: 0.99, rawY: 0.99, face: false, blink: 0 }, // sem rosto
    { t: 900, rawX: 0.42, rawY: 0.52, face: true, blink: 0 },
    { t: 1000, rawX: 0.41, rawY: 0.51, face: true, blink: 0.1 },
  ];
  const m = pointMedian(samples, 500, 1100);
  assert.ok(m);
  assert.equal(m.n, 3);
  assert.ok(Math.abs(m.rawX - 0.41) < 1e-9);
  assert.equal(pointMedian(samples, 2000, 3000), null);
});

// Fluxo de olhar sintético com gabarito: fixação A (300,300) por 1000ms,
// salto, fixação B (900,300) por 800ms, salto, fixação C (900,600) por 600ms.
function gazeStream(): GazeSample[] {
  const noise = makeNoise(7);
  const out: GazeSample[] = [];
  const dt = 33;
  const push = (t: number, x: number, y: number) =>
    out.push({ t, x: x + noise(4), y: y + noise(4), valid: true });
  for (let t = 0; t < 1000; t += dt) push(t, 300, 300);
  for (let t = 1000; t < 1800; t += dt) push(t, 900, 300);
  for (let t = 1800; t < 2400; t += dt) push(t, 900, 600);
  return out;
}

test("fixações I-DT: encontra as 3 fixações do gabarito, nos lugares certos", () => {
  const fixations = detectFixations(gazeStream(), {
    dispersionPx: 50,
    minDurationMs: 120,
  });
  assert.equal(fixations.length, 3, `esperava 3 fixações, veio ${fixations.length}`);
  assert.ok(Math.abs(fixations[0].x - 300) < 12 && Math.abs(fixations[0].y - 300) < 12);
  assert.ok(Math.abs(fixations[1].x - 900) < 12 && Math.abs(fixations[1].y - 300) < 12);
  assert.ok(Math.abs(fixations[2].x - 900) < 12 && Math.abs(fixations[2].y - 600) < 12);
  assert.ok(fixations[0].durationMs >= 900, `duração A ~1000ms, foi ${fixations[0].durationMs}`);
});

test("sacadas: amplitudes entre as fixações do gabarito", () => {
  const fixations = detectFixations(gazeStream(), {
    dispersionPx: 50,
    minDurationMs: 120,
  });
  const saccades = detectSaccades(gazeStream(), fixations);
  assert.equal(saccades.length, 2);
  assert.ok(Math.abs(saccades[0].amplitudePx - 600) < 25, `salto horizontal ~600px, foi ${saccades[0].amplitudePx}`);
  assert.ok(Math.abs(saccades[1].amplitudePx - 300) < 25, `salto vertical ~300px, foi ${saccades[1].amplitudePx}`);
});

test("permanência por área de interesse reparte o tempo válido entre as áreas", () => {
  const stage = { widthPx: 1280, heightPx: 800 };
  const dwell = dwellByAoi(
    gazeStream(),
    [
      { id: "esq", label: "Esquerda", x: 0, y: 0, w: 0.5, h: 1 },
      { id: "dir", label: "Direita", x: 0.5, y: 0, w: 0.5, h: 1 },
    ],
    stage,
  );
  const esq = dwell.find((d) => d.id === "esq");
  const dir = dwell.find((d) => d.id === "dir");
  assert.ok(esq && dir);
  // A dura 1000ms de 2400ms (~42%); B+C duram 1400ms (~58%).
  assert.ok(Math.abs((esq.pctOfValid ?? 0) - 41.7) < 6, `esq ${esq.pctOfValid}`);
  assert.ok(Math.abs((dir.pctOfValid ?? 0) - 58.3) < 6, `dir ${dir.pctOfValid}`);
});

test("perseguição: olhar colado no alvo tem erro ~0; olhar deslocado tem erro = deslocamento", () => {
  const targetAt = (t: number) => ({ x: 200 + t * 0.2, y: 400 });
  const onTarget: GazeSample[] = [];
  const offTarget: GazeSample[] = [];
  for (let t = 0; t <= 2000; t += 33) {
    const p = targetAt(t);
    onTarget.push({ t, x: p.x, y: p.y, valid: true });
    offTarget.push({ t, x: p.x + 120, y: p.y, valid: true });
  }
  const a = pursuitError(onTarget, targetAt, 80);
  const b = pursuitError(offTarget, targetAt, 80);
  assert.ok(a && a.meanPx !== null && a.meanPx < 1);
  assert.ok(a && a.pctWithin === 100);
  assert.ok(b && b.meanPx !== null && Math.abs(b.meanPx - 120) < 1);
  assert.ok(b && b.pctWithin === 0);
});

test("latência de sacada: mede o tempo do estímulo até a primeira entrada sustentada na área", () => {
  const samples: GazeSample[] = [];
  for (let t = 0; t < 1000; t += 33) {
    const inside = t >= 1240;
    samples.push({ t, x: inside ? 1100 : 640, y: 400, valid: true });
  }
  for (let t = 1000; t < 1600; t += 33) {
    samples.push({ t, x: t >= 1240 ? 1100 : 640, y: 400, valid: true });
  }
  const latency = firstEntryLatency(
    samples,
    1000,
    { x: 1000, y: 300, w: 280, h: 200 },
    60,
  );
  assert.ok(latency !== null && Math.abs(latency - 240) <= 40, `latência ~240ms, foi ${latency}`);
});

test("qualidade: lacuna sem sinal é medida, não escondida", () => {
  const samples: GazeSample[] = [];
  for (let t = 0; t <= 2000; t += 50) {
    const gap = t >= 800 && t < 1300;
    samples.push({ t, x: gap ? null : 100, y: gap ? null : 100, valid: !gap });
  }
  const q = signalQuality(samples);
  assert.ok(q.longestGapMs !== null && Math.abs(q.longestGapMs - 500) <= 60, `lacuna ${q.longestGapMs}`);
  assert.ok(q.validPct !== null && q.validPct > 70 && q.validPct < 80);
});

test("veredito: sinal bom é legível; calibração ruim ou sinal fraco é INCONCLUSIVO", () => {
  const goodQ = signalQuality(
    Array.from({ length: 100 }, (_, i) => ({ t: i * 33, x: 10, y: 10, valid: true })),
  );
  assert.equal(sessionVerdict({ validationMeanPx: 45, quality: goodQ }).status, "legivel");
  assert.equal(sessionVerdict({ validationMeanPx: 220, quality: goodQ }).status, "inconclusivo");
  assert.equal(sessionVerdict({ validationMeanPx: null, quality: goodQ }).status, "inconclusivo");

  const weakSamples: GazeSample[] = Array.from({ length: 100 }, (_, i) => ({
    t: i * 33,
    x: i % 4 === 0 ? 10 : null,
    y: i % 4 === 0 ? 10 : null,
    valid: i % 4 === 0,
  }));
  const weak = sessionVerdict({ validationMeanPx: 45, quality: signalQuality(weakSamples) });
  assert.equal(weak.status, "inconclusivo");
  assert.ok(weak.reasons.some((r) => r.includes("Amostras válidas insuficientes")));
});

test("graus: conversão usa as premissas declaradas e se recusa sem elas", () => {
  // 100 px * 0,03 cm/px = 3 cm a 60 cm -> atan(0,05) ≈ 2,86°
  const deg = pxToDeg(100, 0.03, 60);
  assert.ok(deg !== null && Math.abs(deg - 2.86) < 0.02);
  assert.equal(pxToDeg(100, null, 60), null);
  assert.equal(pxToDeg(100, 0.03, null), null);
});
