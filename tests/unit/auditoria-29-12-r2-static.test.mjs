/**
 * Regressões da auditoria de 29/12/2026 (segunda rodada), uma por defeito
 * visto em produção:
 *  1. capa de entrada cortava o topo do brasão em 1280×800;
 *  2. sombra do menu lateral fechado vazava como faixa cinza no celular;
 *  3. Caça aos Erros empilhava as duas cenas com casas enormes e a Cena 2
 *     só aparecia rolando a tela;
 *  4. comentário de estilo ainda nomeava um serviço que a clínica não oferece.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 1. Capa: o ajuste para telas baixas precisa valer em 800px de altura.
const cover = read("client/src/components/EntryCover.css");
const coverBreak = cover.match(/@media \(max-height: (\d+)px\) \{\s*\.entry-cover__card \{/);
assert.ok(coverBreak, "a capa mantém o ajuste de telas baixas");
assert.ok(Number(coverBreak[1]) >= 860, `o ajuste da capa precisa cobrir notebooks de 800px de altura (hoje ${coverBreak[1]}px)`);

// 2. Menu lateral fechado no celular não projeta sombra para dentro da tela.
const shell = read("client/src/styles/signature-shell.css");
assert.match(
  shell,
  /@media \(max-width: 1023\.98px\) \{\s*\.np-app-sidebar\[aria-hidden="true"\] \{\s*box-shadow: none !important;/,
  "drawer fechado sem sombra no celular",
);
const layout = read("client/src/components/Layout.tsx");
assert.match(layout, /aria-hidden=\{!isDesktop && !mobileOpen \? true : undefined\}/, "o Layout continua marcando o drawer fechado com aria-hidden");

// 3. Caça aos Erros: grade limitada pelo número de colunas e cenas juntas.
const jogos = read("client/src/features/brincando/jogos.tsx");
assert.match(jogos, /maxWidth: `\$\{par\.colunas \* 4\.75\}rem`/, "a grade das cenas é limitada pelo número de colunas");
assert.match(jogos, /className="mx-auto grid w-full gap-2/, "a grade fica centrada e ocupa a largura disponível até o limite");
// 4,75rem por coluna menos o espaço entre casas ainda deixa casa acima de 44px.
const larguraCasaPx = (4.75 * 16 * 3 - 2 * 12 - 2 * 8) / 3;
assert.ok(larguraCasaPx >= 44, `casa de toque precisa de 44px ou mais (calculado ${larguraCasaPx.toFixed(1)}px)`);

// 4. Nenhum serviço que a clínica não oferece nomeado no estilo do menu.
assert.doesNotMatch(shell, /nesplora/i, "o estilo do menu não nomeia serviço que a clínica não oferece");

console.log("auditoria-29-12-r2-static: capa, drawer, Caça aos Erros e comentário de estilo OK");
