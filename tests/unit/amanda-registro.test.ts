// Integridade do registro da Amanda: o que a aplicadora anota precisa chegar à revisão médica
// sem contradição, sem texto livre apresentado como fato verificado e sem perder a tentativa com apoio.
// Dados exclusivamente sintéticos.
import assert from "node:assert/strict";
import test from "node:test";
import {
  amandaFindingEligible, amandaFindings, amandaHabitualModes, amandaPreparationText, amandaResources, amandaRecordIssues, amandaRecordState, amandaReviewFacts, amandaTally,
  blankAmandaObservation, hasAmandaRecord,
} from "../../client/src/features/amanda/observation";

const base = { ...blankAmandaObservation };
const step = { id: "tablet", title: "É a vez de quem?", source: "Só tablet" };

test("contradição: 'espontaneamente' com apoio oferecido não entra na prévia do laudo", () => {
  const entry = { ...base, outcome: "Observado espontaneamente", note: "Apontou a figura.", support: "Demonstração" };
  assert.ok(amandaRecordIssues(entry).some(issue => /espontâneo.*apoio|apoio.*espontâneo/i.test(issue)));
  assert.equal(amandaFindingEligible(entry), false);
  for (const support of ["", "Sem apoio adicional"]) {
    assert.deepEqual(amandaRecordIssues({ ...entry, support }), [], support || "sem apoio registrado");
    assert.equal(amandaFindingEligible({ ...entry, support }), true);
  }
});

test("contradição: fato observado com forma de resposta 'Sem resposta' fica pendente", () => {
  for (const outcome of ["Observado após convite", "Observado espontaneamente", "Observado com apoio"]) {
    const entry = { ...base, outcome, note: "Apontou a figura.", format: "Sem resposta", support: outcome === "Observado com apoio" ? "Demonstração" : "" };
    assert.ok(amandaRecordIssues(entry).some(issue => /sem resposta/i.test(issue)), outcome);
    assert.equal(amandaFindingEligible(entry), false, outcome);
  }
  const notShown = { ...base, outcome: "Não demonstrou nesta oportunidade", note: "Duas apresentações.", access: "Compreensão suficiente nesta tarefa", format: "Sem resposta" };
  assert.equal(amandaFindingEligible(notShown), true, "ausência de resposta é coerente com 'não demonstrou'");
});

test("texto livre aparece como anotação da aplicadora, nunca como fato verificado", () => {
  const [finding] = amandaFindings(step, { ...base, outcome: "Observado após convite", note: "Apontou a figura pedida." }, false);
  assert.match(finding.text, /Anotação livre da aplicadora: Apontou a figura pedida\./);
  assert.doesNotMatch(finding.text, /fato (diretamente )?observado|comprovad|confirmad[oa] pela equipe/i);
  const facts = amandaReviewFacts({ ...base, outcome: "Observado após convite", note: "Apontou a figura pedida.", format: "Gesto ou olhar" }, false);
  const note = facts.find(f => /texto livre/i.test(f.label));
  assert.ok(note, "a revisão separa o texto livre");
  assert.equal(note.text, "Apontou a figura pedida.");
});

test("revisão distingue forma de resposta, autoria dos toques, desfecho e apoio", () => {
  const facts = amandaReviewFacts({ ...base, outcome: "Barreira de acesso à resposta", format: "CAA habitual", support: "Mediação de acesso à resposta", access: "Compreensão não confirmada", note: "Não alcançou a tela." }, true);
  const byLabel = Object.fromEntries(facts.map(f => [f.label, f.text]));
  assert.equal(byLabel["O que aconteceu"], "Barreira de acesso à resposta");
  assert.equal(byLabel["Forma de resposta"], "CAA habitual");
  assert.match(byLabel["Autoria dos toques"], /toques na tela compartilhada não identificam quem tocou/i);
  assert.equal(byLabel["Com que apoio"], "Mediação de acesso à resposta");
  assert.match(byLabel["O que não pôde ser observado"], /Barreira de acesso à resposta/);
  const empty = Object.fromEntries(amandaReviewFacts(base, false).map(f => [f.label, f.text]));
  assert.equal(empty["O que aconteceu"], "Sem registro nesta etapa");
  assert.equal(empty["Forma de resposta"], "Não registrada");
  assert.equal(empty["Autoria dos toques"], undefined);
  assert.equal(empty["Com que apoio"], "Não registrado");
});

test("tentativa com apoio é registrada à parte e a revisão mostra as duas", () => {
  const entry = {
    ...base, outcome: "Observado após convite", note: "Apontou depois de olhar para o cuidador.",
    retry: { outcome: "Observado com apoio", support: "Demonstração", note: "Imitou a demonstração e apontou." },
  };
  assert.deepEqual(amandaRecordIssues(entry), []);
  const findings = amandaFindings(step, entry, false);
  assert.deepEqual(findings.map(f => f.id), ["tablet", "tablet:apoio"]);
  assert.match(findings[0].text, /observado após convite/);
  assert.doesNotMatch(findings[0].text, /Imitou a demonstração/, "a tentativa com apoio não se mistura à inicial");
  assert.match(findings[1].text, /nova tentativa, com apoio: observado com apoio/i);
  assert.match(findings[1].text, /Apoio: demonstração\./);
  assert.match(findings[1].text, /Anotação livre da aplicadora: Imitou a demonstração e apontou\./);
  const facts = amandaReviewFacts(entry, false);
  assert.ok(facts.some(f => f.label === "Nova tentativa, com apoio" && /Observado com apoio/.test(f.text) && /Demonstração/.test(f.text)));
});

