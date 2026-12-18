// Camada Brasão (2026-12-17) — contrato estático executável.
// Garante: as sete peças aprovadas existem otimizadas em client/public/brand,
// cada uma ligada no seu destino (capa, sidebar, famílias, Sobre, Sobre o
// NeuroPed, login, estados vazios), os ícones PWA gerados da peça 1 têm as
// dimensões exatas do manifesto, e a assinatura (peça 7) segue isolada na
// página Sobre — nunca em laudo, receita, PDF ou fluxo de assinatura.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const size = (p) => statSync(join(root, p)).size;

// --- Arquivos públicos da camada: existem e estão leves ---
const brandFiles = {
  "client/public/brand/brasao-escudo.webp": 40_000,
  "client/public/brand/brasao-capa-escura.webp": 90_000,
  "client/public/brand/brasao-familias-clara.webp": 60_000,
  "client/public/brand/brasao-largo-azul.webp": 90_000,
  "client/public/brand/brasao-largo-creme.webp": 90_000,
  "client/public/brand/brasao-monoline.webp": 60_000,
  "client/public/brand/brasao-monoline-marca.webp": 60_000,
  "client/public/brand/brasao-monoline-escudo.webp": 60_000,
};
for (const [path, max] of Object.entries(brandFiles)) {
  assert.ok(existsSync(join(root, path)), `arquivo da Camada Brasão ausente: ${path}`);
  assert.ok(size(path) <= max, `${path} pesado demais: ${size(path)} > ${max}`);
}

// --- Ícones PWA derivados da peça 1: dimensões exatas do PNG ---
function pngSize(path) {
  const buf = readFileSync(join(root, path));
  assert.equal(buf.toString("ascii", 1, 4), "PNG", `${path} não é PNG`);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}
for (const [path, dim] of Object.entries({
  "client/public/icon-192.png": 192,
  "client/public/icon-512.png": 512,
  "client/public/icon-maskable-192.png": 192,
  "client/public/icon-maskable-512.png": 512,
  "client/public/apple-touch-icon.png": 180,
  "client/public/favicon-32.png": 32,
})) {
  const { w, h } = pngSize(path);
  assert.equal(w, dim, `${path}: largura ${w} != ${dim}`);
  assert.equal(h, dim, `${path}: altura ${h} != ${dim}`);
}
const manifest = JSON.parse(read("client/public/manifest.json"));
for (const icon of manifest.icons.filter((i) => i.type === "image/png")) {
  assert.ok(existsSync(join(root, "client/public", icon.src)), `ícone do manifesto ausente: ${icon.src}`);
}

// --- Destinos: cada peça ligada no seu lugar ---
const lib = read("client/src/lib/brasaoAssets.ts");
for (const key of ["escudo", "capaEscura", "familiasClara", "largoAzul", "largoCreme", "monolineMarca", "monolineEscudo"]) {
  assert.match(lib, new RegExp(`${key}:`), `BRASAO.${key} não declarado`);
}
const entryCover = read("client/src/components/EntryCover.tsx");
assert.match(entryCover, /BRASAO\.capaEscura/, "peça 2 fora da capa de entrada");
const layout = read("client/src/components/Layout.tsx");
assert.match(layout, /BRASAO\.escudo/, "peça 1 fora da marca compacta (Layout)");
assert.match(layout, /BRASAO\.monolineEscudo/, "detalhe monoline fora da sidebar");
assert.match(layout, /sidebar-brand-name/, "nome da sidebar preservado");
assert.match(layout, /sidebar-brand-footer/, "rodapé da sidebar preservado");
const familia = read("client/src/pages/familia.tsx");
assert.match(familia, /BRASAO\.familiasClara/, "peça 3 fora do Espaço das Famílias");
assert.match(familia, /ParentTour/, "tour dos pais preservada");
const sobre = read("client/src/pages/sobre.tsx");
assert.match(sobre, /BRASAO\.largoCreme/, "peça 5 fora da página Sobre");
const sobreNeuroped = read("client/src/pages/sobre-neuroped.tsx");
assert.match(sobreNeuroped, /BRASAO\.largoAzul/, "peça 4 fora de /sobre-neuroped");
const login = read("client/src/pages/login.tsx");
assert.match(login, /BRASAO\.monolineMarca/, "selo monoline fora do login");
const visualStates = read("client/src/components/ui/VisualStates.tsx");
assert.match(visualStates, /BRASAO\.monolineMarca/, "marca d'água fora dos estados vazios");

// --- Peça 7 (assinatura): isolada no Sobre, longe de qualquer documento ---
assert.doesNotMatch(lib, /SignatureDecorative/, "o ativo da assinatura não pode ser referenciado no módulo do brasão");
assert.match(sobre, /drJadsonSignatureDecorative/, "assinatura decorativa presente no Sobre");
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const offenders = walk(join(root, "client/src"))
  .filter((p) => /\.(ts|tsx)$/.test(p))
  .filter((p) => !p.endsWith("drJadsonSignatureDecorative.ts") && !p.endsWith("pages/sobre.tsx"))
  .filter((p) => readFileSync(p, "utf8").includes("drJadsonSignatureDecorative"));
assert.deepEqual(offenders, [], `assinatura decorativa vazou para: ${offenders.join(", ")}`);

// --- Travas herdadas: nada de serviço encerrado nas superfícies novas ---
for (const [name, src] of Object.entries({ entryCover, familia, sobre, sobreNeuroped, login })) {
  assert.ok(!/\bEEG\b|Nesplora/i.test(src), `${name}: serviço encerrado citado`);
}

console.log("camada-brasao-static: OK (7 peças ligadas, ícones exatos, assinatura isolada)");
