// Auditoria 23/12/2026, P1: o PDF do laudo não menciona assistente, IA ou
// ferramenta computacional (regra do laudo do Dr. Jadson).
// Rodar: node tests/unit/laudo-pdf-sem-mencao-a-ferramenta.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const page of ["laudo-neuroped.tsx", "laudo-super.tsx"]) {
  const src = readFileSync(new URL(`../../client/src/pages/${page}`, import.meta.url), "utf8");
  for (const match of src.matchAll(/subtitle:\s*([^\n]+)/g)) {
    assert.doesNotMatch(match[1], /assistente|intelig[eê]ncia artificial|\bIA\b|ferramenta|gerad[oa] (pel|por|com)/i, `${page}: subtítulo do PDF menciona ferramenta: ${match[1]}`);
  }
}
console.log("laudo-pdf-sem-mencao-a-ferramenta: subtítulos dos PDFs de laudo sem menção a ferramenta OK");
