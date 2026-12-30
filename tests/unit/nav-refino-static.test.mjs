/**
 * Regressão do refino de abas/menus (2026-12-11): identidade e navegação
 * preservadas; só leitura, hierarquia e foco melhoram.
 * - Busca do menu lateral não quebra em duas linhas nem empilha o "Ctrl K".
 * - Item ativo anuncia aria-current no menu lateral e nos atalhos.
 * - Barra inferior: removida por ordem do titular (16/12/2026); navegação
 *   só pela sidebar — o componente e suas regras não podem voltar.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const layout = readFileSync("client/src/components/Layout.tsx", "utf8");
import { existsSync } from "node:fs";
assert.ok(!existsSync("client/src/components/MobilePrimaryDock.tsx"), "a barra inferior não pode voltar");
const app = readFileSync("client/src/App.tsx", "utf8");
assert.ok(!app.includes("MobilePrimaryDock"), "o app não pode montar a barra inferior");
const finish = readFileSync("client/src/styles/app-store-finish.css", "utf8");

// O rótulo agora varia (área clínica x páginas das famílias, auditoria 29/12);
// o que não pode voltar é a quebra em duas linhas.
assert.match(layout, /min-w-0 truncate whitespace-nowrap text-xs">\{searchLabel\}/);
assert.match(layout, /searchLabel = isPublicRoute\(location\) \? "Buscar no NeuroPed" : "Buscar escala, teste ou módulo"/);
assert.match(layout, /shrink-0 whitespace-nowrap[^"]*">\s*Ctrl\+?\s?K/);
// Herói, tile, conexão e rail usam o mesmo Link; aria-current pertence
// somente ao link, e não também ao cartão aninhado. A E2E cobre unicidade.
assert.match(layout, /<Link\s+key=\{item.href\}\s+href=\{item.href\}[^>]+aria-current=\{activeHref === item.href \? "page" : undefined\}/);
assert.match(layout, /<Link\s+key=\{`\$\{sectionKey\}[^>]+aria-current=\{active \? "page" : undefined\}/);
console.log("nav-refino-static: OK");
