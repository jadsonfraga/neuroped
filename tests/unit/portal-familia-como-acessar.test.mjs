import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Dossiê 11/12/2026 (P1): o Portal da Família precisa dizer como a família
// entra. Não há login de família: o acesso individual é pelo link seguro da
// clínica. O bloco "Como acessar" mostra os três caminhos sem criar credencial.
const page = readFileSync(new URL("../../client/src/pages/portal-familia.tsx", import.meta.url), "utf8");

assert.match(page, /data-testid="portal-familia-como-acessar"/, "bloco Como acessar presente");
assert.match(page, /Recebi o link da clínica/, "caminho do link seguro");
assert.match(page, /data-testid="portal-familia-novo-link"/, "pedido de novo link pela recepção");
assert.match(page, /href="\/login"[^>]*data-testid="portal-familia-entrar"/, "entrada da equipe leva ao login");
assert.match(page, /RECEPTION_PHONE_DISPLAY/, "usa o mesmo número da recepção do plano B da marcação");
assert.doesNotMatch(page, /senha da família|login da família/i, "não inventa credencial de família");
// Proteções já existentes continuam intactas.
assert.match(page, /const canPreviewDocuments = accessMode === "local";/);
assert.match(page, /O ID do paciente nunca funciona como senha/);

console.log("✓ portal da família explica como acessar (link seguro, novo link, equipe)");
