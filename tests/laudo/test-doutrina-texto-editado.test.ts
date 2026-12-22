import { test } from "node:test";
import assert from "node:assert/strict";
import * as doutrina from "../../client/src/lib/laudo/doutrina.ts";
import { gerarEValidar } from "../../client/src/lib/laudo/gerador.ts";
import { laudoParaTexto } from "../../client/src/lib/laudo/paraTexto.ts";

const entrada = {
  paciente: "Criança Sintética Alfa",
  dataNascimento: "2019-03-14",
  idade: "7 anos",
  sexo: "feminino",
  cidade: "Cidade Fictícia/PE",
  dataAvaliacao: "2026-12-21",
  protocolo: "SINT-001",
  motivoAvaliacao: "Avaliação sintética de neurodesenvolvimento.",
  historiaClinica: "Sem dado clínico real.",
  historiaNeurodesenvolvimento: "Relato fictício para teste.",
  gestacaoPartoPuerperio: "Sem intercorrências no cenário sintético.",
  exameClinico: "Registro fictício.",
  exameNeurologico: "Registro fictício.",
  exameComportamental: "Registro fictício.",
  escalasInstrumentos: "",
  escalasResultado: "",
  documentosAnalisados: "",
  hipoteseDiagnostica: "Transtorno do espectro autista (F84.0).",
  cid10: "F84.0",
  cid11: "6A02.0",
  conduta: "Seguimento sintético.",
  recomendacoes: "",
  diagnosticos: [],
};

const { laudo, qa } = gerarEValidar(entrada);
const texto = laudoParaTexto(laudo);
const validarTexto = doutrina.validarDoutrinaTexto;

test("texto gerado intacto mantém QA aprovado", () => {
  assert.match(qa, /^APROVADO/);
  assert.equal(validarTexto?.(texto)?.aprovado, true);
});

test("edição manual que remove CID-11 da capa reprova o texto atual", () => {
  const editado = texto.replace(/^CID-11: 6A02\.0$/m, "");
  assert.notEqual(editado, texto);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("capa: CID-11")));
});

test("edição manual que remove CID-11 da linha diagnóstica reprova", () => {
  const editado = texto.replace(" | CID-11: 6A02.0", "");
  assert.notEqual(editado, texto);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 1") && v.includes("CID-11")));
});

test("linha diagnóstica sem marcador de lista não esconde CID-11 removido", () => {
  const editado = texto.replace("• Transtorno do espectro autista", "Transtorno do espectro autista")
    .replace(" | CID-11: 6A02.0", "");
  assert.notEqual(editado, texto);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 1") && v.includes("CID-11")));
});

test("linha diagnóstica sem marcador nem códigos não passa silenciosamente", () => {
  const editado = texto.replace(/• Transtorno do espectro autista[^\n]+\| CID-10: F84\.0 \| CID-11: 6A02\.0/,
    "Transtorno do espectro autista");
  assert.notEqual(editado, texto);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 1") && v.includes("CID-10")));
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 1") && v.includes("CID-11")));
});

test("segunda linha diagnóstica adulterada não se esconde atrás da primeira válida", () => {
  const dois = laudoParaTexto(gerarEValidar({
    ...entrada,
    hipoteseDiagnostica: "Transtorno do espectro autista (F84.0); Transtorno de atenção (F90.0).",
    cid10: "F84.0 · F90.0",
    cid11: "6A02.0 · 6A05.2",
  }).laudo);
  assert.match(dois, /• Transtorno de atenção[^\n]*CID-11: 6A05\.2/);
  assert.equal(validarTexto?.(dois)?.aprovado, true);
  const editado = dois.replace(/• Transtorno de atenção[^\n]*CID-11: 6A05\.2/,
    "Transtorno de atenção");
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 2") && v.includes("CID-10")));
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 2") && v.includes("CID-11")));
});

test("diagnóstico sem códigos junto à introdução não se esconde atrás de outra linha válida", () => {
  const dois = laudoParaTexto(gerarEValidar({
    ...entrada,
    hipoteseDiagnostica: "Transtorno do espectro autista (F84.0); Transtorno de atenção (F90.0).",
    cid10: "F84.0 · F90.0",
    cid11: "6A02.0 · 6A05.2",
  }).laudo);
  const editado = dois
    .replace(/\n\n• Transtorno do espectro autista[^\n]+/, "\nTranstorno do espectro autista")
    .replace("\n• Transtorno de atenção", "\n\n• Transtorno de atenção");
  assert.notEqual(editado, dois);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 1") && v.includes("CID-10")));
});

test("linha diagnóstica numerada não vira cabeçalho para esconder CID-11", () => {
  const dois = laudoParaTexto(gerarEValidar({
    ...entrada,
    hipoteseDiagnostica: "Transtorno do espectro autista (F84.0); Transtorno de atenção (F90.0).",
    cid10: "F84.0 · F90.0",
    cid11: "6A02.0 · 6A05.2",
  }).laudo);
  const editado = dois.replace(/• Transtorno de atenção[^\n]*CID-11: 6A05\.2/,
    "2. Transtorno de atenção | CID-10: F90.0");
  assert.notEqual(editado, dois);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("diagnóstico 2") && v.includes("CID-11")));
});

test("edição manual com conector vetado reprova; retirá-lo reaprova", () => {
  const editado = texto.replace("O plano terapêutico", "Vale ressaltar que o plano terapêutico");
  assert.notEqual(editado, texto);
  const resultado = validarTexto?.(editado);
  assert.equal(resultado?.aprovado, false);
  assert.ok(resultado?.violacoes.some((v) => v.includes("vale ressaltar")));
  assert.equal(validarTexto?.(editado.replace("Vale ressaltar que o plano terapêutico", "O plano terapêutico"))?.aprovado, true);
});

test("corrigir manualmente CID-11 ausente reaprova a versão atual", () => {
  const semCid11 = laudoParaTexto(gerarEValidar({ ...entrada, cid11: "" }).laudo);
  assert.equal(validarTexto?.(semCid11)?.aprovado, false);
  const corrigido = semCid11
    .replace(/^CID-10: F84\.0$/m, "CID-10: F84.0\nCID-11: 6A02.0")
    .replace(" | CID-11: ", " | CID-11: 6A02.0");
  assert.notEqual(corrigido, semCid11);
  assert.equal(validarTexto?.(corrigido)?.aprovado, true);
});
