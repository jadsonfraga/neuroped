import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();

const expectedAssets = [
  "attached_assets/dr-jadson-logo.jpeg",
  "attached_assets/neuroped-logo.webp",
  "attached_assets/images/dr-jadson-logo-super.jpeg",
  "attached_assets/images/dr-jadson-arte.jpeg",
  "attached_assets/images/dr-jadson-selfie.jpeg",
  "attached_assets/images/dr-jadson-retrato-jaleco.webp",
  "attached_assets/images/dr-jadson-retrato-institucional.webp",
  "attached_assets/images/hero-brain.webp",
  "attached_assets/images/child-assessment.webp",
  "attached_assets/images/child-development.webp",
  "attached_assets/images/mental-health-child.webp",
  "attached_assets/images/neural-abstract.webp",
  "attached_assets/images/team-multiprofessional.webp",
];

const brandAssetsPath = join(root, "client/src/components/BrandAssets.tsx");
const qualidadePath = join(root, "client/src/pages/qualidade.tsx");
const inventoryPath = join(root, "ASSET_INVENTORY.md");
const docsPath = join(root, "docs/AUDITORIA_ASSETS_VISUAIS_PREMIUM.md");

function fail(message) {
  console.error(`❌ ${message}`);
  process.exitCode = 1;
}

function readText(path) {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return "";
  }
}

const brandAssets = readText(brandAssetsPath);
const qualidade = readText(qualidadePath);
const inventory = readText(inventoryPath);
const docs = readText(docsPath);

console.log("🔎 Auditando assets visuais oficiais do NeuroPed...");

for (const relPath of expectedAssets) {
  const absPath = join(root, relPath);
  if (!existsSync(absPath)) {
    fail(`Asset ausente: ${relPath}`);
    continue;
  }

  const stat = statSync(absPath);
  if (!stat.isFile()) {
    fail(`Asset não é arquivo: ${relPath}`);
  }
  if (stat.size <= 0) {
    fail(`Asset vazio: ${relPath}`);
  }

  const fileName = relPath.split("/").at(-1);
  if (!brandAssets.includes(fileName)) {
    fail(`Asset não registrado/importado em BrandAssets.tsx: ${relPath}`);
  }
  if (!brandAssets.includes(relPath)) {
    fail(`Caminho do asset não aparece em visualAssetRegistry: ${relPath}`);
  }
  if (!inventory.includes(relPath)) {
    fail(`Asset não aparece em ASSET_INVENTORY.md: ${relPath}`);
  }
}

// Dossiê 11/12/2026, P0 item 3: fotos com personagens de terceiros (Superman,
// Batman, figuras Marvel) ficam só arquivadas, fora do bundle. Nenhum código
// do cliente pode voltar a importá-las.
const retiredThirdPartyAssets = [
  "dr-jadson-consultorio-superman.jpeg",
  "dr-jadson-consultorio-batman.jpeg",
  "dr-jadson-consultorio-full.jpeg",
];
const archiveDir = "attached_assets/arquivo/personagens-terceiros-2026-12-12";
for (const fileName of retiredThirdPartyAssets) {
  if (!existsSync(join(root, archiveDir, fileName))) {
    fail(`Original arquivado ausente: ${archiveDir}/${fileName}`);
  }
  if (existsSync(join(root, "attached_assets/images", fileName))) {
    fail(`Foto com personagem de terceiros voltou para attached_assets/images: ${fileName}`);
  }
}
for (const clientFile of [brandAssetsPath, join(root, "client/src/components/PageMascotDecor.tsx"), join(root, "client/src/pages/sobre.tsx")]) {
  const source = readText(clientFile);
  for (const fileName of retiredThirdPartyAssets) {
    if (source.includes(fileName)) fail(`${clientFile} ainda importa ${fileName}`);
  }
}

// Sem autorização documentada, a foto com criança não entra em nenhum bundle
// do cliente, mesmo por uma importação direta fora de BrandAssets.
function sourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\\.[jt]sx?$/.test(entry.name) ? [path] : [];
  });
}
for (const path of sourceFiles(join(root, "client/src"))) {
  const source = readText(path);
  if (source.includes("dr-jadson-atendimento-crianca.webp") || source.includes("photography.atendimentoCrianca")) {
    fail(`Foto com criança ainda usada no cliente: ${path}`);
  }
}

if (!qualidade.includes("visualAssetRegistry")) {
  fail("/qualidade não renderiza visualAssetRegistry.");
}
if (!qualidade.includes("SafeAssetImage")) {
  fail("/qualidade não usa SafeAssetImage para detectar falhas de imagem.");
}
if (!brandAssets.includes("export const visualAssetRegistry")) {
  fail("BrandAssets.tsx não exporta visualAssetRegistry.");
}
if (!brandAssets.includes("export function SafeAssetImage")) {
  fail("BrandAssets.tsx não exporta SafeAssetImage.");
}
if (!docs.includes("Auditoria visual") && !inventory.includes("Regra de ouro")) {
  fail("Documentação visual insuficiente: falta auditoria/inventário.");
}

if (process.exitCode) {
  console.error("\nResultado: auditoria visual reprovada.");
  process.exit(process.exitCode);
}

console.log(`✅ ${expectedAssets.length} assets oficiais existem, não estão vazios, estão registrados e são renderizados em /qualidade.`);
