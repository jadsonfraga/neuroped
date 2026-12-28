import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

const criticalFiles = [
  "client/src/components/ClinicalReport.tsx",
  "client/src/pages/sobre.tsx",
  "client/src/pages/qualidade.tsx",
  "client/src/pages/portal-familia.tsx",
];

const forbidden = [
  "CRM-BA",
  "23384",
  "14499",
  "13119",
  "jadsonfraga@hotmail.com",
  "32013648",
  "Cardoso de Sá",
  "Av. Cardoso",
];

// Anti-regressão: os emissores de documentos migraram para a fonte única
// client/src/lib/issuer.ts — identidade pessoal hardcoded não pode voltar.
const tenantIssuerFiles = [
  "client/src/components/ClinicalReport.tsx",
  "client/src/lib/laudo/modeloSuper.ts",
];

const forbiddenInTenantIssuerFiles = [
  "drjadsonfraga@proton.me",
  "CRM-PE 25227",
];

function fail(message) {
  console.error(`❌ ${message}`);
  process.exitCode = 1;
}

function read(relPath) {
  return readFileSync(join(root, relPath), "utf8");
}

console.log("🧾 Auditando identidade institucional pública/central...");

for (const relPath of criticalFiles) {
  const text = read(relPath);
  for (const needle of forbidden) {
    if (text.includes(needle)) {
      fail(`Termo institucional antigo encontrado em ${relPath}: ${needle}`);
    }
  }
}

// Registros da Bahia (CRM-BA 23384, RQE 14499 e 13119) não valem mais:
// nenhum arquivo versionado pode voltar a citá-los. Ficam de fora apenas os
// registros históricos da remoção e os próprios testes/guardas que os proíbem.
const revokedRegistrations = [/CRM-BA/, /\b23384\b/, /\b14499\b/, /\b13119\b/];
const revokedRegistrationAllowlist = new Set([
  "scripts/guards/audit-institutional-identity.mjs",
  "docs/BUG_HUNT_2026-06-07.md",
  "docs/BUG_HUNT_2026-06-08_IDENTITY_CI_FINAL.md",
  "tests/unit/renderizador-pdf.test.mjs",
]);
// Documentos binários antigos (PDF/DOCX comprimidos) não podem ser lidos
// como texto; os relatórios com registros revogados foram removidos e não
// podem voltar.
const removedObsoleteDocuments = [
  "relatorio-neuroped.pdf",
  "relatorio-neuroped.docx",
];

const trackedFiles = execFileSync("git", ["ls-files", "-z"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
})
  .split("\0")
  .filter(Boolean);
for (const relPath of removedObsoleteDocuments) {
  if (existsSync(join(root, relPath))) {
    fail(
      `Documento antigo com registros revogados voltou ao repositório: ${relPath}`,
    );
  }
}
for (const relPath of trackedFiles) {
  if (removedObsoleteDocuments.includes(relPath)) continue;
  if (revokedRegistrationAllowlist.has(relPath)) continue;
  let buffer;
  try {
    buffer = readFileSync(join(root, relPath));
  } catch {
    continue;
  }
  if (buffer.includes(0)) continue; // binário
  const text = buffer.toString("utf8");
  for (const pattern of revokedRegistrations) {
    if (pattern.test(text)) {
      fail(
        `Registro revogado (${pattern.source}) encontrado em ${relPath}; use apenas CRM-PE 25227 e RQE 17756.`,
      );
    }
  }
}

for (const relPath of tenantIssuerFiles) {
  const text = read(relPath);
  for (const needle of forbiddenInTenantIssuerFiles) {
    if (text.includes(needle)) {
      fail(`Identidade pessoal hardcoded regrediu em ${relPath}: ${needle} (use client/src/lib/issuer.ts)`);
    }
  }
}

// Identidade pública vem da fonte única shared/public-identity.ts;
// sobre.tsx importa dela em vez de copiar endereço/telefone à mão.
const sobre = read("client/src/pages/sobre.tsx");
const publicIdentity = read("shared/public-identity.ts");
if (!sobre.includes('@shared/public-identity')) {
  fail("sobre.tsx deve importar a fonte única de identidade pública.");
}
if (!publicIdentity.includes("Rua Raimundo Lacerda")) {
  fail("public-identity.ts deve usar endereço institucional atual: Rua Raimundo Lacerda.");
}
if (!publicIdentity.includes("+5587991097371")) {
  fail("public-identity.ts deve usar telefone institucional atual no link tel.");
}
if (/\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/.test(sobre + publicIdentity)) {
  fail("dado fiscal não pertence à vitrine pública (sobre/public-identity).");
}

// Auditoria 23/12/2026, P1: a identidade profissional é só Neuropediatria. O
// tour de boas-vindas não pode voltar a apresentar o app como de psiquiatria.
if (/psiquiatria infantil/i.test(read("client/src/components/Onboarding.tsx"))) {
  fail("Onboarding.tsx não pode apresentar o NeuroPed como de psiquiatria infantil (identidade: Neuropediatria).");
}

if (process.exitCode) {
  console.error("\nResultado: identidade institucional reprovada.");
  process.exit(process.exitCode);
}

console.log("✅ Identidade institucional central aprovada.");
