// Frente "pt-BR integral" (avaliação 7,5→9,0, 18/12/2026). A inspeção ao
// vivo viu "Ctrl K" na busca e relatou "Hello"/"Loading..." na tela de
// acesso. Varredura arquivo a arquivo nas superfícies de acesso da main:
// "Hello" e "Loading..." NÃO existem no código atual (a sessão da inspeção
// tinha atualização de service worker pendente — o próprio banner de nova
// versão estava visível; a tela vista pode ser da build anterior em cache).
// Este teste trava o estado correto: nenhuma das superfícies de acesso e
// públicas pode voltar a exibir essas cadeias em inglês, e o atalho da
// busca usa a forma "Ctrl+K".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const superficies = [
  "client/index.html",
  "client/src/pages/login.tsx",
  "client/src/components/PrivateGate.tsx",
  "client/src/components/SplashScreen.tsx",
  "client/src/components/EntryCover.tsx",
  "client/src/components/Layout.tsx",
  "client/src/components/CommandPalette.tsx",
];
for (const path of superficies) {
  const src = read(path);
  assert.doesNotMatch(src, />\s*Hello\s*</, `${path} exibe "Hello" — resíduo em inglês`);
  assert.doesNotMatch(src, /"Loading\.\.\."|>\s*Loading\.\.\.\s*</, `${path} exibe "Loading..." — resíduo em inglês`);
}

const layout = read("client/src/components/Layout.tsx");
assert.doesNotMatch(layout, />\s*Ctrl K\s*</, "o selo do atalho na busca deve ser Ctrl+K");
assert.match(layout, /Ctrl\+K/, "o selo do atalho da busca deve usar a forma Ctrl+K");
const help = read("client/src/components/FloatingHelp.tsx");
assert.doesNotMatch(help, /Ctrl K/, "a ajuda flutuante deve usar Ctrl+K, não Ctrl K");

console.log("✓ pt-BR integral: superfícies de acesso sem resíduo em inglês e atalho da busca como Ctrl+K");
