/**
 * Contrato estático do manifesto PWA.
 * Roda sem dependências: node tests/unit/pwa-manifest-static.test.mjs
 *
 * Garante: identidade de instalação estável (id), ícones maskable próprios
 * com área segura, nenhum serviço abandonado no manifesto e o pacote TWA
 * apontando para os mesmos ícones.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const manifestSource = read("client/public/manifest.json");
const manifest = JSON.parse(manifestSource);

// 1. id estável. Sem id, o navegador deriva a identidade do start_url sem o
// fragmento (/index.html). O id explícito fixa exatamente essa identidade:
// quem já instalou não ganha um segundo app, e mudar start_url no futuro não
// cria outro app instalado.
const base = "https://neuroped.example/manifest.json";
const startUrl = new URL(manifest.start_url, base);
startUrl.hash = "";
assert.equal(typeof manifest.id, "string", "manifest sem id");
assert.equal(new URL(manifest.id, startUrl).href, startUrl.href, "id diferente da identidade já instalada");

// 2. Campos de instalação e idioma.
assert.equal(manifest.lang, "pt-BR");
assert.equal(manifest.prefer_related_applications, false);
assert.ok(manifest.categories.includes("medical"));
assert.match(manifest.theme_color, /^#[0-9a-f]{6}$/i);
assert.match(manifest.background_color, /^#[0-9a-f]{6}$/i);

// 3. Ícones: arquivos existem, dimensão real confere e maskable não reaproveita
// o ícone "any" de borda a borda (o recorte circular do Android cortaria o
// escudo).
function pngSize(file) {
  const buf = readFileSync(file);
  assert.equal(buf.toString("ascii", 1, 4), "PNG", `${file} não é PNG`);
  return `${buf.readUInt32BE(16)}x${buf.readUInt32BE(20)}`;
}
for (const icon of manifest.icons) {
  const file = join(root, "client/public", icon.src);
  assert.ok(existsSync(file), `ícone ausente: ${icon.src}`);
  assert.equal(pngSize(file), icon.sizes, `dimensão real diferente da declarada: ${icon.src}`);
}
for (const size of ["192x192", "512x512"]) {
  const any = manifest.icons.find((i) => i.sizes === size && i.purpose === "any");
  const maskable = manifest.icons.find((i) => i.sizes === size && i.purpose === "maskable");
  assert.ok(any && maskable, `faltam ícones ${size}`);
  assert.notEqual(any.src, maskable.src, `maskable ${size} reaproveita o ícone any sem área segura`);
}

// 4. Nada de serviço abandonado nem autoagendamento no manifesto instalável.
for (const banned of [/nesplora/i, /\beeg\b/i, /eletroencefalograma/i, /agend(e|ar) (sua|seu|a) consulta/i]) {
  assert.ok(!banned.test(manifestSource), `manifesto contém termo proibido: ${banned}`);
}
for (const shortcut of manifest.shortcuts ?? []) {
  assert.ok(!/agendar|booking|reserva/i.test(`${shortcut.name} ${shortcut.url}`), `atalho de autoagendamento: ${shortcut.name}`);
}

// 5. Pacote TWA usa o mesmo ícone maskable e não declara monocromático falso
// (ícone colorido de borda a borda viraria um quadrado sólido no tema do
// Android).
const twa = JSON.parse(read("android-twa/twa-manifest.template.json"));
assert.equal(twa.maskableIconUrl, "https://__DOMINIO_DEFINITIVO__/icon-maskable-512.png");
assert.ok(!("monochromeIconUrl" in twa), "monocromático só com ícone de silhueta real");

console.log("pwa-manifest-static: OK");
