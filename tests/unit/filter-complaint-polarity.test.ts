import assert from "node:assert/strict";
import {
  analyzeComplaintMentions,
  inferComplaintIds,
  resolveFilterAge,
} from "../../client/src/lib/filterClinicalInput.ts";
import { queixas, faixasEtarias } from "../../client/src/data/scaleFilter.ts";

// Polaridade da menção no texto livre: presente / negado / passado /
// histórico familiar / incerto. Só o PRESENTE entra sozinho no contexto do
// motor; os demais viram explicação (ou confirmação, no caso do incerto).
// Técnica espelha o leitor conservador do relatório (filterReportInput):
// análise por cláusula, com a pista consumida pela primeira menção seguinte.

const status = (query: string, id: string) =>
  analyzeComplaintMentions(query, queixas).find((m) => m.id === id)?.status;

// ── Presente: descrições positivas, inclusive as com negação intrínseca ──
assert.equal(status("não para quieto", "tdah"), "present", "'não para quieto' é descrição positiva de comportamento presente");
assert.equal(status("não fala", "linguagem"), "present");
assert.equal(status("ainda não anda", "atraso"), "present");
assert.equal(status("sem amigos na escola", "social"), "present", "'sem amigos' é o próprio descritor social");
assert.equal(status("não tem amigos", "social"), "present");
assert.deepEqual(inferComplaintIds("não para quieto", queixas), ["tdah"]);
assert.deepEqual(inferComplaintIds("mãe relata birras todos os dias", queixas), ["comportamento"], "mãe que relata é informante, não histórico familiar");

// ── Negado: nunca vira sintoma positivo ──
assert.equal(status("não tem convulsões", "epilepsia"), "negated");
assert.equal(status("sem crises convulsivas", "epilepsia"), "negated");
assert.equal(status("mãe nega convulsões", "epilepsia"), "negated");
assert.equal(status("não tem medo de nada", "ansiedade"), "negated");
assert.equal(status("ausência de tiques", "tiques"), "negated");
assert.deepEqual(inferComplaintIds("não tem convulsões", queixas), [], "'não tem convulsões' não pode sugerir epilepsia");

// ── Passado: não é queixa atual ──
assert.equal(status("teve convulsões quando bebê", "epilepsia"), "past");
assert.equal(status("tinha medo de escuro, já passou", "ansiedade"), "past");
assert.equal(status("apresentava tiques no ano passado", "tiques"), "past");
assert.deepEqual(inferComplaintIds("teve convulsões quando bebê", queixas), []);

// ── Histórico familiar: é do familiar, não da criança ──
assert.equal(status("pai tem TDAH", "tdah"), "family");
assert.equal(status("mãe com depressão", "depressao"), "family");
assert.equal(status("histórico familiar de epilepsia", "epilepsia"), "family");
assert.equal(status("mãe relata que o pai tem ansiedade", "ansiedade"), "family");
assert.deepEqual(inferComplaintIds("pai tem TDAH", queixas), []);
// A pista familiar é consumida pela primeira menção: o sintoma da criança fica
// (a depressão da mãe sai; o sono do bebê fica — e "bebê" segue sendo termo de
// contexto do vocabulário de atraso do produto, decisão preservada).
assert.deepEqual(inferComplaintIds("mãe tem depressão e o bebê não dorme", queixas), ["atraso", "sono"]);
assert.equal(status("mãe tem depressão e o bebê não dorme", "depressao"), "family");
assert.deepEqual(inferComplaintIds("pai tem TDAH e ele também não para quieto", queixas), ["tdah"], "menção presente da mesma queixa vence a familiar");

// ── Incerto: dúvida/suspeita precisa de confirmação, não entra sozinho ──
assert.equal(status("será que tem autismo?", "tea"), "uncertain");
assert.equal(status("suspeita de TDAH", "tdah"), "uncertain");
assert.equal(status("investigar convulsões", "epilepsia"), "uncertain");
assert.equal(status("descartar epilepsia", "epilepsia"), "uncertain");
assert.deepEqual(inferComplaintIds("será que tem autismo?", queixas), []);

// ── Misto: cada cláusula vale por si ──
assert.deepEqual(inferComplaintIds("não tem convulsões, mas não para quieto", queixas), ["tdah"]);
assert.deepEqual(inferComplaintIds("sem problemas de sono, mas com muita ansiedade", queixas), ["ansiedade"]);
assert.deepEqual(inferComplaintIds("teve uma crise ontem e tem convulsões", queixas), ["epilepsia"], "menção presente vence a passada da mesma queixa");

// ── Explicação em linguagem simples acompanha cada menção ──
for (const mention of analyzeComplaintMentions("não tem convulsões e pai tem TDAH", queixas)) {
  assert.ok(mention.explanation.length > 10, `menção ${mention.id} explica o entendimento`);
}

// ── Idade: campos e texto divergentes pedem escolha, sem sobrescrever ──
const divergente = resolveFilterAge({ years: "5", months: "0" }, null, "menino de 3 anos não fala", faixasEtarias);
assert.equal(divergente.status, "invalid", "campos 5 anos × texto 3 anos divergem");
assert.match(divergente.message, /5 anos/);
assert.match(divergente.message, /3 anos/);
const concordante = resolveFilterAge({ years: "5", months: "0" }, null, "menino de 5 anos não fala", faixasEtarias);
assert.equal(concordante.status, "exact");
assert.equal(concordante.ageMonths, 60);
const soCampos = resolveFilterAge({ years: "5", months: "0" }, null, "não fala", faixasEtarias);
assert.equal(soCampos.status, "exact", "sem idade no texto, os campos valem como hoje");

console.log("✓ polaridade das menções: presente/negado/passado/familiar/incerto separados; divergência de idade pede escolha");
