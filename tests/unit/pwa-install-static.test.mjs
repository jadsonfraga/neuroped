/**
 * Contrato estático: instalação guiada PWA (auditoria 2026-12-12, PR 4).
 * Roda sem dependências: node tests/unit/pwa-install-static.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const src = readFileSync(join(root, "client/src/components/InstallPrompt.tsx"), "utf8");

// iOS: instruções manuais + detecção standalone do Safari.
assert.match(src, /Adicionar à Tela de Início/);
assert.match(src, /Compartilhar/);
assert.match(src, /standalone/);
assert.match(src, /maxTouchPoints/);
// Android/desktop: prompt nativo quando disponível, texto por plataforma.
assert.match(src, /beforeinstallprompt/);
assert.match(src, /tela inicial do celular/);
// Dispensa persistente com prazo, alvos >=44px, acima do dock no mobile.
assert.match(src, /install-dismissed-until/);
assert.match(src, /DISMISS_DAYS = 30/);
assert.match(src, /h-11 w-11/);
assert.match(src, /min-h-11/);
assert.match(src, /bottom-24/);

console.log("pwa-install-static: OK");
