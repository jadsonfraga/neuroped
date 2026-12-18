/**
 * Contrato estático do manifesto PWA (auditoria PWA 2026-12-12, PR 1).
 * Roda sem dependências: node tests/unit/pwa-manifest-static.test.mjs
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const manifest = JSON.parse(read("client/public/manifest.json"));
const indexHtml = read("client/index.html");
const sw = read("client/public/sw.js");

// Identidade estável e cores coerentes com o index.
// Camada A4 do Dossiê Visual Premium (decisão do titular, 2026-12-17):
// theme-color e splash alinhados à capa de entrada (teal profundo #0f4c3a,
// início do gradiente --splash-bg) — substitui o vinho #7A1F2B e o fundo
// claro #f8fafc fixados na auditoria PWA de 2026-12-12.
assert.equal(manifest.id, "./", "manifesto sem id estável");
const themeMeta = indexHtml.match(/name="theme-color" content="([^"]+)"/)?.[1];
assert.ok(themeMeta, "index sem theme-color");
assert.equal(
  manifest.theme_color.toLowerCase(),
  themeMeta.toLowerCase(),
  "theme_color do manifesto diverge do index",
);
assert.equal(manifest.background_color.toLowerCase(), "#0f4c3a");

// Ícones: PNG any 192/512 p/ instalabilidade; maskable dedicado com safe-zone.
for (const size of ["192x192", "512x512"]) {
  assert.ok(
    manifest.icons.some((i) => i.sizes === size && i.purpose === "any" && i.type === "image/png"),
    `sem ícone PNG any ${size}`,
  );
  assert.ok(
    manifest.icons.some((i) => i.sizes === size && i.purpose === "maskable"),
    `sem ícone maskable ${size}`,
  );
}
const maskable = manifest.icons.find((i) => i.purpose === "maskable");
assert.ok(existsSync(join(root, "client/public", maskable.src)), "maskable ausente no disco");
assert.match(read(`client/public/${maskable.src}`), /zona segura|safe/i);

// Screenshots sintéticas declaradas e presentes, sem dado de paciente.
assert.ok(Array.isArray(manifest.screenshots) && manifest.screenshots.length >= 2);
for (const shot of manifest.screenshots) {
  assert.ok(existsSync(join(root, "client/public", shot.src)), `screenshot ausente: ${shot.src}`);
  assert.match(shot.label, /sint[ée]tic/i);
}
assert.ok(manifest.screenshots.some((s) => s.form_factor === "narrow"));
assert.ok(manifest.screenshots.some((s) => s.form_factor === "wide"));

// Atalhos com ícone; nenhum número clínico não verificado na descrição pública.
for (const shortcut of manifest.shortcuts) {
  assert.ok(shortcut.icons?.length >= 1, `atalho sem ícone: ${shortcut.name}`);
}
assert.doesNotMatch(JSON.stringify(manifest), /\b142\b/, "número não verificado no manifesto");

// Precache de ícones enxuto (<100 KB): icon-512 fora do APP_SHELL.
assert.doesNotMatch(sw, /"\.\/icon-512\.png"/, "icon-512 voltou ao precache");
const precacheIcons = ["icon-192.png", "icon-maskable.svg"].reduce(
  (sum, f) => sum + statSync(join(root, "client/public", f)).size,
  0,
);
assert.ok(precacheIcons < 100_000, `precache de ícones pesado: ${precacheIcons} B`);

console.log(`pwa-manifest-static: OK (precache ícones ${precacheIcons} B)`);
