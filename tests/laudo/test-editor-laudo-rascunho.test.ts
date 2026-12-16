// Editor de Laudos (/laudo-neuroped): rascunho local com retomada, guarda de
// PDF sem texto e fidelidade do texto integral gerado.
// 100% sintético — nenhum dado de paciente.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assinaturaEntradaLaudo,
  chaveRascunhoEditorLaudo,
  exigirTextoParaPdf,
  lerRascunhoEditorLaudo,
  serializarRascunhoEditorLaudo,
  textoLaudoDesatualizado,
} from "../../client/src/lib/laudo/rascunhoEditor.ts";
import { gerarLaudo, type EntradaLaudo } from "../../client/src/lib/laudo/gerador";
import { laudoParaTexto } from "../../client/src/lib/laudo/paraTexto";

const ENTRADA_SINTETICA: EntradaLaudo = {
  paciente: "Fulano de Tal",
  dataNascimento: "2019-03-14",
  idade: "7 anos",
  sexo: "masculino",
  cidade: "Petrolina/PE",
  dataAvaliacao: "2026-08-20",
  protocolo: "nº 2026-0145",
  motivoAvaliacao: "Encaminhado pela escola para investigação de dificuldade de atenção.",
  historiaClinica: "Segundo filho de pais saudáveis, sem doença crônica conhecida.",
  historiaNeurodesenvolvimento: "Andou aos 13 meses; primeiros vocábulos aos 22 meses.",
  gestacaoPartoPuerperio: "Gestação sem intercorrências; parto a termo; Apgar 9 e 10.",
  exameClinico: "Bom estado geral, perímetro cefálico no percentil 50.",
  exameNeurologico: "Tônus e força muscular normais, reflexos presentes e simétricos.",
  exameComportamental: "Contato visual fugaz, linguagem em frases curtas.",
  escalasInstrumentos: "M-CHAT-R/F, SNAP-IV",
  escalasResultado: "M-CHAT-R/F: 7 de 23 respostas positivas",
  documentosAnalisados: "Relatório escolar de 03/2026.",
  hipoteseDiagnostica: "TEA nível 1 de gravidade (F84.0)",
  cid10: "F84.0",
  cid11: "6A02.0",
  conduta: "Encaminhamento para fonoaudiologia e terapia ocupacional.",
  recomendacoes: "Orientações de rotina e adaptações escolares.",
  diagnosticos: [],
};

test("chave do rascunho é determinística para o mesmo vínculo", () => {
  const escopo = { usuarioId: "u1", clinicaId: "c1", pacienteId: "p1", atendimentoId: "a1" };
  assert.equal(chaveRascunhoEditorLaudo(escopo), chaveRascunhoEditorLaudo({ ...escopo }));
});

test("chave do rascunho muda com paciente, atendimento, clínica ou usuário", () => {
  const base = { usuarioId: "u1", clinicaId: "c1", pacienteId: "p1", atendimentoId: "a1" };
  const chaveBase = chaveRascunhoEditorLaudo(base);
  assert.notEqual(chaveRascunhoEditorLaudo({ ...base, pacienteId: "p2" }), chaveBase);
  assert.notEqual(chaveRascunhoEditorLaudo({ ...base, atendimentoId: "a2" }), chaveBase);
  assert.notEqual(chaveRascunhoEditorLaudo({ ...base, clinicaId: "c2" }), chaveBase);
  assert.notEqual(chaveRascunhoEditorLaudo({ ...base, usuarioId: "u2" }), chaveBase);
  assert.notEqual(chaveRascunhoEditorLaudo({ ...base, pacienteId: null }), chaveBase);
});

test("rascunho serializado volta idêntico na leitura", () => {
  const bruto = serializarRascunhoEditorLaudo(ENTRADA_SINTETICA, "Texto integral sintético.", new Date("2026-12-16T12:00:00.000Z"));
  const lido = lerRascunhoEditorLaudo(bruto);
  assert.ok(lido);
  assert.equal(lido.salvoEm, "2026-12-16T12:00:00.000Z");
  assert.equal(lido.texto, "Texto integral sintético.");
  assert.deepEqual(lido.entrada, ENTRADA_SINTETICA);
});

