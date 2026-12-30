/**
 * Decisões do Dr. Jadson sobre a auditoria de 29/12, tomadas em 30/12/2026.
 * Uma trava por decisão aplicada no código:
 *  4. o texto de privacidade não diz mais que os diários funcionam sem login;
 *  5. "birra" e "convulsão" levam à orientação aos pais (temas já publicados);
 *  6. "Neuropediatria", sem o "infantil" redundante, nas superfícies públicas;
 *  9. o guia do menu não atribui ao médico a especialidade de psiquiatria.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 4. Privacidade coerente com a prática: diários exigem login; a CAA não guarda nada sozinha.
const storage = read("client/src/lib/storageModeStatement.ts");
const remote = storage.slice(storage.indexOf("remote: {"), storage.indexOf("local: {"));
assert.doesNotMatch(remote, /como CAA e diários|diários, guardam/, "o texto remoto não pode dizer que os diários funcionam sem login");
assert.match(remote, /Os diários exigem login\./);
assert.match(remote, /use Exportar/);
assert.doesNotMatch(read("client/src/lib/publicRoutes.ts"), /"\/diario-sono",/, "diário de sono segue fora das rotas públicas");

// 5. Busca pública: as duas palavras levam à orientação aos pais, que já traz os temas.
const terms = read("client/src/data/publicSearchTerms.ts");
const orientacao = terms.slice(terms.indexOf('"/orientacao-parental": ['), terms.indexOf('"/marcos-desenvolvimento"'));
assert.match(orientacao, /"Birra"/);
assert.match(orientacao, /"Convulsão"/);
const page = read("client/src/pages/orientacao-parental.tsx");
assert.match(page, /SAMU\/192/, "a orientação de crise que a busca promete continua na página");
assert.match(page, /TOD/, "o tema de comportamento que a busca promete continua na página");

// 6. Sem "Neuropediatria infantil".
for (const path of ["client/src/pages/sobre.tsx", "client/src/components/PremiumVisualPanel.tsx"]) {
  assert.doesNotMatch(read(path), /Neuropediatria infantil/, `${path} voltou a dizer "Neuropediatria infantil"`);
}

// 9. Guia renomeado; a rota continua a mesma.
const nav = read("client/src/data/navigation.ts");
assert.match(nav, /\{ href: "\/psiquiatria", label: "Guia de saúde mental"/);
assert.doesNotMatch(nav, /Guia psiquiátrico/);
assert.match(read("client/src/pages/psiquiatria-guia.tsx"), /Guia de Saúde Mental Infantil/);

console.log("decisoes-30-12-static: privacidade, busca, nome da especialidade e guia OK");