test("tentativa com apoio incompleta ou sem a inicial fica pendente, sem virar achado", () => {
  const onlyRetry = { ...base, retry: { outcome: "Observado com apoio", support: "Demonstração", note: "Apontou." } };
  assert.ok(amandaRecordIssues(onlyRetry).some(issue => /tentativa inicial/i.test(issue)));
  assert.deepEqual(amandaFindings(step, onlyRetry, false), []);
  const noSupport = { ...base, outcome: "Observado após convite", note: "Apontou.", retry: { outcome: "Observado com apoio", support: "Sem apoio adicional", note: "Apontou." } };
  assert.ok(amandaRecordIssues(noSupport).some(issue => /apoio/i.test(issue)));
  assert.deepEqual(amandaFindings(step, noSupport, false).map(f => f.id), ["tablet"], "só a inicial é elegível");
  const noNote = { ...base, outcome: "Observado após convite", note: "Apontou.", retry: { outcome: "Observado com apoio", support: "Demonstração", note: "" } };
  assert.ok(amandaRecordIssues(noNote).some(issue => /nova tentativa.*fato|fato.*nova tentativa/i.test(issue)));
});

test("tentativa com apoio conta como anotação parcial, não como desfecho, e não quebra o registro", () => {
  const partial = { ...base, retry: { outcome: "", support: "", note: "Segunda tentativa anotada." } };
  assert.equal(hasAmandaRecord(partial), true);
  assert.equal(hasAmandaRecord({ ...base, retry: { outcome: "", support: "", note: "" } }), false);
  assert.equal(amandaRecordState(partial), "Anotação parcial · desfecho não registrado");
  assert.deepEqual(amandaTally(["a"], { a: partial }, 0), { total: 1, recorded: 0, skipped: 0, partial: 1, missing: 0, ahead: 0 });
});

test("preparação registra modo de resposta habitual e recursos como contexto, nunca como desempenho", () => {
  assert.equal(amandaPreparationText("", []), "Não informado na preparação.");
  const text = amandaPreparationText("CAA habitual", ["Dispositivo de CAA habitual da criança", "Cuidador presente"]);
  assert.match(text, /Modo de resposta habitual informado: CAA habitual\./);
  assert.match(text, /Recursos disponíveis: dispositivo de CAA habitual da criança; cuidador presente\./);
  assert.match(text, /Contexto de acesso informado antes da aplicação; não é desempenho\./);
  assert.ok(amandaHabitualModes.every(mode => !/equivalen/i.test(mode)));
  assert.ok(amandaResources.length >= 4);
});

test("convite com demonstração exige conciliar o momento da resposta", () => {
  const entry = { ...base, outcome: "Observado após convite", support: "Demonstração", note: "Respondeu somente após a demonstração." };
  assert.match(amandaRecordIssues(entry).join(" "), /momento.*resposta|resposta.*momento/i);
  assert.deepEqual(amandaFindings(step, entry), []);
  assert.equal(entry.outcome, "Observado após convite");
  assert.equal(entry.note, "Respondeu somente após a demonstração.");
  assert.deepEqual(amandaRecordIssues({ ...entry, responseTiming: "Antes do apoio" }), []);
  assert.match(amandaRecordIssues({ ...entry, responseTiming: "Depois do apoio" }).join(" "), /desfecho.*apoio/i);
  assert.match(amandaRecordIssues({ ...entry, responseTiming: "Não foi possível determinar" }).join(" "), /momento.*resposta|resposta.*momento/i);
});

test("reapresentação completa é elegível quando a tentativa inicial não tem compreensão confirmada", () => {
  const entry = { ...base, outcome: "Não demonstrou nesta oportunidade", note: "Não respondeu ao convite.", retry: { outcome: "Observado com apoio", support: "Demonstração", note: "Apontou na reapresentação." } };
  assert.deepEqual(amandaFindings(step, entry).map(f => f.id), ["tablet:apoio"]);
  assert.match(amandaRecordIssues(entry).join(" "), /compreensão/i);
  assert.doesNotMatch(amandaFindings(step, entry)[0].text, /não demonstrou/i);
  assert.deepEqual(amandaFindings(step, { ...entry, retry: { ...entry.retry, note: "" } }), []);
});

test("interrupção, recusa e barreira preservam observação parcial sem afirmar ausência de fato", () => {
  for (const outcome of ["Interrompido antes de concluir", "Preferiu parar ou não realizar", "Barreira de acesso à resposta"]) {
    const facts = amandaReviewFacts({ ...base, outcome, note: "Apontou antes de parar." });
    assert.equal(facts.find(f => f.label === "O que aconteceu")?.text, outcome);
    assert.equal(facts.find(f => f.label === "Texto livre da aplicadora")?.text, "Apontou antes de parar.");
    assert.doesNotMatch(facts.map(f => f.text).join(" "), /Nada observável nesta vez/i);
  }
});
