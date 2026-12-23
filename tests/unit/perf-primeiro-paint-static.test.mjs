// Missão 9,0 — frente 7 (performance do primeiro paint).
// Trava as otimizações do index.html:
//  1. o refinamento tipográfico vai INLINE (sem <link rel="stylesheet">
//     externo bloqueante), com as regras preservadas na íntegra;
//  2. preload das fontes do fim da cadeia crítica: Cormorant regular
//     latin (título da capa — o relatório PageSpeed de 23/12/2026
//     mostrou ESTE arquivo, e não o itálico, no fim da cadeia
//     documento→JS→CSS→fonte, com o texto da capa esperando 2,17s
//     de atraso de renderização por ele).
// Rodada 3 (23/12/2026, mediana oficial mobile 88 / LCP 3,8s):
//  3. o Cormorant itálico NÃO é mais pré-carregado (só serve ao lema
//     da capa; ~24 KB fora da disputa da janela inicial);
//  4. as duas imagens da capa ganham preload: o brasão direto no
//     index.html (caminho público estável) e a foto via injeção do
//     build no vite.config.ts (a URL dela tem hash);
//  5. a capa importa só a fatia estreita "@/lib/brandAssetsCapa" — o
//     BrandAssets completo arrastava o chunk morto do logo em base64
//     (128 KB / ~97 KB gzip) para o grafo da capa.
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

// 4. Preloads de fonte do primeiro paint: Inter (já existia) e Cormorant
//    regular latin (título da capa, fim da cadeia crítica medida pelo
//    PageSpeed em 23/12/2026). O Cormorant itálico só serve ao lema da
//    capa (1,15rem): a rodada 3 retirou o preload dele — ~24 KB a menos
//    disputando a janela inicial; o @font-face segue existindo e o
//    font-display: swap cobre a troca quando a fonte chega.
assert.ok(
  html.includes('<link rel="preload" href="/fonts/inter-latin.woff2" as="font"'),
  "preload da Inter ausente",
);
assert.ok(
  html.includes('<link rel="preload" href="/fonts/cormorant-garamond-latin.woff2" as="font"'),
  "preload do Cormorant regular latin ausente",
);
assert.ok(
  !html.includes('<link rel="preload" href="/fonts/cormorant-garamond-latin-italic.woff2"'),
  "preload do Cormorant itálico voltou — a rodada 3 o tirou da janela inicial",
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

// 6. Rodada 3: preload do brasão da capa direto no documento — o caminho
//    é público e estável (client/public/brand/), então o navegador
//    descobre a imagem no parse do HTML, e não depois de 4 estágios de
//    JS (cadeia medida no build 2627b181: ~385 KB gzip serializados).
assert.ok(
  html.includes('<link rel="preload" href="/brand/brasao-capa-escura.webp" as="image"'),
  "preload do brasão da capa ausente no index.html",
);

// 7. Rodada 3: a capa importa só a fatia estreita dos ativos de marca.
//    O BrandAssets completo embute o logo mestre em base64 (chunk de
//    128 KB / ~97 KB gzip, 100% sem uso na rota de entrada — quem usa
//    masterShield é PageHero/página premium) e a capa só precisa da
//    URL da foto. O BrandAssets segue intacto para os consumidores
//    reais do logo.
const entryCover = readFileSync("client/src/components/EntryCover.tsx", "utf8");
assert.ok(
  !entryCover.includes('from "@/components/BrandAssets"'),
  "EntryCover voltou a importar o BrandAssets completo (arrasta o chunk do logo base64)",
);
assert.ok(
  entryCover.includes('from "@/lib/brandAssetsCapa"'),
  "EntryCover precisa importar a fatia da capa de @/lib/brandAssetsCapa",
);
const capaAssets = readFileSync("client/src/lib/brandAssetsCapa.ts", "utf8");
assert.ok(
  capaAssets.includes('from "@assets/images/dr-jadson-capa-jaleco-escudo.svg"'),
  "a fatia da capa precisa importar a mesma foto oficial da seleção de 17/12/2026",
);
assert.ok(
  !capaAssets.includes('from "@/assets/drJadsonMasterShieldLogo"') &&
    !capaAssets.includes('from "@/components/BrandAssets"'),
  "a fatia da capa não pode importar o logo base64 nem o BrandAssets completo",
);
const brandAssetsFull = readFileSync("client/src/components/BrandAssets.tsx", "utf8");
assert.ok(
  brandAssetsFull.includes("drJadsonMasterShieldLogo"),
  "BrandAssets perdeu o logo mestre — PageHero e a página premium dependem dele",
);

// 8. Rodada 3: o preload da foto da capa é injetado no index.html do
//    build a partir do manifesto (a URL do asset tem hash, então não
//    pode ser escrita à mão na fonte). A injeção vive no vite.config.ts
//    e falha fechada se a foto sumir do manifesto.
const viteConfig = readFileSync("vite.config.ts", "utf8");
assert.ok(
  viteConfig.includes("entryCoverPhotoPreload") && viteConfig.includes("dr-jadson-capa-jaleco-escudo"),
  "vite.config.ts perdeu a injeção do preload da foto da capa",
);

// Auditoria 23/12/2026, P2: a carga de uma tela pesada não pode parecer tela
// em branco: o fallback das rotas tem aviso textual anunciado.
const loadingSpinner = appSource.slice(appSource.indexOf("function LoadingSpinner()"), appSource.indexOf("function LoadingSpinner()") + 900);
assert.match(loadingSpinner, /role="status"/, "o fallback de carga das rotas precisa de role=status");
assert.match(loadingSpinner, /Carregando a página/, "o fallback de carga das rotas precisa de texto visível");

console.log("perf-primeiro-paint-static: OK");