test("leitura do rascunho falha fechada: lixo, outra versão ou campo faltando viram null", () => {
  assert.equal(lerRascunhoEditorLaudo(null), null);
  assert.equal(lerRascunhoEditorLaudo("não é json"), null);
  assert.equal(lerRascunhoEditorLaudo("{}"), null);
  const valido = JSON.parse(serializarRascunhoEditorLaudo(ENTRADA_SINTETICA, "x"));
  assert.equal(lerRascunhoEditorLaudo(JSON.stringify({ ...valido, versao: 2 })), null);
  const semCampo = JSON.parse(serializarRascunhoEditorLaudo(ENTRADA_SINTETICA, "x"));
  delete semCampo.entrada.conduta;
  assert.equal(lerRascunhoEditorLaudo(JSON.stringify(semCampo)), null);
  const campoNumerico = JSON.parse(serializarRascunhoEditorLaudo(ENTRADA_SINTETICA, "x"));
  campoNumerico.entrada.idade = 7;
  assert.equal(lerRascunhoEditorLaudo(JSON.stringify(campoNumerico)), null);
});

test("assinatura da entrada é estável e sensível a qualquer campo", () => {
  assert.equal(assinaturaEntradaLaudo(ENTRADA_SINTETICA), assinaturaEntradaLaudo({ ...ENTRADA_SINTETICA }));
  assert.notEqual(
    assinaturaEntradaLaudo(ENTRADA_SINTETICA),
    assinaturaEntradaLaudo({ ...ENTRADA_SINTETICA, conduta: "Outra conduta sintética." }),
  );
});

test("texto desatualizado: sem geração não acusa; campo mudado depois da geração acusa", () => {
  assert.equal(textoLaudoDesatualizado(ENTRADA_SINTETICA, null), false);
  assert.equal(textoLaudoDesatualizado({ ...ENTRADA_SINTETICA }, ENTRADA_SINTETICA), false);
  assert.equal(
    textoLaudoDesatualizado({ ...ENTRADA_SINTETICA, exameClinico: "Outro exame sintético." }, ENTRADA_SINTETICA),
    true,
  );
});

test("PDF exige texto integral: vazio ou só espaços lança; texto real passa aparado", () => {
  assert.throws(() => exigirTextoParaPdf(""), /texto integral do laudo/);
  assert.throws(() => exigirTextoParaPdf("  \n  "), /texto integral do laudo/);
  assert.equal(exigirTextoParaPdf("  Laudo sintético.  "), "Laudo sintético.");
});

test("texto integral preserva as frases de abertura dos parágrafos do motor", () => {
  const texto = laudoParaTexto(gerarLaudo(ENTRADA_SINTETICA));
  assert.ok(texto.includes("Foram aplicados: M-CHAT-R/F, SNAP-IV"), "§5 abre com 'Foram aplicados' e o campo do médico");
  assert.ok(texto.includes("Os resultados apontaram: M-CHAT-R/F: 7 de 23 respostas positivas"), "§5 traz o resultado com a abertura");
  assert.ok(texto.includes("No exame clínico: Bom estado geral"), "§4 abre o exame clínico com a abertura do motor");
  assert.ok(texto.includes("À luz dos achados clínicos"), "§6 mantém a frase introdutória dos diagnósticos");
});

test("sem escalas registradas, a seção 5 sai por extenso — nunca um '.' solto", () => {
  const semEscalas: EntradaLaudo = { ...ENTRADA_SINTETICA, escalasInstrumentos: "", escalasResultado: "", documentosAnalisados: "" };
  const texto = laudoParaTexto(gerarLaudo(semEscalas));
  assert.ok(
    texto.includes("Nenhuma escala ou instrumento padronizado foi registrado nesta avaliação."),
    "frase completa da seção 5 presente no texto integral",
  );
  assert.ok(!/\n\.\n/.test(texto) && !texto.includes("\n.\n"), "nenhum parágrafo de ponto solto no texto");
});
