/**
 * Auditoria 23/12/2026, P0: nenhum documento clínico é impresso, assinado ou
 * gerado em PDF por uma conta sem registro profissional (CRM/RQE).
 *
 * Rodar: node --import tsx tests/unit/emissao-registro-profissional.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  EMISSION_BLOCKED_NO_CREDENTIALS,
  UNCONFIGURED_CREDENTIALS_NOTICE,
  assertIssuerCanEmit,
  assertNoUnconfiguredCredentials,
  issuerEmissionBlockReason,
} from "../../client/src/lib/issuerEmission";

assert.equal(issuerEmissionBlockReason({ credentialsLine: "" }), EMISSION_BLOCKED_NO_CREDENTIALS);
assert.equal(issuerEmissionBlockReason({ credentialsLine: "   " }), EMISSION_BLOCKED_NO_CREDENTIALS);
assert.equal(issuerEmissionBlockReason({ credentialsLine: "CRM-PE 25227 · RQE 17756" }), null);
assert.throws(() => assertIssuerCanEmit({ credentialsLine: "" }), { message: EMISSION_BLOCKED_NO_CREDENTIALS });
assert.doesNotThrow(() => assertIssuerCanEmit({ credentialsLine: "CRM-PE 25227" }));
assert.throws(
  () => assertNoUnconfiguredCredentials("Relatório", `Administrador - ${UNCONFIGURED_CREDENTIALS_NOTICE}`),
  { message: EMISSION_BLOCKED_NO_CREDENTIALS },
);
assert.doesNotThrow(() => assertNoUnconfiguredCredentials("Relatório", "Dr. Fulano - CRM-PE 1"));

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
// Pontos únicos de saída: PDF genérico e as duas impressões genéricas.
assert.match(read("client/src/lib/documentPdf.ts"), /assertNoUnconfiguredCredentials\(/);
assert.equal((read("client/src/lib/printDocument.ts").match(/assertNoUnconfiguredCredentials\(/g) ?? []).length, 2);
// Receitas, que montam o próprio PDF e a própria impressão.
assert.match(read("client/src/pages/receita-c1.tsx"), /assertRecipeReady = \(\) => \{\n\s+assertIssuerCanEmit\(issuer\);/);
assert.match(read("client/src/pages/receita-c1-express.tsx"), /buildC1TemplatePdfBytes\([^)]*\): Promise<Uint8Array> \{\n\s+assertIssuerCanEmit\(issuer\);/);
assert.match(read("client/src/pages/receita-c1-express.tsx"), /function imprimirDuasVias\(\) \{\n\s+const blockReason = issuerEmissionBlockReason\(issuer\);/);
assert.match(read("client/src/pages/receita-notificacao.tsx"), /const handlePrint = \(\) => \{\n\s+const blockReason = issuerEmissionBlockReason\(issuer\);/);
// O painel de assinatura mostra o motivo da recusa, não só a falha genérica.
assert.match(read("client/src/components/AssinaturaIcpPanel.tsx"), /setErro\(error instanceof Error && error\.message \? error\.message/);

console.log("emissao-registro-profissional: PDF, impressão e receitas bloqueados sem CRM/RQE OK");
