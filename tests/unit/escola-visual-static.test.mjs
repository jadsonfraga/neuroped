import assert from "node:assert/strict";
import fs from "node:fs";

// Camada Escola (2026-12-19): contratos estáticos da camada visual.
// 1) A fundação vive em tokens.css (fonte do sistema de design), com a
//    paleta do papel timbrado: verde profundo, creme e dourado.
// 2) escola.css não pode conter valor de cor cru (hex/rgb/hsl literal):
//    tudo vem de tokens, para a catraca de design não regredir.
// 3) escola.css é a última folha global de main.tsx.
// 4) Nenhuma animação sem o portão de prefers-reduced-motion.

const tokens = fs.readFileSync("client/src/styles/tokens.css", "utf8");
assert.match(tokens, /--escola-green:\s*#0f4c3a/i, "tokens: verde do papel timbrado ausente");
assert.match(tokens, /--escola-cream:/i, "tokens: creme da Camada Escola ausente");
assert.match(tokens, /--escola-gold:/i, "tokens: dourado da Camada Escola ausente");
assert.match(tokens, /--radius-escola:/i, "tokens: raio escola ausente");
assert.match(tokens, /--shadow-escola-md:/i, "tokens: sombra escola ausente");

const escola = fs.readFileSync("client/src/styles/escola.css", "utf8");
assert.doesNotMatch(escola, /#[0-9a-fA-F]{3,8}\b/, "escola.css: hex cru — use tokens --escola-*");
assert.doesNotMatch(escola, /\brgba?\s*\(/, "escola.css: rgb() cru — use tokens --escola-*");
assert.doesNotMatch(escola, /\bhsla?\s*\(\s*[0-9]/, "escola.css: hsl() numérico cru — use tokens");
assert.match(escola, /prefers-reduced-motion:\s*no-preference/, "escola.css: animações sem portão no-preference");
assert.match(escola, /prefers-reduced-motion:\s*reduce/, "escola.css: sem desligamento em reduce");
assert.match(escola, /\.np-escola\s*\{/, "escola.css: escopo lúdico .np-escola ausente");
assert.match(escola, /\.np-pro[.\s]/, "escola.css: refinamento profissional .np-pro ausente");

const main = fs.readFileSync("client/src/main.tsx", "utf8");
const idxSignature = main.indexOf("signature-shell.css");
const idxEscola = main.indexOf("styles/escola.css");
assert.ok(idxSignature >= 0 && idxEscola > idxSignature, "main.tsx: escola.css deve vir depois de signature-shell.css");

for (const file of [
  "client/src/components/escola/SchoolEmptyState.tsx",
  "client/src/components/escola/SchoolSectionHeader.tsx",
]) {
  const src = fs.readFileSync(file, "utf8");
  assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, `${file}: hex cru — pinte com var(--escola-*)`);
  // Pintura só via token: var(--escola-*) inline ou classes .np-escola-*
  // (estilizadas em escola.css exclusivamente com tokens).
  assert.match(src, /var\(--escola-|np-escola-/, `${file}: deve usar tokens --escola-* ou classes da camada`);
}

console.log("✓ Camada Escola: tokens, escopos, movimento seguro e ordem de import íntegros");
