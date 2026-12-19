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

// Package id canonico unico do app Android (decisao do Dr. Jadson de
// 2026-12-18, antes de qualquer upload). Template, assetlinks, workflow do
// AAB, detector e artefato gerado derivam TODOS deste valor; a secao final
// deste arquivo quebra o teste se qualquer superficie divergir.
const CANONICAL_PACKAGE = "br.com.neuroped.app";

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
assert.equal(twa.packageId, CANONICAL_PACKAGE);
// Nome na loja decidido pelo Dr. Jadson em 2026-12-17; o rotulo sob o icone
// fica curto para nao ser cortado pelo launcher.
assert.equal(twa.name, "NeuroPed - Dr. Jadson");
assert.equal(twa.launcherName, "NeuroPed");
assert.equal(twa.host, "__DOMINIO_DEFINITIVO__");
assert.ok(!JSON.stringify(twa).includes("pages.dev"), "dominio provisorio nao pode virar definitivo no modelo");
assert.ok(!JSON.stringify(twa).includes("vercel.app"), "espelho nao pode virar host do app");

// assetlinks modelo: placeholders, nunca fingerprint inventado.
const assetlinks = JSON.parse(read("android-twa/assetlinks.template.json"));
assert.equal(assetlinks[0].target.package_name, twa.packageId);
assert.equal(assetlinks[0].target.package_name, CANONICAL_PACKAGE);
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
assert.match(listing, /## Nome do app[^\n]*\n\nNeuroPed - Dr\. Jadson\n/, "ficha sem o nome decidido");


// Icones dedicados: maskable com respiro e monocromatico existem, sao PNG
// 512x512 e diferem do icone comum (full-bleed seria cortado pela mascara).
import { readFileSync as readBin } from "node:fs";
const pngSize = (p) => {
  const b = readBin(join(root, p));
  assert.equal(b.toString("ascii", 1, 4), "PNG", `${p} nao e PNG`);
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
};
// Os PNGs gerados estao commitados (PR de residuo da #1772):
// o script reprodutivel e obrigatorio; se os PNGs existirem, tamanho e
// diferenca para o full-bleed sao conferidos, e manifest/TWA devem apontar
// para eles.
const genScript = read("android-twa/scripts/generate-store-assets.py");
for (const out of ["icon-maskable-512.png", "icon-monochrome-512.png", "feature-graphic-1024x500.png"]) {
  assert.ok(genScript.includes(out), `script de ativos sem saida ${out}`);
}
if (existsSync(join(root, "client/public/icon-maskable-512.png"))) {
  for (const [p, size] of [
    ["client/public/icon-maskable-512.png", 512],
    ["client/public/icon-maskable-192.png", 192],
    ["client/public/icon-monochrome-512.png", 512],
  ]) assert.deepEqual(pngSize(p), [size, size], `${p} fora do tamanho`);
  assert.deepEqual(
    pngSize("android-twa/store/assets/feature-graphic-1024x500.png"),
    [1024, 500],
    "feature graphic fora de 1024x500",
  );
  assert.notEqual(
    read("client/public/icon-maskable-512.png"),
    read("client/public/icon-512.png"),
    "maskable nao pode ser copia do icone full-bleed",
  );
  assert.ok(manifest.icons.some((i) => i.purpose === "maskable" && i.src.includes("maskable")));
  assert.ok(manifest.icons.some((i) => i.purpose === "monochrome"));
  assert.match(twa.maskableIconUrl, /icon-maskable-512\.png$/);
  assert.match(twa.monochromeIconUrl, /icon-monochrome-512\.png$/);
}

// Ficha completa e honesta: classificacao, publico 18+ sem mirar crianca,
// saude, exclusao descrita sem declarar o que ainda nao esta no ar.
for (const needle of [/[Cc]lassifica/, /18\+/, /não é dirigido a crianças/, /declaração de apps de saúde/i, /exclusao-de-conta/, /mergeado na `main`/, /Público-alvo: adultos \(18\+\)\*\*, decidido/, /[Aa]núncios: \*\*nenhum\*\*/]) {
  assert.match(listing, needle, `ficha sem: ${needle}`);
}

// Seguranca de dados item a item e lancamento repetivel, sem termo proibido
// e sem declarar conformidade.
const dataSafety = read("android-twa/store/seguranca-de-dados.md");
for (const needle of [/Informações de saúde/, /Asaas/, /Resend/, /Cloudflare/, /cifrados em trânsito/, /não é declaração de/, /\[confirmar\]/]) {
  assert.match(dataSafety, needle, `seguranca de dados sem: ${needle}`);
}
const release = read("android-twa/store/lancamento-e-assinatura.md");
for (const needle of [/US\$ 25/, /keytool/, /Play App Signing/, /API 36/, /versionCode/, /D-U-N-S/]) {
  assert.match(release, needle, `lancamento sem: ${needle}`);
}
for (const doc of [dataSafety, release]) {
  for (const banned of [/nesplora/i, /\beeg\b/i, /garant\w+ resultado/i]) {
    assert.ok(!banned.test(doc), `documento da loja com termo proibido: ${banned}`);
  }
}


// Atos do titular em um só lugar, com custo e passo, sem fingir execução
// e apontando só para documentos que existem.
const atos = read("android-twa/store/atos-do-dr-jadson.md");
assert.match(atos, /Nada aqui foi feito por agente/);
assert.match(atos, /US\$ 25/);
for (const ref of atos.matchAll(/`([a-z0-9/_.-]+\.md)`/g)) {
  assert.ok(existsSync(join(root, "android-twa/store", ref[1])), `atos cita arquivo inexistente: ${ref[1]}`);
}
assert.doesNotMatch(atos, /nesplora|\bEEG\b/i);

console.log("android-twa-static: OK");

// Levantamento da politica no ar e do publico: existe, aponta evidencia,
// marca o que o codigo nao prova e nao declara servico abandonado.
const publico = read("android-twa/store/politica-no-ar-publico-e-revisor.md");
for (const needle of [/privacy-policy\.html/, /\[CONFIRMAR/, /Uso direto pela criança/, /nunca o login clínico/]) {
  assert.match(publico, needle, `levantamento de publico sem: ${needle}`);
}
assert.doesNotMatch(publico, /nesplora|\bEEG\b/i);

// AAB de teste no CI: chave descartavel, sem publicar o AAB como artefato.
const aabWorkflow = read(".github/workflows/android-twa-aab.yml");
assert.match(aabWorkflow, /EXPECTED_PACKAGE: br\.com\.neuroped\.app/);
assert.match(aabWorkflow, /teste-descartavel/);
assert.doesNotMatch(aabWorkflow, /upload-artifact/, "AAB com chave descartavel nao pode virar artefato");

// ---------------------------------------------------------------------------
// Identidade Android unica (unificacao de 2026-12-18): nenhuma superficie
// ativa pode divergir do package id canonico, e o id substituido so pode
// sobreviver como registro historico marcado nos documentos de decisao.
// O id antigo e montado por partes para esta varredura nao se autoflagrar.
// ---------------------------------------------------------------------------
const OLD_PACKAGE = ["br.com.", "super", "neuroped", ".app"].join("");
const canonicalRe = CANONICAL_PACKAGE.replaceAll(".", "\\.");

// Detector do app (client/src/lib/androidApp.ts): existe na arvore quando a
// PR do detector esta presente; sem ela, esta parte pula sem quebrar a main.
const detectorPath = "client/src/lib/androidApp.ts";
if (existsSync(join(root, detectorPath))) {
  const detector = read(detectorPath);
  assert.match(
    detector,
    new RegExp(`ANDROID_APP_PACKAGE = "${canonicalRe}"`),
    "detector Android divergiu do package id canonico",
  );
}

// Artefato gerado: o prepare.mjs deriva o package do MESMO template (a saida
// --check ja calculada acima, `out`, carrega o package que iria ao
// twa-manifest.json e ao assetlinks.json gerados).
assert.match(out, new RegExp(`package=${canonicalRe} `), "prepare.mjs geraria pacote divergente do canonico");
// O gerador do projeto Android monta o TwaManifest a partir do mesmo
// template, entao o applicationId do projeto gerado e o packageId canonico.
const genProject = read("android-twa/scripts/generate-test-project.mjs");
assert.match(genProject, /twa-manifest\.template\.json/, "gerador de projeto nao le o template canonico");

// Varredura: o id substituido nao pode aparecer em nenhuma superficie ativa
// (configuracao, codigo, scripts, workflow ou testes).
for (const surface of [
  "android-twa/twa-manifest.template.json",
  "android-twa/assetlinks.template.json",
  "android-twa/scripts/prepare.mjs",
  "android-twa/scripts/generate-test-project.mjs",
  ".github/workflows/android-twa-aab.yml",
  "tests/unit/android-twa-static.test.mjs",
  "tests/unit/android-app-hidden-routes.test.ts",
  detectorPath,
]) {
  if (!existsSync(join(root, surface))) continue;
  assert.ok(!read(surface).includes(OLD_PACKAGE), `id Android substituido ainda ativo em ${surface}`);
}

// Documentos de decisao: o id substituido so pode aparecer em linha que o
// marca como historico/substituido — nunca como configuracao vigente.
for (const doc of [
  "android-twa/README.md",
  "android-twa/store/checklist-loja-google-play.md",
  "android-twa/store/ficha-loja-pt-br.md",
  "android-twa/store/lancamento-e-assinatura.md",
]) {
  for (const line of read(doc).split("\n")) {
    if (line.includes(OLD_PACKAGE)) {
      assert.match(line, /substitu|históric/i, `${doc}: id substituido sem marca de historico: ${line.trim()}`);
    }
  }
}

console.log("android-twa identity: OK (pacote unico, sem divergencia)");
