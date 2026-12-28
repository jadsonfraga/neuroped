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
  EMISSION_BLOCKED_PROFILE_PENDING,
  EMISSION_BLOCKED_PROFILE_UNAVAILABLE,
  assertEmissionAllowed,
  emissionBlockReasonNow,
  issuerEmissionBlockReason,
  setEmissionStateProvider,
  type EmissionState,
} from "../../client/src/lib/issuerEmission";

// Sem sessão profissional (demonstração local, testes de navegador): não trava.
assert.equal(issuerEmissionBlockReason({ credentialsLine: "" }), null);
assert.doesNotThrow(() => assertNoUnconfiguredCredentials(UNCONFIGURED_CREDENTIALS_NOTICE));
// Com sessão profissional autenticada e perfil sem CRM/RQE: trava.
setEmissionStateProvider(() => "no-credentials");

assert.equal(issuerEmissionBlockReason({ credentialsLine: "" }), EMISSION_BLOCKED_NO_CREDENTIALS);
assert.equal(issuerEmissionBlockReason({ credentialsLine: "   " }), EMISSION_BLOCKED_NO_CREDENTIALS);
// O estado da conta prevalece sobre o emissor que a página tem em mãos.
assert.equal(issuerEmissionBlockReason({ credentialsLine: "CRM-PE 25227 · RQE 17756" }), EMISSION_BLOCKED_NO_CREDENTIALS);
assert.throws(() => assertIssuerCanEmit({ credentialsLine: "" }), { message: EMISSION_BLOCKED_NO_CREDENTIALS });
assert.throws(
  () => assertNoUnconfiguredCredentials("Relatório", `Administrador - ${UNCONFIGURED_CREDENTIALS_NOTICE}`),
  { message: EMISSION_BLOCKED_NO_CREDENTIALS },
);
// O estado da conta trava mesmo quando o texto não traz o aviso (cabeçalho fixo).
assert.throws(() => assertNoUnconfiguredCredentials("Relatório", "NeuroPed EDJ — documento gerado eletronicamente"), { message: EMISSION_BLOCKED_NO_CREDENTIALS });

// Perfil com registro: libera, e a página ainda confere o emissor que usa.
setEmissionStateProvider(() => "allowed");
assert.equal(issuerEmissionBlockReason({ credentialsLine: "CRM-PE 25227 · RQE 17756" }), null);
assert.doesNotThrow(() => assertIssuerCanEmit({ credentialsLine: "CRM-PE 25227" }));
assert.equal(issuerEmissionBlockReason({ credentialsLine: "" }), EMISSION_BLOCKED_NO_CREDENTIALS);
assert.doesNotThrow(() => assertNoUnconfiguredCredentials("Relatório", "Dr. Fulano - CRM-PE 1"));
assert.equal(emissionBlockReasonNow(), null);

// Servidor não confirmou o perfil: trava.
setEmissionStateProvider(() => "unavailable");
assert.equal(emissionBlockReasonNow(), EMISSION_BLOCKED_PROFILE_UNAVAILABLE);
assert.throws(() => assertNoUnconfiguredCredentials("Relatório"), { message: EMISSION_BLOCKED_PROFILE_UNAVAILABLE });
assert.equal(issuerEmissionBlockReason({ credentialsLine: "CRM-PE 1" }), EMISSION_BLOCKED_PROFILE_UNAVAILABLE);

// Perfil ainda carregando: a chamada síncrona trava e pede a carga.
let state: EmissionState = "pending";
let loads = 0;
setEmissionStateProvider(() => state, async () => { loads += 1; });
assert.equal(emissionBlockReasonNow(), EMISSION_BLOCKED_PROFILE_PENDING);
assert.ok(loads >= 1, "o bloqueio por carga pendente dispara a leitura do perfil");
// Página sem emissor carregado espera; página com emissor já lido do perfil emite.
assert.equal(issuerEmissionBlockReason({ credentialsLine: "" }), EMISSION_BLOCKED_PROFILE_PENDING);
assert.equal(issuerEmissionBlockReason({ credentialsLine: "CRM-PE 1" }), null);

