/**
 * Inventário TEA v1.0 — integridade do catálogo versionado e regras do
 * adaptador (bordas etárias do LEIA-ME, itens da família, validações).
 * Dados 100% do kit autoral do titular; nenhum dado de pessoa.
 */
import assert from "node:assert/strict";
import {
  CONDICOES_OBSERVACAO,
  INVENTARIO_TEA_VERSAO,
  atividadePorId,
  atividadesDaFaixa,
  camposSintese,
  faixaPorId,
  itemPermitidoParaFamilia,
  itensDaFamilia,
  perguntasDaFaixa,
  perguntasTransversais,
  referencias,
  resolverFaixaPorMeses,
  todasAtividades,
  todasFaixas,
  todasPerguntas,
  validarIntegridadeCatalogo,
  validateNovaAplicacaoInput,
  validateRegistroInput,
  validateSinteseInput,
} from "../../shared/inventario-tea/index.ts";

// ── Integridade: 11 faixas · 74 perguntas (8 T + 66 P) · 33 atividades · 17 refs
const integridade = validarIntegridadeCatalogo();
assert.equal(integridade.ok, true, integridade.problemas.join("; "));
assert.equal(INVENTARIO_TEA_VERSAO, "1.0");
assert.equal(todasFaixas().length, 11);
assert.equal(todasPerguntas().length, 74);
assert.equal(perguntasTransversais().length, 8);
assert.equal(todasAtividades().length, 33);
assert.equal(referencias().length, 17);
assert.equal(camposSintese().length, 7);
assert.ok(CONDICOES_OBSERVACAO.includes("Não observado com oportunidade"));
assert.ok(CONDICOES_OBSERVACAO.includes("Sem oportunidade ou inconclusivo"));
assert.notEqual(
  CONDICOES_OBSERVACAO.indexOf("Não observado com oportunidade"),
  CONDICOES_OBSERVACAO.indexOf("Sem oportunidade ou inconclusivo"),
  "falta de oportunidade nunca se confunde com ausência de habilidade",
);
// IDs preservados do kit, com a fonte de cada faixa.
for (const p of todasPerguntas()) assert.match(p.id, /^NPTEA-(T\d+|\d{2}-P\d+)$/);
for (const a of todasAtividades()) assert.match(a.id, /^NPTEA-\d{2}-J\d+$/);
for (const f of todasFaixas()) assert.ok(f.fontes.length > 0, `faixa ${f.id} sem fonte`);

// ── Bordas etárias: meses completos, limites inclusivos, 0–227 ─────────────
assert.equal(resolverFaixaPorMeses(0)?.id, "NPTEA-01");
assert.equal(resolverFaixaPorMeses(5)?.id, "NPTEA-01");
assert.equal(resolverFaixaPorMeses(6)?.id, "NPTEA-02");
assert.equal(resolverFaixaPorMeses(227)?.id, "NPTEA-11");
assert.equal(resolverFaixaPorMeses(228), null, "fora de 0–227 nunca resolve sozinho");
assert.equal(resolverFaixaPorMeses(null), null, "idade ausente nunca resolve sozinha");
assert.equal(resolverFaixaPorMeses(undefined), null);
assert.equal(resolverFaixaPorMeses(-1), null);
assert.equal(resolverFaixaPorMeses(5.5), null, "só meses completos (inteiros)");

// ── Família: só transversais + perguntas da faixa autorizada ────────────────
const itensFamilia = itensDaFamilia("NPTEA-01");
assert.equal(itensFamilia.length, 8 + perguntasDaFaixa("NPTEA-01").length);
assert.ok(itensFamilia.every((i) => i.tipo === "T" || i.tipo === "P"), "família nunca vê atividade J");
assert.equal(itemPermitidoParaFamilia("NPTEA-01", "NPTEA-T1"), true);
assert.equal(itemPermitidoParaFamilia("NPTEA-01", "NPTEA-01-P1"), true);
assert.equal(itemPermitidoParaFamilia("NPTEA-01", "NPTEA-02-P1"), false, "pergunta de outra faixa não é da família");
assert.equal(itemPermitidoParaFamilia("NPTEA-01", "NPTEA-01-J1"), false, "atividade não é da família");

