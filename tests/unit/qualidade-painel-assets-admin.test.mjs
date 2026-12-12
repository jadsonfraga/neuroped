import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Dossiê 11/12/2026 (P1): o painel de auditoria visual de assets em /qualidade
// é ferramenta interna e fica só para administrador (ou modo local).
const page = readFileSync(new URL("../../client/src/pages/qualidade.tsx", import.meta.url), "utf8");

assert.match(page, /const showAssetAudit = accessMode === "local" \|\| user\?\.role === "admin";/);
assert.match(page, /\{showAssetAudit && \(\s*<section[^>]*data-testid="qualidade-auditoria-assets"/);
// O guard de assets continua exigindo a renderização com SafeAssetImage.
assert.match(page, /visualAssetRegistry\.map/);
assert.match(page, /SafeAssetImage/);

console.log("✓ /qualidade mostra a auditoria de assets só para administrador");
