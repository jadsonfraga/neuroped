/**
 * Contrato estatico do pacote Android (TWA) e da ficha da loja.
 * Roda sem dependencias: node tests/unit/android-twa-static.test.mjs
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

// Manifest instalavel: nome, icones 192/512 any+maskable, start_url, display.
const manifest = JSON.parse(read("client/public/manifest.json"));
assert.equal(manifest.short_name, "NeuroPed");
assert.ok(manifest.name && manifest.start_url && manifest.scope);
assert.ok(["standalone", "fullscreen", "minimal-ui"].includes(manifest.display));
for (const size of ["192x192", "512x512"]) {
  for (const purpose of ["any", "maskable"]) {
    assert.ok(
      manifest.icons.some((i) => i.sizes === size && i.purpose === purpose),
      `manifest sem icone ${size} ${purpose}`,
    );
  }
}
assert.ok(manifest.theme_color && manifest.background_color);

// Modelo TWA parametrizado: sem dominio provisório travado como definitivo.
const twa = JSON.parse(read("android-twa/twa-manifest.template.json"));
assert.equal(twa.packageId, "com.drjadsonfraga.neuroped");
assert.equal(twa.host, "__DOMINIO_DEFINITIVO__");
assert.ok(!JSON.stringify(twa).includes("pages.dev"), "dominio provisorio nao pode virar definitivo no modelo");
assert.ok(!JSON.stringify(twa).includes("vercel.app"), "espelho nao pode virar host do app");

// assetlinks modelo: placeholders, nunca fingerprint inventado.
const assetlinks = JSON.parse(read("android-twa/assetlinks.template.json"));
assert.equal(assetlinks[0].target.package_name, twa.packageId);
assert.ok(assetlinks[0].target.sha256_cert_fingerprints.every((f) => f.startsWith("__")));
// O arquivo publico so nasce com fingerprint real; placeholder nao vai ao ar.
if (existsSync(join(root, "client/public/.well-known/assetlinks.json"))) {
  const pub = read("client/public/.well-known/assetlinks.json");
  assert.ok(!pub.includes("__"), "assetlinks publico com placeholder");
  for (const fp of JSON.parse(pub)[0].target.sha256_cert_fingerprints) {
    assert.match(fp, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  }
}

// _headers serve assetlinks como JSON.
const headers = read("client/public/_headers");
assert.match(headers, /\/\.well-known\/assetlinks\.json\n\s+Content-Type: application\/json/);

// prepare.mjs recusa gerar sem valores reais e aceita formato valido (--check).
assert.throws(() =>
  execFileSync("node", ["android-twa/scripts/prepare.mjs", "--check"], { cwd: root, stdio: "pipe" }),
);
const fp = Array(32).fill("AB").join(":");
const out = execFileSync("node", ["android-twa/scripts/prepare.mjs", "--check"], {
  cwd: root,
  env: { ...process.env, NEUROPED_ANDROID_HOST: "app.exemplo.com.br", NEUROPED_APP_SIGNING_SHA256: fp },
  encoding: "utf8",
});
assert.match(out, /--check OK/);

// Ficha da loja: sem servico abandonado, sem promessa de resultado, sem
// autoagendamento; contato/lista de espera sem reserva de horario.
const listing = read("android-twa/store/ficha-loja-pt-br.md");
for (const banned of [/nesplora/i, /\beeg\b/i, /eletroencefalograma/i, /\bcura\b/i, /garant\w+ resultado/i]) {
  assert.ok(!banned.test(listing), `ficha contem termo proibido: ${banned}`);
}
assert.match(listing, /lista de espera/i);
assert.match(listing, /recep[çc][ãa]o/i);
assert.match(listing, /CRM-PE 25227/);

// Gráfico de destaque: PNG real 1024x500 (exigência do Play).
const graphic = readFileSync(join(root, "android-twa/store/grafico-destaque-1024x500.png"));
assert.equal(graphic.subarray(1, 4).toString("ascii"), "PNG");
assert.equal(graphic.readUInt32BE(16), 1024);
assert.equal(graphic.readUInt32BE(20), 500);

// Documentos de envio: sem serviço abandonado, rascunho declarado, atos do
// Dr. Jadson nunca descritos como feitos.
for (const doc of ["seguranca-dados-play.md", "lancamento-e-assinatura.md", "atos-do-dr-jadson.md"]) {
  const text = read(`android-twa/store/${doc}`);
  for (const banned of [/nesplora/i, /\beeg\b/i, /eletroencefalograma/i]) {
    assert.ok(!banned.test(text), `${doc} contem termo proibido: ${banned}`);
  }
}
assert.match(read("android-twa/store/seguranca-dados-play.md"), /rascunho/i);
assert.match(read("android-twa/store/atos-do-dr-jadson.md"), /Nada aqui foi feito por agente/);
assert.match(read("android-twa/store/atos-do-dr-jadson.md"), /US\$ 25/);

console.log("android-twa-static: OK");
