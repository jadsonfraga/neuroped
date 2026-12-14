import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// 12/12/2026: o Dr. Jadson decidiu manter os logos de super-herói, originais e atuais.
// O guia publicado e o mascote Dr. Fraga Kids voltam a ser os originais com emblema.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const archive = "attached_assets/arquivo/personagens-terceiros-2026-12-12";
const hash = (path) => createHash("sha256").update(readFileSync(resolve(root, path))).digest("hex");

for (const [published, original, semEmblema] of [
  ["client/public/dr-jadson-mascot-guide.webp", `${archive}/dr-jadson-mascot-guide-original.webp`, `${archive}/dr-jadson-mascot-guide-sem-emblema.webp`],
  ["attached_assets/images/dr-fraga-kids/mascote.png", `${archive}/dr-fraga-kids-mascote-original.png`, `${archive}/dr-fraga-kids-mascote-sem-emblema.png`],
]) {
  assert.equal(hash(published), hash(original), `${published} deve ser o logo original com emblema`);
  assert.ok(existsSync(resolve(root, semEmblema)), `versão sem emblema arquivada: ${semEmblema}`);
}
for (const logo of ["attached_assets/images/dr-jadson-logo-super.jpeg", "attached_assets/images/dr-fraga-kids/logo-heroi.png"]) {
  assert.ok(existsSync(resolve(root, logo)), `${logo} continua no acervo`);
}
console.log("✓ Logos de super-herói originais publicados");
