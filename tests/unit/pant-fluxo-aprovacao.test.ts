// Fluxo PANT/PANTY (item 9): auditoria 5-A só aponta; PDF definitivo só
// após aprovação explícita ligada ao hash do texto revisado.
// 100% sintético — nenhum dado de paciente.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  auditar5A,
  motivosParaNaoLiberarPdf,
  podeLiberarPdf,
} from "../../client/src/lib/laudo/fluxoPant.ts";

const HASH = "a".repeat(64);
const OUTRO_HASH = "b".repeat(64);
const auditoriaOk = { executadaEm: "2026-12-12T12:00:00.000Z", markdownSha256: HASH, achados: [] };
const aprovacaoOk = { aprovadoPor: "usuario-sintetico", aprovadoEm: "2026-12-12T12:05:00.000Z", markdownSha256: HASH };

test("libera só com rascunho + auditoria 5-A + aprovação do mesmo hash", () => {
  assert.equal(podeLiberarPdf({ markdownSha256Atual: HASH, auditoria: auditoriaOk, aprovacao: aprovacaoOk }), true);
});

test("sem aprovação explícita não libera", () => {
  assert.deepEqual(
    motivosParaNaoLiberarPdf({ markdownSha256Atual: HASH, auditoria: auditoriaOk, aprovacao: null }),
    ["sem_aprovacao_explicita"],
  );
});

test("hash aprovado divergente do texto atual bloqueia", () => {
  const motivos = motivosParaNaoLiberarPdf({
    markdownSha256Atual: OUTRO_HASH,
    auditoria: { ...auditoriaOk, markdownSha256: OUTRO_HASH },
    aprovacao: aprovacaoOk,
  });
  assert.deepEqual(motivos, ["hash_aprovado_divergente"]);
});

test("auditoria 5-A de outro texto bloqueia; sem auditoria também", () => {
  assert.deepEqual(
    motivosParaNaoLiberarPdf({ markdownSha256Atual: HASH, auditoria: { ...auditoriaOk, markdownSha256: OUTRO_HASH }, aprovacao: aprovacaoOk }),
    ["auditoria_5a_de_outro_texto"],
  );
  assert.deepEqual(
    motivosParaNaoLiberarPdf({ markdownSha256Atual: HASH, auditoria: null, aprovacao: aprovacaoOk }),
    ["auditoria_5a_nao_executada"],
  );
});

test("aprovação sem responsável ou sem data bloqueia", () => {
  const motivos = motivosParaNaoLiberarPdf({
    markdownSha256Atual: HASH,
    auditoria: auditoriaOk,
    aprovacao: { aprovadoPor: " ", aprovadoEm: "", markdownSha256: HASH },
  });
  assert.deepEqual(motivos, ["aprovacao_sem_responsavel", "aprovacao_sem_data"]);
});

test("5-A aponta nota de ferramenta, identidade divergente e F90.2 sem alterar o texto", () => {
  const texto = [
    "Texto sintético de exemplo.",
    "Revista com auxílio de ferramenta computacional.",
    "Dr. Exemplo Sintético, CRM-PE 15.237, RQE 8.697.",
    "Diagnóstico sintético F90.2 registrado para teste.",
    "Soli Deo Gloria",
  ].join("\n");
  const antes = texto;
  const codigos = auditar5A(texto).map((a) => a.codigo);
  assert.equal(texto, antes);
  assert.ok(codigos.includes("NOTA_FERRAMENTA"));
  assert.ok(codigos.filter((c) => c === "IDENTIDADE_MEDICO").length >= 2);
  assert.ok(codigos.includes("CID_F90_2"));
  assert.ok(!codigos.includes("FECHO_SEM_SOLI_DEO_GLORIA"));
});

test("5-A aponta instrumento, evidência, travessão e mL sem mg no corpo; tabela fica literal", () => {
  const texto = [
    "O SNAP-IV foi aplicado pela família sintética.",
    "Uma metanálise recente foi citada no corpo.",
    "A criança sintética — segundo o relato — dorme bem.",
    "Tomar 5 mL pela manhã, conforme exemplo sintético.",
    "| SNAP-IV | 10 | metanálise |",
    "Soli Deo Gloria",
  ].join("\n");
  const codigos = auditar5A(texto).map((a) => a.codigo);
  assert.equal(codigos.filter((c) => c === "INSTRUMENTO_NO_CORPO").length, 1);
  assert.equal(codigos.filter((c) => c === "EVIDENCIA_NO_CORPO").length, 1);
  assert.ok(codigos.includes("TRAVESSAO_NO_CORPO"));
  assert.ok(codigos.includes("MEDICACAO_SEM_MG"));
});

test("5-A sem apontamentos em texto sintético limpo com identidade correta", () => {
  const texto = [
    "Considero o quadro sintético estável nesta avaliação de exemplo.",
    "Indico nova consulta em sessenta dias para reavaliação do exemplo.",
    "Dr. Jadson Fraga Araújo Júnior, CRM-PE 25.227, RQE 17.756.",
    "Soli Deo Gloria",
  ].join("\n");
  assert.deepEqual(auditar5A(texto), []);
});

test("5-A aponta fecho sem Soli Deo Gloria e trecho repetido de 12+ palavras", () => {
  const frase = "a família sintética relatou melhora do sono durante as últimas semanas de observação domiciliar";
  const texto = `${frase} neste exemplo.\n\nOutro parágrafo sintético. ${frase} novamente.`;
  const codigos = auditar5A(texto).map((a) => a.codigo);
  assert.ok(codigos.includes("FECHO_SEM_SOLI_DEO_GLORIA"));
  assert.ok(codigos.includes("TRECHO_REPETIDO"));
});
