import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — causa sistêmica A3: a sonda do Lote D mediu as
// ações primárias de /pacientes, /documentos, /agendar, /configuracoes,
// /verificar, /area-familia e /glossario abaixo da meta interna de
// 44×44 CSS px do item A3. A causa nomeada é compartilhada: os tamanhos
// de ui/button (sm = 36 px; padrão ≈ 42 px) e ui/input (h-10 = 40 px).
// Contrato: a correção mora no sistema — todo tamanho de botão de texto
// e o campo padrão garantem min-h-11/h-11 (≥ 44 px) — com compensação
// de densidade no tamanho sm (respiro horizontal menor e gap menor),
// sem mudar rótulos, ordem, variantes ou comportamento. O tamanho lg
// já nasce em min-h-11 e não muda.

const button = fs.readFileSync("client/src/components/ui/button.tsx", "utf8");
const input = fs.readFileSync("client/src/components/ui/input.tsx", "utf8");

function sizeBlock(source, size) {
  const start = source.indexOf(`${size}: "`);
  assert.ok(start >= 0, `button: tamanho ${size} localizado`);
  return source.slice(start, source.indexOf('"', source.indexOf(': "', start) + 3));
}

const defaultSize = sizeBlock(button, "default");
assert.match(defaultSize, /min-h-11/, "button padrão: deve garantir min-h-11 (≥ 44 px — A3)");
assert.doesNotMatch(defaultSize, /min-h-10/, "button padrão: min-h-10 (40 px) não pode voltar");

const smSize = sizeBlock(button, "sm");
assert.match(smSize, /min-h-11/, "button sm: deve garantir min-h-11 (≥ 44 px — A3)");
assert.doesNotMatch(smSize, /min-h-9/, "button sm: min-h-9 (36 px) não pode voltar");
assert.match(smSize, /px-2\.5/, "button sm: compensação de densidade — respiro horizontal px-2.5");
assert.match(smSize, /gap-1\.5/, "button sm: compensação de densidade — gap-1.5");

const lgSize = sizeBlock(button, "lg");
assert.match(lgSize, /min-h-11/, "button lg: já nasce em min-h-11 e permanece");

const iconSize = sizeBlock(button, "icon");
assert.match(iconSize, /h-11 w-11/, "button icon: alvo quadrado de 44 px (h-11 w-11)");
assert.doesNotMatch(iconSize, /h-10 w-10/, "button icon: 40 px não pode voltar");

assert.match(input, /flex h-11 w-full/, "input padrão: deve ter h-11 (44 px — A3)");
assert.doesNotMatch(input, /flex h-10 w-full/, "input padrão: h-10 (40 px) não pode voltar");

console.log("visual-v2-alvos-sistema-static: OK");
