// Assinatura manuscrita fora do site (decisão do Dr. Jadson, 30/12/2026).
// Até 29/12 a página Sobre mostrava uma imagem "decorativa" da assinatura;
// numa página aberta ela podia ser copiada. O contrato agora é o inverso:
// nenhuma imagem de assinatura do médico em código do cliente, e a Sobre
// mantém nome, CRM e RQE. Assinatura também nunca entra em laudo, receita,
// atestado ou PDF por este caminho.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../..", import.meta.url).pathname;
const sobre = readFileSync(join(root, "client/src/pages/sobre.tsx"), "utf8");

assert.ok(
  !existsSync(join(root, "client/src/assets/drJadsonSignatureDecorative.ts")),
  "o arquivo da assinatura decorativa não pode voltar",
);
assert.doesNotMatch(sobre, /drJadsonSignatureDecorative|np-signature-decorative/, "a Sobre não mostra assinatura");
assert.doesNotMatch(sobre, /Assinatura decorativa/, "a legenda da assinatura saiu junto com a imagem");
assert.match(sobre, /PUBLIC_IDENTITY\.crm/, "a Sobre continua mostrando o CRM");
assert.match(sobre, /PUBLIC_IDENTITY\.rqe/, "a Sobre continua mostrando o RQE");

// Nenhum módulo do cliente volta a trazer a assinatura decorativa.
const offenders = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|tsx|css)$/.test(name)) {
      const text = readFileSync(path, "utf8");
      if (/drJadsonSignatureDecorative|np-signature-decorative/.test(text)) offenders.push(path.slice(root.length));
    }
  }
}
walk(join(root, "client/src"));
assert.deepEqual(offenders, [], `assinatura decorativa voltou em: ${offenders}`);

console.log("assinatura-sobre-decorativa-static: assinatura fora do site, CRM e RQE mantidos");
