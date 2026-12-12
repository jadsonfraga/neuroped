// Itens 2 e 3 — PRÉ em prosa e resumo pós-consulta da família.
// Só campos registrados, faltante marcado, contradições preservadas,
// trava de aprovação e validador anti-promessa/dose/diagnóstico novo.
// Dados 100% sintéticos.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aprovarDocumento,
  criarDocumento,
  editarDocumento,
  enviarParaRevisao,
  gerarPreConsultaProsa,
  gerarResumoPosConsultaFamilia,
  liberarDocumento,
  podeCopiar,
  validarTextoFamilia,
} from "../../client/src/lib/consultaProsa";
import { findForbiddenPromiseOrDose, validatePortalDraft } from "../../shared/family-portal";

const quem = "Dr. Sintético";
const quando = "2026-12-12T15:00:00.000Z";

describe("gerarPreConsultaProsa", () => {
  it("prosa formal em primeira pessoa só com campos registrados e faltante marcado", () => {
    const texto = gerarPreConsultaProsa({
      pacienteNome: "Paciente Fictício",
      idade: "8 anos",
      campos: [
        { rotulo: "Queixa principal", valor: "Desatenção relatada pela família." },
        { rotulo: "Histórico escolar", valor: "" },
        { rotulo: "Medicações registradas", valor: "Medicamento Alfa (conferir uso atual)" },
      ],
      pendencias: ["Exame Delta sem resultado concluído."],
      perguntas: ["Houve mudança de sono desde a última consulta?"],
    });
    assert.match(texto, /Considero/);
    assert.match(texto, /Paciente Fictício/);
    assert.match(texto, /Desatenção relatada pela família/);
    assert.match(texto, /\[FALTANTE: Histórico escolar/);
    assert.match(texto, /Exame Delta sem resultado/);
    assert.match(texto, /não é conduta|revisão/i);
    assert.doesNotMatch(texto, /diagnóstico é|concluo que/i);
  });

  it("contradições ficam lado a lado, sem concluir divergência", () => {
    const texto = gerarPreConsultaProsa({
      campos: [],
      contradicoes: [{
        rotulo: "Mesma atividade em contextos diferentes",
        valores: [
          { fonte: "Família", valor: "Parou e pediu ajuda." },
          { fonte: "Escola", valor: "Terminou sozinho após lembrete." },
        ],
      }],
    });
    assert.match(texto, /Família: Parou e pediu ajuda/);
    assert.match(texto, /Escola: Terminou sozinho/);
    assert.match(texto, /não concluo|sem concluir/i);
  });
});

describe("gerarResumoPosConsultaFamilia + validador", () => {
  it("linguagem simples só de campos aprovados, sem envio automático", () => {
    const r = gerarResumoPosConsultaFamilia({
      pacienteNome: "Paciente Fictício",
      campos: [
        { rotulo: "O que conversamos", valor: "Rotina de sono e escola." },
        { rotulo: "Combinados", valor: "Manter horário de dormir e anotar dúvidas." },
      ],
    });
    assert.deepEqual(r.violacoes, []);
    assert.match(r.texto, /O que conversamos/);
    assert.match(r.texto, /nada foi enviado|não.*enviado automaticamente/i);
  });

  it("barra promessa de cura/resultado, dose e diagnóstico novo", () => {
    for (const t of [
      "Isso vai curar a criança.",
      "Resultado garantido em um mês.",
      "Aumente para 10 mg pela manhã.",
      "Dê 5 gotas à noite.",
    ]) {
      assert.ok(validarTextoFamilia(t).length > 0, t);
      assert.notEqual(findForbiddenPromiseOrDose(t), null, t);
    }
    // Diagnóstico novo é barrado pelo validador de interpretação.
    assert.ok(validarTextoFamilia("O diagnóstico de autismo está fechado.").length > 0);
    assert.deepEqual(validarTextoFamilia("Mantenha a rotina combinada e anote as dúvidas para a próxima consulta."), []);
  });

  it("validatePortalDraft recusa orientação livre com promessa ou dose (servidor e cliente)", () => {
    const promessa = validatePortalDraft({ orientacoes: [{ titulo: "Plano", texto: "Vai curar em poucas semanas." }] });
    assert.equal(promessa.ok, false);
    const dose = validatePortalDraft({ orientacoes: [{ titulo: "Plano", texto: "Use 10 mg pela manhã." }] });
    assert.equal(dose.ok, false);
    const ok = validatePortalDraft({ orientacoes: [{ titulo: "Rotina", texto: "Mantenha o horário de dormir combinado." }] });
    assert.equal(ok.ok, true);
  });
});

describe("fluxo rascunho→revisão→aprovação→liberação", () => {
  it("cópia e liberação travadas sem aprovação; edição invalida aprovação", () => {
    let doc = criarDocumento("pre", "Texto sintético.", quem, quando);
    assert.equal(doc.estado, "rascunho");
    assert.equal(podeCopiar(doc), false);
    assert.throws(() => liberarDocumento(doc, quem, quando), /aprova/i);
    assert.throws(() => aprovarDocumento(doc, quem, quando), /revisão/i);

    doc = enviarParaRevisao(doc, quem, quando);
    assert.equal(podeCopiar(doc), false);
    doc = aprovarDocumento(doc, quem, quando);
    assert.equal(doc.estado, "aprovado");
    assert.equal(podeCopiar(doc), true);
    assert.ok(doc.aprovacao?.hash);
    assert.deepEqual(doc.trilha.map((t) => t.acao), ["criado", "revisao", "aprovado"]);

    const editado = editarDocumento(doc, "Texto alterado.", quem, quando);
    assert.equal(editado.estado, "rascunho");
    assert.equal(editado.aprovacao, null);
    assert.equal(podeCopiar(editado), false);
    assert.throws(() => liberarDocumento(editado, quem, quando), /aprova/i);
  });

  it("liberação manual só após aprovação e sem violação no texto da família", () => {
    let doc = criarDocumento("pos", "Mantenha a rotina combinada.", quem, quando);
    doc = aprovarDocumento(enviarParaRevisao(doc, quem, quando), quem, quando);
    doc = liberarDocumento(doc, quem, quando);
    assert.equal(doc.estado, "liberado");
    assert.equal(podeCopiar(doc), true);

    let ruim = criarDocumento("pos", "Use 10 mg pela manhã.", quem, quando);
    ruim = aprovarDocumento(enviarParaRevisao(ruim, quem, quando), quem, quando);
    assert.throws(() => liberarDocumento(ruim, quem, quando), /dose|promessa|diagnóstico/i);
  });
});
