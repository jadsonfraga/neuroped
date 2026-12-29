// NOVO · "Ouvir a pergunta" no Brincando e Aprendendo (auditoria geral 29/12/2026).
// Só voz local do aparelho; texto certo para crianças que ainda não leem;
// nada guardado nem enviado.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { escolherVozLocal, textoParaOuvir } from "../../client/src/features/brincando/ouvir.ts";

const voz = (lang: string, localService: boolean, name = lang) => ({ lang, localService, name });

test("escolhe só voz local; voz on-line nunca é usada", () => {
  assert.equal(escolherVozLocal([voz("pt-BR", false, "Google português do Brasil")]), null, "voz on-line manda o texto para fora");
  assert.equal(escolherVozLocal([]), null);
  assert.equal(escolherVozLocal([voz("en-US", true)]), null, "voz local em outra língua não serve");
  assert.equal(escolherVozLocal([voz("pt-PT", true), voz("pt-BR", true, "Luciana")])?.name, "Luciana", "prefere pt-BR");
  assert.equal(escolherVozLocal([voz("pt_BR", false), voz("pt-PT", true, "Joana")])?.name, "Joana");
});

test("lê a pergunta e as opções quando são palavras, nunca as figuras", () => {
  assert.equal(textoParaOuvir("Qual destes voa?", ["🐟", "🦋", "🐢"]), "Qual destes voa?");
  assert.equal(textoParaOuvir("Qual palavra rima com GATO?", ["RATO", "BOLA", "MESA"]), "Qual palavra rima com GATO? As opções são: rato, bola, mesa.");
  assert.equal(textoParaOuvir("Quanto é 1 + 1?", ["1", "2", "3"]), "Quanto é 1 + 1?", "números não viram lista lida");
  assert.equal(textoParaOuvir("  Qual é macio?  "), "Qual é macio?");
});

test("nada guardado, nada enviado e ligado só na pergunta do quiz", () => {
  for (const file of ["client/src/features/brincando/ouvir.ts", "client/src/features/brincando/OuvirPergunta.tsx"]) {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /localStorage|sessionStorage|indexedDB|fetch\s*\(|sendBeacon|XMLHttpRequest|WebSocket|console\.log/, `${file} não pode guardar nem enviar`);
  }
  const tela = readFileSync(new URL("../../client/src/features/brincando/OuvirPergunta.tsx", import.meta.url), "utf8");
  assert.match(tela, /escolherVozLocal\(synth\.getVoices\(\)\)/, "a voz vem só da escolha local");
  assert.match(tela, /if \(!voz\) return null;/, "sem voz local o botão não aparece");
  assert.match(tela, /min-h-11/, "área de toque de 44px");
  const pagina = readFileSync(new URL("../../client/src/pages/brincando-e-aprendendo.tsx", import.meta.url), "utf8");
  assert.match(pagina, /<OuvirPergunta pergunta=\{currentQuestion\.question\} opcoes=\{currentQuestion\.options\} \/>/);
});
