/**
 * Regressão do refino de abas/menus (2026-12-11): identidade e navegação
 * preservadas; só leitura, hierarquia e foco melhoram.
 * - Busca do menu lateral não quebra em duas linhas nem empilha o "Ctrl K".
 * - Item ativo anuncia aria-current no menu lateral e nos atalhos.
 * - Dock: rótulo legível (>=10px), inativo com contraste e foco visível.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync("client/src/components/Layout.tsx", "utf8");
const dock = readFileSync("client/src/components/MobilePrimaryDock.tsx", "utf8");
const finish = readFileSync("client/src/styles/app-store-finish.css", "utf8");

assert.match(layout, /min-w-0 truncate whitespace-nowrap text-xs">Buscar escala/);
assert.match(layout, /shrink-0 whitespace-nowrap[^"]*">\s*Ctrl K/);
// Herói, tile, conexão e rail usam o mesmo Link; aria-current pertence
// somente ao link, e não também ao cartão aninhado. A E2E cobre unicidade.
assert.match(layout, /<Link\s+key=\{item.href\}\s+href=\{item.href\}[^>]+aria-current=\{activeHref === item.href \? "page" : undefined\}/);
assert.match(layout, /<Link\s+key=\{`\$\{sectionKey\}[^>]+aria-current=\{active \? "page" : undefined\}/);
assert.ok([...dock.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].some(([, px]) => Number(px) >= 10.5));
assert.match(dock, /focus-visible:ring-2 focus-visible:ring-ring/);
assert.doesNotMatch(dock, /text-\[9\.5px\]/);
assert.match(finish, /font-size: \.6875rem !important;/);
assert.doesNotMatch(finish, /font-size: \.57rem !important;/);
// Destinos e ordem do dock intactos.
const labels = [...dock.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]);
assert.deepEqual(labels, ["Início", "Prontuário", "Clínica", "Agenda"]);

console.log("nav-refino-static: OK");
