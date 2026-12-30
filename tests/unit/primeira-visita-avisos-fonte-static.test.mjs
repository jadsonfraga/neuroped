// Primeira visita mais leve e letra legível (decisão do autor, 30/12/2026).
// Teste estático, sem rede, sem dado de paciente.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 1. A tour dos pais não abre sozinha; o botão continua lá.
const familia = read("client/src/pages/familia.tsx");
assert.doesNotMatch(familia, /setTimeout\(\(\) => setTourOpen\(true\)/, "a tour dos pais não abre sozinha");
assert.match(familia, /onClick=\{\(\) => setTourOpen\(true\)\}/, "o botão abre a tour");
assert.match(familia, /data-testid="familia-rever-tour"/);

// 2. O aviso legal e a capa de entrada continuam como estavam (decisões dele).
const app = read("client/src/App.tsx");
assert.match(app, /<AvisoLegalGate onAccepted=/, "o aviso legal da primeira visita continua");
assert.match(app, /<EntryCover onEnter=/, "a capa de entrada continua");

// 3. Nenhum texto de 6 a 9px nas peças compartilhadas e nas páginas públicas.
const files = [
  "client/src/components/PageHero.tsx",
  "client/src/components/Layout.tsx",
  "client/src/components/Mascote.tsx",
  "client/src/components/PremiumVisualPanel.tsx",
  "client/src/pages/especialidades-premium.tsx",
  "client/src/pages/familia.tsx",
  "client/src/pages/portal-familia.tsx",
  "client/src/pages/sobre.tsx",
  "client/src/pages/servicos-clinica.tsx",
  "client/src/pages/marcacao.tsx",
  "client/src/pages/missao-saude.tsx",
  "client/src/pages/brincando-e-aprendendo.tsx",
];
for (const file of files) {
  assert.doesNotMatch(read(file), /text-\[[6-9]px\]/, `${file} tem texto menor que 10px`);
}

console.log(`✓ tour dos pais só no botão; aviso legal e capa mantidos; ${files.length} arquivos sem texto de 6 a 9px`);
