/**
 * Inventário TEA v1.0 — fiação estática e caso de homologação "impressão":
 * flag ligada por decisão do titular (21/12/2026), rota da família
 * registrada nas três listas,
 * painel atrás da flag no prontuário e área de impressão dedicada.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(p, "utf8");

const prontuario = read("client/src/pages/prontuario.tsx");
assert.match(prontuario, /VITE_INVENTARIO_TEA_ENABLED === "true"/, "painel atrás da flag de build");
assert.match(prontuario, /InventarioTeaPanel/, "painel importado no prontuário");

const app = read("client/src/App.tsx");
assert.match(app, /path="\/portal-familia\/inventario-tea"/, "rota da família declarada");
assert.ok(read("client/src/security/knownRoutes.ts").includes('"/portal-familia/inventario-tea"'));
assert.ok(read("client/src/lib/publicRoutes.ts").includes('"/portal-familia/inventario-tea"'));

const panel = read("client/src/components/inventario-tea/InventarioTeaPanel.tsx");
// Impressão: botão + área dedicada que imprime só a aplicação.
assert.match(panel, /window\.print\(\)/, "botão de impressão presente");
assert.match(panel, /inventario-tea-print/, "área de impressão dedicada presente");
assert.match(panel, /hidden print:block/, "área de impressão só aparece no papel");
// Limites do instrumento visíveis na UI profissional.
assert.match(panel, /exige revisão médica/i, "síntese nasce exigindo revisão médica");
assert.match(panel, /sem escore/i, "aviso de ausência de escore presente");
assert.match(panel, /perda de habilidade/i, "alerta de regressão presente");
// Nada de soma/totalização de itens no painel nem na página da família.
for (const fonte of [panel, read("client/src/pages/inventario-tea-familia.tsx")]) {
  assert.ok(!/escore\s*total|totalScore|pontua[cç][aã]o\s*total/i.test(fonte), "nenhuma totalização de itens na UI");
}

const familyPage = read("client/src/pages/inventario-tea-familia.tsx");
assert.match(familyPage, /\/api\/public-inventario-tea/, "página da família usa o endpoint público próprio");
assert.match(familyPage, /family-access-session/, "sessão familiar é a mesma do Login da Família");

// Flag LIGADA por decisão do titular em 21/12/2026 ("Liberar o Inventário
// TEA em produção"), após a homologação sintética: wrangler e workflow de
// deploy precisam declarar a flag, e o deploy aplica a migração 0057.
assert.ok(read("wrangler.toml").includes('INVENTARIO_TEA_ENABLED = "true"'), "wrangler com a flag do servidor ligada");
const deploy = read(".github/workflows/deploy-cloudflare.yml");
assert.ok(deploy.includes('VITE_INVENTARIO_TEA_ENABLED: "true"'), "deploy liga a flag de build");
assert.ok(deploy.includes("0057_inventario_tea.sql"), "deploy aplica a migração 0057");

console.log("inventario-tea-ui-static ok");
