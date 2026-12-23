// Rodada 3 da Missão 9,0 — cenas da Tour dos Pais "cortadas" nos passos 2 e 5.
//
// Causa raiz provada por reprodução (build ae4520c7, animações congeladas no
// frame inicial — página ocluída/segundo plano ou captura antes de a animação
// progredir): os SUJEITOS das cenas 2 (growth) e 5 (chart) dependiam de
// animações de entrada para ficar visíveis — .pt-step-dot nascia com
// opacity 0.25, .pt-chart-dot com opacity 0 e .pt-line com
// stroke-dashoffset 320 (linha inteira escondida). Congeladas no frame 0, as
// duas cenas viram fragmentos; as demais cenas têm sujeitos estáticos
// visíveis desde o primeiro frame e nunca foram afetadas.
//
// Contrato novo: o estado-base de todo elemento de CONTEÚDO das cenas é o
// estado final visível; animação de entrada é só movimento (transform), nunca
// portão de visibilidade. Este teste falha no CSS antigo e passa no corrigido.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../client/src/components/ParentTour.css", import.meta.url), "utf8");
const tsx = readFileSync(new URL("../../client/src/components/ParentTour.tsx", import.meta.url), "utf8");

// Extrai o corpo da PRIMEIRA regra de um seletor simples ".classe { ... }".
function baseRule(selector) {
  const start = css.indexOf(`${selector} {`);
  assert.notEqual(start, -1, `regra-base de ${selector} precisa existir`);
  const end = css.indexOf("}", start);
  return css.slice(start, end);
}

for (const selector of [".pt-step-dot", ".pt-check", ".pt-chart-dot", ".pt-bubble"]) {
  const rule = baseRule(selector);
  assert.ok(
    !/opacity\s*:\s*0(\.\d+)?\b/.test(rule),
    `${selector} não pode nascer invisível/translúcido (opacity < 1 na regra-base): a cena precisa estar inteira sem depender de animação`,
  );
}

// A linha da cena de evolução (passo 5) não pode nascer escondida por dash:
// nenhum stroke-dash* pode existir neste CSS como portão de visibilidade.
assert.ok(
  !/stroke-dasharray\s*:|stroke-dashoffset\s*:/.test(css),
  "nenhum stroke-dasharray/stroke-dashoffset pode existir no CSS da tour (a linha nasce desenhada)",
);
assert.ok(!/@keyframes\s+pt-draw/.test(css), "o keyframe pt-draw (revelar a linha por dash) não pode existir");
assert.match(tsx, /className="pt-line"/, "a linha da cena de evolução continua desenhada — só o portão some");

// A animação de entrada compartilhada não pode animar opacidade.
const popStart = css.indexOf("@keyframes pt-pop-in");
assert.notEqual(popStart, -1, "@keyframes pt-pop-in precisa existir (o movimento de entrada continua)");
const popEnd = css.indexOf("}", css.indexOf("}", popStart) + 1);
const popBlock = css.slice(popStart, popEnd);
assert.ok(!/opacity/.test(popBlock), "pt-pop-in não pode animar opacity — entrada é só movimento (transform)");

// Regressão 23/12/2026 — passo 2 (growth) sem os SUJEITOS que a cena anuncia.
// A aria-label da cena promete "bebê, criança pequena, criança maior e
// adolescente", mas o desenho só tinha a escadinha abstrata (barras, pontos,
// caminho tracejado e nuvem): nenhuma figura de criança existia na cena, em
// nenhum estado, claro ou escuro — provado nos bytes servidos em produção
// (build 2d999765) e em renderização com animações congeladas no frame 0.
// As demais cenas têm sujeitos figurativos estáticos (mascote nos passos 1
// e 6, prancheta no 3, pasta no 4, gráfico no 5); só a do passo 2 não tinha.
// Contrato: a cena "growth" desenha as 4 figuras (.pt-kid) como elementos
// estáticos, visíveis no estado-base — sem animação de entrada e sem
// qualquer portão de visibilidade (opacity/dash) sobre elas.
const growthStart = tsx.indexOf('case "growth"');
assert.notEqual(growthStart, -1, 'a cena "growth" precisa existir');
const growthEnd = tsx.indexOf('case "checklist"', growthStart);
assert.ok(growthEnd > growthStart, 'a cena "growth" precisa terminar antes da "checklist"');
const growthScene = tsx.slice(growthStart, growthEnd);
const kidCount = (growthScene.match(/className="pt-kid"/g) || []).length;
assert.equal(
  kidCount,
  4,
  "a cena do passo 2 precisa desenhar as 4 figuras de criança (.pt-kid): bebê engatinhando, criança pequena, criança maior e adolescente",
);
assert.ok(
  !/className="pt-kid[^"]*(pt-heart|pt-step-dot|pt-chart-dot|pt-check|pt-bubble)/.test(growthScene),
  "as figuras .pt-kid não podem herdar classe de animação/portão de outra classe de cena",
);
if (css.includes(".pt-kid")) {
  const kidRule = baseRule(".pt-kid");
  assert.ok(
    !/opacity\s*:|animation\s*:/.test(kidRule),
    ".pt-kid precisa ser estática no estado-base (sem opacity/animation na regra-base)",
  );
}

console.log("✓ Tour dos Pais: sujeitos das cenas visíveis no estado-base; entrada sem portão de visibilidade");
console.log("✓ Tour dos Pais: passo 2 desenha as 4 figuras de criança (.pt-kid) estáticas e visíveis no estado-base");
