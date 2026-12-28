// Pré-retorno público: o resumo copiado, impresso e enviado por WhatsApp é
// sempre o do formulário na tela, nunca a versão salva antes de uma edição.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("client/src/pages/pre-retorno.tsx", "utf8");
assert.doesNotMatch(page, /buildResumo\(saved/, "resumo não pode vir da versão salva");
assert.match(page, /buildResumo\(draft\)/, "resumo vem do formulário atual");
assert.match(page, /buildPreRetornoProntuarioItems\(draft\)/, "prontuário e resumo usam a mesma fonte");
assert.match(page, /Pré-retorno salvo neste aparelho/, "salvar confirma para a família");
console.log("✓ pré-retorno: resumo sempre atual e salvar confirmado");
