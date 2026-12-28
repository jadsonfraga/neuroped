import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote C, causa S2/brincando: a expansão da auditoria de
// contraste mediu os glifos decorativos "✦" de /brincando-e-aprendendo a
// 2,81:1 e 4,21:1. São enfeite puro (brilhos posicionados, sem significado):
// como texto exposto, falham no AA e ainda são anunciados por leitor de
// tela. Contrato: todo "✦" decorativo da página é aria-hidden — some da
// árvore de acessibilidade e da medição de texto, sem mudar posição, cor,
// tamanho ou qualquer estímulo/mecânica da atividade.

const page = fs.readFileSync("client/src/pages/brincando-e-aprendendo.tsx", "utf8");

const sparkles = page.match(/<span[^>]*>✦<\/span>/g) ?? [];
assert.ok(sparkles.length >= 6, `brincando: glifos decorativos localizados (${sparkles.length})`);
for (const s of sparkles) {
  assert.match(s, /aria-hidden="true"/, `brincando: ✦ decorativo deve ser aria-hidden: ${s.slice(0, 80)}`);
}

console.log("visual-v2-lote-c-brincando-static: OK");