// ── Nova aplicação: regras de seleção de faixa ──────────────────────────────
const base = { informanteNome: "Mãe Sintética", informanteParentesco: "mãe" };
assert.equal(validateNovaAplicacaoInput({ ...base, idadeMeses: 5, faixaOrigem: "idade" }).ok, true);
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: 5, faixaOrigem: "idade" }).ok &&
    validateNovaAplicacaoInput({ ...base, idadeMeses: 5, faixaOrigem: "idade" }).value.faixaId,
  "NPTEA-01",
);
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: 5, faixaOrigem: "idade", faixaId: "NPTEA-02" }).ok,
  false,
  "faixa divergente da idade é recusada",
);
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: 228, faixaOrigem: "idade" }).ok,
  false,
  "228 meses não entra pela idade",
);
const explicita228 = validateNovaAplicacaoInput({ ...base, idadeMeses: 228, faixaOrigem: "explicita", faixaId: "NPTEA-11" });
assert.equal(explicita228.ok, true, "228 meses entra por seleção explícita");
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: null, faixaOrigem: "idade" }).ok,
  false,
  "sem idade, origem 'idade' é recusada",
);
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: null, faixaOrigem: "explicita" }).ok,
  false,
  "sem idade e sem faixa explícita é recusado",
);
assert.equal(
  validateNovaAplicacaoInput({ ...base, idadeMeses: 30, faixaOrigem: "corrigida", faixaId: "NPTEA-04" }).ok,
  false,
  "adaptação manual sem justificativa é recusada",
);
assert.equal(
  validateNovaAplicacaoInput({
    ...base, idadeMeses: 30, faixaOrigem: "corrigida", faixaId: "NPTEA-04",
    justificativaFaixa: "Prematuridade: idade corrigida registrada pelo médico.",
  }).ok,
  true,
);
assert.equal(validateNovaAplicacaoInput({ ...base, idadeMeses: 5, faixaOrigem: "idade", informanteNome: " " }).ok, false, "informante é obrigatório");
assert.equal(validateNovaAplicacaoInput({ idadeMeses: 5, faixaOrigem: "idade" }).ok, false, "campos vazios não criam aplicação");

// ── Registro: amostras, condição e campos vazios ────────────────────────────
const j1 = atividadePorId("NPTEA-01-J1");
assert.ok(j1);
assert.equal(
  validateRegistroInput({ itemId: "NPTEA-01-J1", conteudo: { relato: "Olhou para a mãe." } }, "NPTEA-01").ok,
  false,
  "atividade sem condição de observação é recusada",
);
const amostra = validateRegistroInput(
  { itemId: "NPTEA-01-J1", condicao: "Não observado com oportunidade", conteudo: { relato: "" } },
  "NPTEA-01",
);
assert.equal(amostra.ok, true, "condição sozinha já é registro válido (sem preencher por omissão)");
assert.equal(amostra.value.condicao, "Não observado com oportunidade");
assert.equal(
  validateRegistroInput({ itemId: "NPTEA-01-P1", conteudo: {} }, "NPTEA-01").ok,
  false,
  "registro totalmente vazio é recusado",
);
assert.equal(
  validateRegistroInput({ itemId: "NPTEA-02-P1", conteudo: { relato: "x" } }, "NPTEA-01").ok,
  false,
  "pergunta de outra faixa é recusada",
);
assert.equal(
  validateRegistroInput({ itemId: "NPTEA-99-P1", conteudo: { relato: "x" } }, "NPTEA-01").ok,
  false,
  "item inexistente é recusado",
);
assert.equal(faixaPorId("NPTEA-11")?.mesesMax, 227);

// ── Síntese: só campos do catálogo ──────────────────────────────────────────
assert.equal(validateSinteseInput({ contexto: "texto" }).ok, true);
assert.equal(validateSinteseInput({ escoreTotal: "42" }).ok, false, "campo de escore não existe neste instrumento");

console.log("inventario-tea-catalog ok");
