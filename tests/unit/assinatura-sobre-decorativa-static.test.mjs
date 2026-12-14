// Assinatura no site: apenas decorativa na página Sobre, em baixa
// resolução, com legenda de sem validade documental. Nunca pode entrar
// em documento, laudo, receita, atestado ou PDF.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../..", import.meta.url).pathname;
const sobre = readFileSync(join(root, "client/src/pages/sobre.tsx"), "utf8");
const asset = readFileSync(
  join(root, "client/src/assets/drJadsonSignatureDecorative.ts"),
  "utf8",
);

assert.match(sobre, /drJadsonSignatureDecorative/, "Sobre usa a assinatura decorativa");
assert.match(
  sobre,
  /Assinatura decorativa, sem validade para documentos\./,
  "legenda declara ausência de validade documental",
);
assert.match(sobre, /draggable=\{false\}/, "imagem não arrastável");
assert.match(asset, /NAO e assinatura de documento/, "asset documenta o limite de uso");

// Baixa resolução de propósito: data URI pequeno (480x123, ~5 KB).
const b64 = asset.match(/base64,([A-Za-z0-9+/=]+)/)?.[1] ?? "";
assert.ok(b64.length > 0, "asset contém a imagem embutida");
assert.ok(
  Buffer.from(b64, "base64").length <= 12_000,
  "assinatura permanece em baixa resolução",
);

// Nenhum outro módulo importa a assinatura decorativa.
const offenders = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx)$/.test(name)) {
      const text = readFileSync(path, "utf8");
      if (
        text.includes("drJadsonSignatureDecorative") &&
        !path.endsWith("pages/sobre.tsx") &&
        !path.endsWith("assets/drJadsonSignatureDecorative.ts")
      ) {
        offenders.push(path.slice(root.length));
      }
    }
  }
}
walk(join(root, "client/src"));
assert.deepEqual(offenders, [], `assinatura decorativa vazou para: ${offenders}`);

console.log("assinatura-sobre-decorativa-static: ok");
