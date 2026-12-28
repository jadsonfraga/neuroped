import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — âncoras (Fase 2). Contratos estáticos das correções:
// 1) PremiumVisualPanel: a lavagem sobre a imagem de fundo não pode cair a
//    0,35 na borda direita (o texto embutido do diagrama vazava — I2), nem a
//    imagem pode passar de 0,15 de opacidade no claro.
// 2) /area-familia: o estado de login precisa de um h1 real ("Área da
//    família") — A2 exige exatamente um h1 por tela.
// 3) /filtro: as abas de área centralizam o rótulo (flex items-center) para
//    não virarem cartões altos de conteúdo curto (R4/I3), mantendo min-h-12.

const panel = fs.readFileSync("client/src/components/PremiumVisualPanel.tsx", "utf8");
assert.doesNotMatch(panel, /0\.35\)_100%/, "PremiumVisualPanel: lavagem de 0,35 na borda direita faz o texto da imagem vazar");
assert.doesNotMatch(panel, /opacity-\[0\.18\]/, "PremiumVisualPanel: imagem de fundo acima do teto de opacidade definido (0,15)");

const area = fs.readFileSync("client/src/pages/area-familia.tsx", "utf8");
const loginBranch = area.slice(area.indexOf("if (!token)"));
assert.match(loginBranch, /<h1[^>]*>\s*Área da família\s*<\/h1>/, "area-familia: estado de login sem h1 'Área da família'");

const filtro = fs.readFileSync("client/src/pages/filtro.tsx", "utf8");
assert.match(filtro, /flex min-h-12 items-center/, "filtro: abas de área sem centralização vertical do rótulo");

console.log("✓ Visual V2 âncoras: lavagem do painel, h1 da área da família e abas do filtro íntegros");