const run = async () => {
  // A emissão assíncrona espera a carga e decide pelo resultado.
  loads = 0;
  setEmissionStateProvider(() => state, async () => { loads += 1; state = "allowed"; });
  state = "pending";
  await assertEmissionAllowed();
  assert.equal(loads, 1);
  setEmissionStateProvider(() => state, async () => { state = "no-credentials"; });
  state = "pending";
  await assert.rejects(assertEmissionAllowed(), { message: EMISSION_BLOCKED_NO_CREDENTIALS });
  setEmissionStateProvider(() => state, async () => { throw new Error("rede"); });
  state = "pending";
  await assert.rejects(assertEmissionAllowed(), { message: EMISSION_BLOCKED_PROFILE_PENDING });
  // Provedor que falha conta como indisponível, nunca como liberado.
  setEmissionStateProvider(() => { throw new Error("falhou"); });
  assert.equal(emissionBlockReasonNow(), EMISSION_BLOCKED_PROFILE_UNAVAILABLE);
  // Sem sessão ou sem backend de perfil: não trava.
  setEmissionStateProvider(() => "not-enforced");
  await assertEmissionAllowed();
  assert.doesNotThrow(() => assertIssuerCanEmit({ credentialsLine: "" }), "sem sessão não trava");
};

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
// Pontos únicos de saída: PDF genérico e as duas impressões genéricas.
assert.match(read("client/src/lib/documentPdf.ts"), /assertNoUnconfiguredCredentials\(/);
assert.equal((read("client/src/lib/printDocument.ts").match(/assertNoUnconfiguredCredentials\(/g) ?? []).length, 2);
// Receitas, que montam o próprio PDF e a própria impressão.
assert.match(read("client/src/pages/receita-c1.tsx"), /assertRecipeReady = \(\) => \{\n\s+assertIssuerCanEmit\(issuer\);/);
assert.match(read("client/src/pages/receita-c1-express.tsx"), /buildC1TemplatePdfBytes\([^)]*\): Promise<Uint8Array> \{\n\s+assertIssuerCanEmit\(issuer\);/);
assert.match(read("client/src/pages/receita-c1-express.tsx"), /function imprimirDuasVias\(\) \{\n\s+const blockReason = issuerEmissionBlockReason\(issuer\);/);
assert.match(read("client/src/pages/receita-notificacao.tsx"), /const handlePrint = \(\) => \{\n\s+const blockReason = issuerEmissionBlockReason\(issuer\);/);
// issuer.ts informa o estado: sessão profissional, perfil pendente, falho, sem backend ou sem registro.
const issuerSource = read("client/src/lib/issuer.ts");
assert.match(issuerSource, /setEmissionStateProvider\(\(\): EmissionState => \{/);
assert.match(issuerSource, /if \(!getAccessToken\(\) \|\| isVisitorSession\(\)\) return "not-enforced";/);
assert.match(issuerSource, /if \(cachedIssuer\?\.scope !== issuerScope\(\)\) return "pending";/);
assert.match(issuerSource, /case "failed":\s*return "unavailable";/);
assert.match(issuerSource, /\}, \(\) => loadIssuer\(\)\);/);
// Só JSON com 200 confirma o perfil; HTML (host sem API) não trava; o resto falha fechado.
assert.match(issuerSource, /let profileState: ProfileState = "failed";/);
assert.match(issuerSource, /if \(profileResponse\.ok && !isJson\) profileState = "no-backend";/);
assert.doesNotMatch(issuerSource, /if \(!isJson\) profileState = "no-backend";/);
assert.match(issuerSource, /if \(profileResponse\.ok && isJson\) \{[\s\S]{0,160}profileState = "answered";/);
// Pontos que montam o próprio cabeçalho ou imprimem a tela também esperam o perfil.
assert.match(read("client/src/lib/documentPdf.ts"), /await assertEmissionAllowed\(\);\s*assertNoUnconfiguredCredentials\(/);
const printSource = read("client/src/lib/printDocument.ts");
assert.equal((printSource.match(/await assertEmissionAllowed\(\);/g) ?? []).length, 3, "texto, HTML e tela impressa");
assert.match(printSource, /printCurrentPageWithOwnerFacsimile[\s\S]{0,400}await assertEmissionAllowed\(\);/);
assert.match(read("client/src/pages/escuta-clinica.tsx"), /assertEmissionAllowed\(\)\.then\(\(\)=>window\.print\(\)/);
assert.doesNotMatch(read("client/src/pages/escuta-clinica.tsx"), /onClick=\{\(\)=>window\.print\(\)\}/);
// O painel de assinatura mostra o motivo da recusa, não só a falha genérica.
assert.match(read("client/src/components/AssinaturaIcpPanel.tsx"), /setErro\(error instanceof Error && error\.message \? error\.message/);

await run();
console.log("emissao-registro-profissional: PDF, impressão e receitas bloqueados sem CRM/RQE OK");
