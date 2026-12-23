// Missão 9,0 — frente 7 (performance do primeiro paint).
// Trava as otimizações do index.html:
//  1. o refinamento tipográfico vai INLINE (sem <link rel="stylesheet">
//     externo bloqueante), com as regras preservadas na íntegra;
//  2. preload das fontes do fim da cadeia crítica: Cormorant itálico
//     (lema da capa) e Cormorant regular latin (título da capa — o
//     relatório PageSpeed de 23/12/2026 mostrou ESTE arquivo, e não o
//     itálico, no fim da cadeia documento→JS→CSS→fonte, com o texto da
//     capa esperando 2,17s de atraso de renderização por ele).
// E garante que o arquivo público segue existindo para as páginas
// autônomas (seguimento/portal/escala/intake), que o linkam diretamente.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const html = readFileSync("client/index.html", "utf8");
const cssPublico = readFileSync("client/public/typography-refinement.css", "utf8");

// 1. Nada de stylesheet externo bloqueante para o refinamento.
assert.ok(
  !/<link[^>]+rel="stylesheet"[^>]+typography-refinement\.css/.test(html),
  "index.html não pode carregar typography-refinement.css como stylesheet externo",
);

// 2. As regras do refinamento estão inline, preservadas.
for (const trecho of ["--font-main", "--font-heading", ".fraunces", "tabular-nums", "-webkit-font-smoothing"]) {
  assert.ok(html.includes(trecho), `regra inline ausente no index.html: ${trecho}`);
}

// 3. O arquivo público continua existindo e com o mesmo conteúdo essencial
//    (as páginas autônomas dependem dele).
for (const trecho of ["--font-main", ".fraunces", "tabular-nums"]) {
  assert.ok(cssPublico.includes(trecho), `typography-refinement.css público perdeu: ${trecho}`);
}

// 4. Preloads de fonte do primeiro paint: Inter (já existia), Cormorant
//    itálico (lema da capa) e Cormorant regular latin (título da capa,
//    fim da cadeia crítica medida pelo PageSpeed em 23/12/2026).
assert.ok(
  html.includes('<link rel="preload" href="/fonts/inter-latin.woff2" as="font"'),
  "preload da Inter ausente",
);
assert.ok(
  html.includes('<link rel="preload" href="/fonts/cormorant-garamond-latin.woff2" as="font"'),
  "preload do Cormorant regular latin ausente",
);
assert.ok(
  html.includes('<link rel="preload" href="/fonts/cormorant-garamond-latin-italic.woff2" as="font"'),
  "preload do Cormorant itálico ausente",
);

// 5. Rodada 2 (relatório PageSpeed de 23/12/2026, pós-rodada 1): o LCP
//    segue sendo o parágrafo do AvisoLegalGate (3,3s; 1,64s de atraso de
//    renderização), e a maior fatia do atraso era a duração mínima do
//    splash (~1,1s) que o antecedia na tela — sem mostrar nada a mais,
//    pois o aviso cobre a tela inteira assim que monta. Com o aviso
//    pendente, canSkipSplash pula o splash e o aviso entra no primeiro
//    render do App (medição local com rede/CPU estrangulados: o
//    parágrafo pintou ~1,4s antes; FCP intacto).
const appSource = readFileSync("client/src/App.tsx", "utf8");
const canSkipSplash = appSource.slice(
  appSource.indexOf("function canSkipSplash"),
  appSource.indexOf("function shouldShowOnboarding"),
);
assert.ok(
  canSkipSplash.includes("hasAcceptedLegalNotice()"),
  "canSkipSplash precisa pular o splash enquanto o aviso legal está pendente",
);

// Auditoria 23/12/2026, P2: a carga de uma tela pesada não pode parecer tela
// em branco: o fallback das rotas tem aviso textual anunciado.
const loadingSpinner = appSource.slice(appSource.indexOf("function LoadingSpinner()"), appSource.indexOf("function LoadingSpinner()") + 900);
assert.match(loadingSpinner, /role="status"/, "o fallback de carga das rotas precisa de role=status");
assert.match(loadingSpinner, /Carregando a página/, "o fallback de carga das rotas precisa de texto visível");

console.log("perf-primeiro-paint-static: OK");
