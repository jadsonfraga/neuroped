import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Acréscimo lúdico de 23/12/2026: o pré-retorno ganha um guia ilustrado em
// 3 passos e um exemplo fictício sob cada campo aberto. Nada é removido: os
// placeholders, campos, opções e o resumo continuam como estavam.
const page = readFileSync(new URL("../../../client/src/pages/pre-retorno.tsx", import.meta.url), "utf8");
const art = readFileSync(new URL("../../../client/src/components/illustrations/PreRetornoIllustration.tsx", import.meta.url), "utf8");
const lib = readFileSync(new URL("../../../client/src/lib/preRetornoProntuario.ts", import.meta.url), "utf8");

test("guia em 3 passos com ilustração decorativa", () => {
  assert.match(page, /data-testid="pre-retorno-como-preencher"/);
  assert.match(page, /Como preencher, em 3 passos/);
  assert.match(page, /<PreRetornoIllustration/);
  assert.match(art, /aria-hidden="true"/, "ilustração é decorativa");
  assert.doesNotMatch(art, /<image|href=|#[0-9a-fA-F]{3,8}\b|rgba?\(/, "sem imagem externa nem cor crua");
});

test("cada campo aberto tem exemplo ligado por aria-describedby", () => {
  for (const campo of ["ultima-consulta", "motivo", "sintomas", "duvida", "prioridade", "observacoes"]) {
    const id = `pre-retorno-exemplo-${campo}`;
    assert.match(page, new RegExp(`aria-describedby="${id}"`), `${campo}: input aponta para o exemplo`);
    assert.match(page, new RegExp(`<ExemploCampo id="${id}"`), `${campo}: exemplo renderizado`);
  }
});

test("exemplos não entram no resumo nem no prontuário", () => {
  const resumoBlock = page.slice(page.indexOf("const resumo"), page.indexOf("const resumo") + 4000);
  assert.doesNotMatch(resumoBlock, /EXEMPLOS_PRE_RETORNO/);
  assert.doesNotMatch(lib, /EXEMPLOS_PRE_RETORNO|Exemplo:/);
});

test("nada do que existia foi removido", () => {
  for (const trecho of [
    'placeholder="Nome ou identificação"',
    'placeholder="Data aproximada"',
    'placeholder="Principal motivo"',
    'placeholder="Relato livre. Não altera conduta automaticamente; será revisado pelo médico."',
    "Salvar pré-retorno",
    "Copiar resumo",
    "Copiar para WhatsApp",
    "Imprimir",
    "Resumo para o médico",
    "Persistência local bloqueada no modo clínico LIVE.",
  ]) assert.ok(page.includes(trecho), `preservado: ${trecho}`);
});
