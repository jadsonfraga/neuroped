#!/usr/bin/env node
/**
 * Gera twa-manifest.json e client/public/.well-known/assetlinks.json a partir
 * dos modelos, parametrizados pelo dominio definitivo e pelos fingerprints
 * reais do Play Console. Sem os valores reais, recusa gerar: placeholder em
 * producao quebraria a verificacao Digital Asset Links em silencio.
 *
 * Uso:
 *   NEUROPED_ANDROID_HOST=app.exemplo.com.br \
 *   NEUROPED_APP_SIGNING_SHA256="AA:BB:..." \
 *   NEUROPED_UPLOAD_SHA256="CC:DD:..." \
 *   node android-twa/scripts/prepare.mjs [--check]
 *
 * Fingerprints: Play Console > Release > Setup > App signing
 * (app signing key certificate = o que o aparelho ve; upload key = a chave
 * local de envio). Nenhuma chave privada entra neste repositorio.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const host = process.env.NEUROPED_ANDROID_HOST ?? "";
const appSigning = process.env.NEUROPED_APP_SIGNING_SHA256 ?? "";
const upload = process.env.NEUROPED_UPLOAD_SHA256 ?? "";
const checkOnly = process.argv.includes("--check");

const FP = /^([0-9A-Fa-f]{2}:){31}[0-9A-Fa-f]{2}$/;
const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

const errors = [];
if (!HOST.test(host)) errors.push("NEUROPED_ANDROID_HOST ausente ou invalido (host puro, sem https:// nem caminho).");
if (!FP.test(appSigning)) errors.push("NEUROPED_APP_SIGNING_SHA256 ausente ou fora do formato AA:BB:... (32 bytes).");
if (upload && !FP.test(upload)) errors.push("NEUROPED_UPLOAD_SHA256 fora do formato AA:BB:... (32 bytes).");
if (errors.length) {
  console.error("prepare.mjs: nao gerou nada.\n- " + errors.join("\n- "));
  process.exit(1);
}

const fingerprints = [appSigning.toUpperCase(), ...(upload ? [upload.toUpperCase()] : [])];

const twa = JSON.parse(readFileSync(join(root, "android-twa/twa-manifest.template.json"), "utf8"));
delete twa.$comment;
for (const key of ["host", "iconUrl", "maskableIconUrl", "monochromeIconUrl", "webManifestUrl", "fullScopeUrl"]) {
  if (typeof twa[key] !== "string") continue;
  twa[key] = twa[key].replaceAll("__DOMINIO_DEFINITIVO__", host);
}
twa.fingerprints = fingerprints.map((value) => ({ name: "Play", value }));

const assetlinks = [{
  relation: ["delegate_permission/common.handle_all_urls"],
  target: {
    namespace: "android_app",
    package_name: twa.packageId,
    sha256_cert_fingerprints: fingerprints,
  },
}];

const outputs = [
  [join(root, "android-twa/twa-manifest.json"), JSON.stringify(twa, null, 2) + "\n"],
  [join(root, "client/public/.well-known/assetlinks.json"), JSON.stringify(assetlinks, null, 2) + "\n"],
];

if (checkOnly) {
  console.log(`prepare.mjs --check OK: host=${host} package=${twa.packageId} fingerprints=${fingerprints.length} (nada escrito)`);
} else {
  for (const [path, content] of outputs) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.log(`escrito: ${path}`);
  }
  console.log("Depois do deploy, prove: curl -sI https://" + host + "/.well-known/assetlinks.json");
  console.log("Esperado: HTTP 200, content-type application/json, sem redirect.");
}
