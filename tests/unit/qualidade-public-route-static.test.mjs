// Frente "/qualidade pública" (avaliação 7,5→9,0, 18/12/2026). Inventário da
// página: princípios institucionais de qualidade/segurança + fotos aprovadas
// do médico; o painel de auditoria de assets é ferramenta interna e JÁ nasce
// fechado no componente (só admin/modo local — qualidade-painel-assets-admin).
// Nenhum dado de paciente, nenhuma métrica interna fora desse painel. Mesmo
// assim a rota exigia login, ao contrário das demais institucionais (/sobre,
// /servicos-clinica). Contrato travado aqui: rota pública, painel interno
// continua admin-only, página sem busca de dados clínicos.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const publicRoutes = read("client/src/lib/publicRoutes.ts");
const listed = [...publicRoutes.matchAll(/^\s*"(\/[^"]*)",/gm)].map((m) => m[1]);
assert.ok(listed.includes("/qualidade"),
  "/qualidade é página institucional e precisa ser pública como /sobre e /servicos-clinica");

const policy = read("client/src/security/routeGuardPolicy.ts");
const readerBlock = policy.slice(policy.indexOf("READER_CLINICAL_ROUTES"), policy.indexOf("] as const;", policy.indexOf("READER_CLINICAL_ROUTES")));
assert.ok(!readerBlock.includes('"/qualidade"'),
  "/qualidade não pode seguir em READER_CLINICAL_ROUTES depois de virar pública");

// O guarda independente (validate-public-split) mantém o contrato exato
// das rotas públicas: sem registro lá, o PR Check reprova o acesso.
const guard = read("scripts/guards/validate-public-split.mjs");
assert.match(guard, /"\/qualidade"/, "/qualidade precisa estar registrada no contrato MUST_BE_PUBLIC do guarda público×médico");

const page = read("client/src/pages/qualidade.tsx");
assert.match(page, /const showAssetAudit = accessMode === "local" \|\| user\?\.role === "admin";/,
  "o painel interno de auditoria deve continuar restrito a admin/modo local");
assert.match(page, /\{showAssetAudit && \(/, "a seção interna deve seguir atrás do gate showAssetAudit");
assert.doesNotMatch(page, /\/api\/(pacientes|prontuario|patients)/,
  "página pública não pode buscar dado de paciente");

console.log("✓ /qualidade pública como institucional, com o painel interno de assets restrito ao admin");
