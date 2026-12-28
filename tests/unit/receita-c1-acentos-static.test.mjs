// Receita C1 (PDF): textos impressos com acentuação correta. A fonte padrão
// do pdf-lib (WinAnsi) já imprime "eletrônica" no mesmo arquivo; a falta de
// acento era só de grafia.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

for (const file of ["client/src/pages/receita-c1.tsx", "client/src/pages/receita-c1-express.tsx"]) {
  const source = readFileSync(file, "utf8");
  const printed = [...source.matchAll(/(?:drawText|drawFitted)\([^"`]*["`]([^"`]+)["`]/g)].map((m) => m[1]);
  assert.ok(printed.length > 10, `${file}: textos do PDF encontrados`);
  for (const text of printed) {
    assert.doesNotMatch(
      text,
      /(?<!\p{L})(nao|validacao|verificacao|pagina|revisao|eletronica|valida|endereco|farmacia)(?!\p{L})/iu,
      `${file}: texto do PDF sem acento: "${text}"`,
    );
  }
  assert.match(source, /"VALIDAÇÃO DIGITAL"/);
  assert.match(source, /drawVia\("1a", "FARMÁCIA", 0\)/);
  // Só caracteres que a fonte WinAnsi do pdf-lib imprime (sem travessão longo
  // ou aspas tipográficas fora da tabela): acentos do português passam.
  for (const text of printed) assert.doesNotMatch(text, /[^\x20-\x7E\u00A0-\u00FF${}]/u, `${file}: caractere fora da WinAnsi em "${text}"`);
}
console.log("✓ receita C1: textos do PDF acentuados e compatíveis com a fonte");
