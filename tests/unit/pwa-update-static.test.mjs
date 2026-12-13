/**
 * Contrato estático: atualização PWA sem interromper (auditoria 2026-12-12, PR 2).
 * Roda sem dependências: node tests/unit/pwa-update-static.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const sw = read("client/public/sw.js");
const manager = read("client/src/components/ServiceWorkerManager.tsx");

// Install não assume abas: skipWaiting só via mensagem de confirmação.
const installBlock = sw.slice(sw.indexOf('"install"'), sw.indexOf('"activate"'));
assert.doesNotMatch(installBlock, /self\.skipWaiting\(\)/, "skipWaiting incondicional no install");
assert.match(sw, /event\.data\?\.type === "SKIP_WAITING"/);

// Banner anuncia worker em espera sem aplicar; guarda de trabalho não salvo.
assert.match(manager, /registration\.waiting/);
assert.match(manager, /updatefound/);
assert.match(manager, /data-unsaved="true"/);
assert.match(manager, /Atualizar mesmo assim/);
assert.match(manager, /updateAppliedByUser/);
// Alvo de fechar >=44px.
assert.match(manager, /h-11 w-11/);

console.log("pwa-update-static: OK");
