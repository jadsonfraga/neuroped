import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");
const easy = read("client/src/components/jogo-facil/EasyGame.tsx");
const cognitivos = read("client/src/pages/testes-cognitivos-faixa-etaria.tsx");
const porFaixa = read("client/src/pages/por-faixa-etaria.tsx");
const numeros = read("client/src/pages/numeros.tsx");
const recognition = read("client/src/features/visual-recognition/Workspace.tsx");

test("voz no Modo Fácil é opt-in e lê só a fala do adulto", () => {
  assert.match(easy, /voice = false/);
  assert.match(easy, /\{voice && <ListenButton text=\{step\.say\} \/>\}/);
  assert.match(cognitivos, /<EasyGame[\s\S]*?\n\s*voice\n\s*\/>/, "Testes Cognitivos liga a voz");
  // Reconhecimento Visual é nomeação: dizer o nome entregaria a resposta.
  assert.doesNotMatch(recognition, /<EasyGame[^>]*\bvoice\b/);
  for (const other of ["client/src/components/sonda-dez/SondaDigitalGuided.tsx", "client/src/pages/jogos-familia.tsx", "client/src/pages/pre-consulta-obs10.tsx"]) {
    assert.doesNotMatch(read(other), /<EasyGame[\s\S]*?\bvoice\b[\s\S]*?\/>/, other);
  }
});

test("Ouvir nas telas guiadas lê o say, nunca estímulo, opções ou resposta", () => {
  assert.match(porFaixa, /<ListenButton text=\{item\.say\}/);
  assert.match(cognitivos, /<ListenButton text=\{q\.say\}/);
  for (const src of [porFaixa, cognitivos, easy]) {
    assert.doesNotMatch(src, /<ListenButton text=\{[^}]*\.(answer|options|target|stimulus)/);
  }
});

test("Números ganha trilha de cartões e fim silencioso, com o texto que o e2e ao vivo espera", () => {
  assert.match(numeros, /data-testid="numeros-progresso"/);
  assert.match(numeros, /<PartDone show sound=\{false\} message="Fim dos cartões" \/>/);
  assert.doesNotMatch(numeros, /ListenButton|useSpeech/, "Números continua sem voz");
});
