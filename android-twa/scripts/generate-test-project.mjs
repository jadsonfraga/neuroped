#!/usr/bin/env node
/**
 * Gera o projeto Android (TWA) a partir de android-twa/twa-manifest.template.json
 * para COMPILAR E VALIDAR um AAB de teste. Nao e o AAB de producao:
 *  - assina com chave descartavel criada no proprio teste (nunca a de upload);
 *  - os icones sao lidos de client/public por um servidor local, sem rede;
 *  - nao escreve assetlinks.json nem nada servido pelo site.
 *
 * Uso (precisa de @bubblewrap/core instalado fora do repo):
 *   NODE_PATH=<dir>/node_modules \
 *   NEUROPED_ANDROID_HOST=<host> NEUROPED_TEST_KEYSTORE=<caminho> \
 *   node android-twa/scripts/generate-test-project.mjs <pasta-de-saida>
 */
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join, resolve, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { TwaManifest, TwaGenerator, ConsoleLog } = require("@bubblewrap/core");

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const out = process.argv[2];
const host = process.env.NEUROPED_ANDROID_HOST ?? "";
const keystore = process.env.NEUROPED_TEST_KEYSTORE ?? "";
const HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;
if (!out || !HOST.test(host) || !keystore) {
  console.error("uso: NEUROPED_ANDROID_HOST=<host> NEUROPED_TEST_KEYSTORE=<arquivo> node generate-test-project.mjs <saida>");
  process.exit(1);
}

const publicDir = join(root, "client/public");
const server = createServer((req, res) => {
  const rel = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "");
  const file = resolve(publicDir, rel);
  if (!file.startsWith(publicDir + "/") || !existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": file.endsWith(".png") ? "image/png" : "application/octet-stream" });
  res.end(readFileSync(file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const local = `http://127.0.0.1:${server.address().port}`;

try {
  const json = JSON.parse(readFileSync(join(root, "android-twa/twa-manifest.template.json"), "utf8"));
  delete json.$comment;
  for (const [key, value] of Object.entries(json)) {
    if (typeof value !== "string" || !value.includes("__DOMINIO_DEFINITIVO__")) continue;
    // Icones e manifest vem do repositorio (servidor local); o resto aponta
    // para o host.
    json[key] = /IconUrl$|^iconUrl$|^webManifestUrl$/.test(key)
      ? value.replace("https://__DOMINIO_DEFINITIVO__", local)
      : value.replaceAll("__DOMINIO_DEFINITIVO__", host);
  }
  json.signingKey = { alias: "teste-descartavel", path: resolve(keystore) };
  const twa = new TwaManifest(json);
  const error = await twa.validate();
  if (error) throw new Error(`twa-manifest invalido: ${error}`);
  await new TwaGenerator().createTwaProject(resolve(out), twa, new ConsoleLog("twa"));
  console.log(`projeto gerado em ${resolve(out)}: package=${twa.packageId} nome=${twa.name} rotulo=${twa.launcherName}`);
} finally {
  server.close();
}
// O cliente HTTP do Bubblewrap mantem conexoes abertas; sem isto o processo
// nao termina.
process.exit(0);
