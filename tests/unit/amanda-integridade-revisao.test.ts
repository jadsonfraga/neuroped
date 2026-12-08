// Integridade da revisão da Amanda (P0, aos 48 meses): edição da prévia, conciliação de apoio,
// elegibilidade por tentativa e desfecho de aplicação distinto da observação parcial.
// Dados exclusivamente sintéticos; nenhuma gravação, escore ou diagnóstico.
import assert from "node:assert/strict";
import test from "node:test";
import {
  amandaAttemptGaps, amandaFindingEligible, amandaFindings, amandaInitialIssues, amandaRecordIssues, amandaRetryEligible,
  amandaRetryIssues, amandaReviewFacts, blankAmandaObservation, type AmandaObservation,
} from "../../client/src/features/amanda/observation";
import {
  amandaPreviewEditText, amandaPreviewRebuild, amandaPreviewReviseEdit, amandaPreviewToggle, amandaPreviewView, emptyAmandaPreviewDraft,
} from "../../client/src/features/amanda/previewState";
import { amandaPlan, prepareAmandaPlan } from "../../client/src/features/amanda/plan";

const base: AmandaObservation = { ...blankAmandaObservation };
const step = { id: "eon", title: "História em três cenas", source: "EON" };

// ---------- Falha 2: desfecho, apoio e momento da resposta ----------

test("F2: 'após convite' com demonstração pede conciliação explícita e não entra na prévia", () => {
  const entry = { ...base, outcome: "Observado após convite", support: "Demonstração", note: "Respondeu só depois da demonstração." };
  const issues = amandaRecordIssues(entry);
  assert.ok(issues.some(issue => /antes ou depois do apoio/i.test(issue)), issues.join(" | "));
  assert.equal(amandaFindingEligible(entry), false);
  assert.deepEqual(amandaFindings(step, entry), []);
  assert.equal(entry.note, "Respondeu só depois da demonstração.", "o relato da aplicadora é preservado");
  assert.equal(entry.outcome, "Observado após convite", "o desfecho não é corrigido em silêncio");
});

test("F2: o texto livre nunca é usado para inferir a sequência", () => {
  for (const note of ["Respondeu antes de qualquer apoio.", "Respondeu depois da demonstração.", ""]) {
    const entry = { ...base, outcome: "Observado após convite", support: "Demonstração", note };
    assert.equal(amandaFindingEligible(entry), false, note || "sem nota");
  }
});

test("F2: momento registrado decide a compatibilidade, sem alterar o desfecho", () => {
  const after = { ...base, outcome: "Observado após convite", support: "Demonstração", note: "Apontou.", responseTiming: "Depois do apoio" };
  assert.ok(amandaRecordIssues(after).some(issue => /após convite.*depois do apoio/i.test(issue)));
  assert.equal(amandaFindingEligible(after), false);
  const unsure = { ...after, responseTiming: "Não foi possível determinar" };
  assert.ok(amandaRecordIssues(unsure).some(issue => /antes ou depois do apoio/i.test(issue)));
  assert.equal(amandaFindingEligible(unsure), false);
  const before = { ...after, responseTiming: "Antes do apoio" };
  assert.deepEqual(amandaRecordIssues(before), []);
  const [finding] = amandaFindings(step, before);
  assert.match(finding.text, /observado após convite\./);
  assert.match(finding.text, /Apoio: demonstração\./);
  assert.match(finding.text, /Momento da resposta: antes do apoio\./);
  const supported = { ...base, outcome: "Observado com apoio", support: "Demonstração", note: "Apontou.", responseTiming: "Antes do apoio" };
  assert.ok(amandaRecordIssues(supported).some(issue => /com apoio.*antes do apoio/i.test(issue)));
  assert.equal(amandaFindingEligible(supported), false);
  for (const support of ["", "Sem apoio adicional"]) {
    assert.deepEqual(amandaRecordIssues({ ...base, outcome: "Observado após convite", note: "Apontou.", support }), [], support || "sem apoio");
  }
  assert.deepEqual(amandaRecordIssues({ ...supported, responseTiming: "" }), [], "'com apoio' sem momento continua válido");
  const facts = Object.fromEntries(amandaReviewFacts(after).map(f => [f.label, f.text]));
  assert.equal(facts["Momento da resposta"], "Depois do apoio");
});

// ---------- Falha 3: elegibilidade e lacunas por tentativa ----------

const f3: AmandaObservation = {
  ...base, outcome: "Não demonstrou nesta oportunidade", note: "Olhou as cenas sem tocar.",
  retry: { outcome: "Observado com apoio", support: "Demonstração", note: "Ordenou as cenas após a demonstração." },
};

test("F3: reapresentação completa vira achado distinto, mesmo com a inicial pendente", () => {
  assert.ok(amandaInitialIssues(f3).some(issue => /compreensão/i.test(issue)));
  assert.deepEqual(amandaRetryIssues(f3), []);
  assert.equal(amandaFindingEligible(f3), false, "a inicial não vira achado negativo");
  assert.equal(amandaRetryEligible(f3), true);
  const findings = amandaFindings(step, f3);
  assert.deepEqual(findings.map(f => f.id), ["eon:apoio"]);
  const [retry] = findings;
  assert.match(retry.text, /nova tentativa, com apoio: observado com apoio\./i);
  assert.match(retry.text, /Apoio: demonstração\./);
  assert.match(retry.text, /não descreve a tentativa inicial/i);
  assert.doesNotMatch(retry.text, /Olhou as cenas sem tocar|não demonstrou/i, "sem inferência sobre a primeira tentativa");
});

test("F3: lacunas separadas por tentativa", () => {
  const gaps = amandaAttemptGaps(step, f3, true);
  assert.deepEqual(gaps.map(g => g.id), ["eon"]);
  assert.match(gaps[0].reason, /compreensão/i);
  assert.doesNotMatch(gaps[0].reason, /nova tentativa/i);
  const incomplete = { ...f3, retry: { ...f3.retry!, note: "" } };
  const both = amandaAttemptGaps(step, incomplete, true);
  assert.deepEqual(both.map(g => g.id), ["eon", "eon:apoio"]);
  assert.match(both[1].reason, /fato observado na nova tentativa/i);
  assert.match(both[1].title, /nova tentativa com apoio/);
  const complete = { ...base, outcome: "Observado após convite", note: "Apontou.", retry: f3.retry };
  assert.deepEqual(amandaAttemptGaps(step, complete, true), []);
  const notObserved = { ...complete, retry: { outcome: "Não observado com apoio", support: "Demonstração", note: "Não ordenou." } };
  assert.deepEqual(amandaFindings(step, notObserved).map(f => f.id), ["eon"]);
  assert.deepEqual(amandaAttemptGaps(step, notObserved, true).map(g => g.id), ["eon:apoio"]);
});

test("F3: reapresentação órfã ou incompleta nunca é liberada", () => {
  const orphan = { ...base, retry: f3.retry };
  assert.equal(amandaRetryEligible(orphan), false);
  assert.deepEqual(amandaFindings(step, orphan), []);
  assert.ok(amandaRetryIssues(orphan).some(issue => /tentativa inicial/i.test(issue)));
  const skipped = { ...base, outcome: "Não aplicado · etapa pulada", retry: f3.retry };
  assert.equal(amandaRetryEligible(skipped), false, "etapa pulada não tem reapresentação");
  assert.deepEqual(amandaFindings(step, skipped), []);
  const refused = { ...base, outcome: "Preferiu parar ou não realizar", note: "Afastou o tablet.", retry: f3.retry };
  assert.equal(amandaRetryEligible(refused), false, "reapresentação após recusa não entra na prévia");
  assert.deepEqual(amandaFindings(step, refused), []);
  assert.ok(amandaRetryIssues(refused).some(issue => /recusa/i.test(issue)));
  const refusedGaps = amandaAttemptGaps(step, refused, true);
  assert.deepEqual(refusedGaps.map(g => g.id), ["eon", "eon:apoio"]);
  assert.match(refusedGaps[1].reason, /recusa/i);
  const refusedFacts = amandaReviewFacts(refused).find(f => f.label === "Nova tentativa, com apoio");
  assert.match(refusedFacts?.text ?? "", /Ordenou as cenas após a demonstração/, "o registro segue visível na revisão");
  for (const retry of [
    { ...f3.retry!, outcome: "" }, { ...f3.retry!, support: "" }, { ...f3.retry!, support: "Sem apoio adicional" }, { ...f3.retry!, note: "  " },
  ]) {
    assert.equal(amandaRetryEligible({ ...f3, retry }), false, JSON.stringify(retry));
    assert.deepEqual(amandaFindings(step, { ...f3, retry }), []);
  }
});

// ---------- Falha 4: desfecho da aplicação x observação parcial ----------

test("F4: interrupção, recusa e barreira mostram desfecho e observação parcial como informações distintas", () => {
  for (const outcome of ["Interrompido antes de concluir", "Preferiu parar ou não realizar", "Barreira de acesso à resposta"]) {
    const entry = { ...base, outcome, note: "Colocou a primeira peça antes de parar." };
    const facts = amandaReviewFacts(entry);
    const text = facts.map(f => `${f.label}: ${f.text}`).join("\n");
    assert.doesNotMatch(text, /Nada observável/i, outcome);
    const byLabel = Object.fromEntries(facts.map(f => [f.label, f.text]));
    assert.equal(byLabel["Desfecho da aplicação"], outcome);
    assert.match(byLabel["Observação parcial"], /não altera o desfecho/);
    assert.equal(byLabel["Texto livre da aplicadora"], "Colocou a primeira peça antes de parar.");
    assert.equal(facts.filter(f => f.text.includes("Colocou a primeira peça")).length, 1, "a nota aparece uma única vez");
    assert.doesNotMatch(text, /Observado|Não demonstrou|Sem oportunidade de observar/, "não reclassifica o desfecho");
    assert.equal(amandaFindingEligible(entry), false, "nunca vira achado");
    assert.deepEqual(amandaFindings(step, entry), []);
    const [gap] = amandaAttemptGaps(step, entry, true);
    assert.match(gap.reason, new RegExp(outcome));
    assert.match(gap.reason, /observação parcial/i);
  }
  const silent = Object.fromEntries(amandaReviewFacts({ ...base, outcome: "Interrompido antes de concluir" }).map(f => [f.label, f.text]));
  assert.equal(silent["Observação parcial"], undefined);
  assert.equal(silent["Desfecho da aplicação"], "Interrompido antes de concluir");
});

// ---------- Falha 1: prévia em memória, desatualização e escolha explícita ----------

const findingA = { id: "warmup", title: "Combinar como responder", text: "A original." };
const findingB = { id: "eon:apoio", title: "História em três cenas · nova tentativa com apoio", text: "B original." };

test("F1: seleção e edição sobrevivem a novas renderizações com os mesmos achados", () => {
  let draft = amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true);
  let view = amandaPreviewView([findingA, findingB], draft);
  assert.equal(view.status, "composed");
  assert.equal(view.text, "A original.");
  draft = amandaPreviewEditText(draft, [findingA, findingB], "A editada pela médica.");
  view = amandaPreviewView([findingA, findingB], draft);
  assert.equal(view.status, "edited");
  assert.equal(view.text, "A editada pela médica.");
  assert.equal(view.editable, true);
});

test("F1: alterar a seleção não apaga a edição; restaurar a seleção restaura a edição", () => {
  let draft = amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true);
  draft = amandaPreviewEditText(draft, [findingA, findingB], "Editada.");
  draft = amandaPreviewToggle(draft, findingB.id, true);
  let view = amandaPreviewView([findingA, findingB], draft);
  assert.equal(view.status, "stale");
  assert.equal(view.previous?.text, "Editada.");
  assert.notEqual(view.text, "Editada.", "texto antigo nunca aparece como atual");
  assert.equal(view.editable, false);
  draft = amandaPreviewToggle(draft, findingB.id, false);
  view = amandaPreviewView([findingA, findingB], draft);
  assert.equal(view.status, "edited");
  assert.equal(view.text, "Editada.");
});

test("F1: mudança de conteúdo da fonte marca a prévia como desatualizada e oferece revisar ou remontar", () => {
  let draft = amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true);
  draft = amandaPreviewEditText(draft, [findingA], "Editada.");
  const changed = { ...findingA, text: "A com nota corrigida." };
  const stale = amandaPreviewView([changed], draft);
  assert.equal(stale.status, "stale");
  assert.equal(stale.text, "A com nota corrigida.");
  assert.equal(stale.editable, false);
  assert.deepEqual(stale.lost, []);
  const revised = amandaPreviewReviseEdit(draft, [changed]);
  const view = amandaPreviewView([changed], revised);
  assert.equal(view.status, "edited");
  assert.equal(view.text, "Editada.");
  assert.equal(view.revisedAfterChange, true, "a edição revisada fica sinalizada para conferência");
  assert.equal(view.composed, "A com nota corrigida.");
  const rebuilt = amandaPreviewRebuild(draft);
  assert.equal(rebuilt.edit, null);
  assert.deepEqual(rebuilt.selected, draft.selected, "remontar não muda a seleção");
  assert.equal(amandaPreviewView([changed], rebuilt).text, "A com nota corrigida.");
});

test("F1: remoção de elegibilidade de um achado selecionado é explicitada, nunca silenciada", () => {
  let draft = amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true);
  draft = amandaPreviewToggle(draft, findingB.id, true);
  draft = amandaPreviewEditText(draft, [findingA, findingB], "Editada com B.");
  const view = amandaPreviewView([findingA], draft);
  assert.equal(view.status, "stale");
  assert.deepEqual(view.lost, [findingB.title]);
  assert.equal(view.previous?.text, "Editada com B.");
  assert.equal(view.text, "A original.");
  const none = amandaPreviewView([], draft);
  assert.equal(none.status, "stale");
  assert.equal(none.text, "");
  assert.deepEqual(none.lost, [findingA.title, findingB.title]);
  const revised = amandaPreviewView([findingA], amandaPreviewReviseEdit(draft, [findingA]));
  assert.equal(revised.status, "edited");
  assert.equal(revised.revisedAfterChange, true);
  assert.deepEqual(revised.lostAtRevision, [findingB.title], "retomar a edição mantém nomeado o achado que deixou de ser elegível");
  const composedOnly = amandaPreviewView([findingA], amandaPreviewToggle(amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true), findingB.id, true));
  assert.equal(composedOnly.status, "composed", "sem edição não há perda");
});

test("F1: editar uma prévia já revisada mantém o sinal de conferência até remontar", () => {
  let draft = amandaPreviewToggle(emptyAmandaPreviewDraft, findingA.id, true);
  draft = amandaPreviewEditText(draft, [findingA], "Editada.");
  const changed = { ...findingA, text: "A nova." };
  draft = amandaPreviewReviseEdit(draft, [changed]);
  draft = amandaPreviewEditText(draft, [changed], "Editada e conferida.");
  const view = amandaPreviewView([changed], draft);
  assert.equal(view.text, "Editada e conferida.");
  assert.equal(view.revisedAfterChange, true);
});

// ---------- Preservação: 17 faixas, 241 configurações, limites e teto ----------

const boundaries: Array<[number, number]> = [[23, 24], [35, 36], [47, 48], [59, 60], [71, 72], [107, 108], [143, 144], [179, 180], [215, 216], [239, 240]];

test("matriz: 17 faixas, 241 configurações, teto por faixa e observação mediada abaixo de 24 meses", () => {
  const ceilings = new Map<string, number>();
  let count = 0;
  for (let m = 0; m <= 239; m++) {
    for (const n of (m === 0 ? ["early", "later"] : [""]) as Array<"" | "early" | "later">) {
      const plan = amandaPlan(String(m), n);
      assert.ok(plan, `sem roteiro aos ${m}`);
      count++;
      const previous = ceilings.get(plan.band);
      assert.ok(previous === undefined || previous === plan.minutes, `teto estável em ${plan.band}`);
      ceilings.set(plan.band, plan.minutes);
      assert.equal(plan.steps.reduce((sum, s) => sum + s.minutes, 0), plan.minutes);
      assert.ok(plan.minutes <= 45);
      if (m < 24) assert.ok(plan.steps.every(s => s.mode === "mediated"), `mediada aos ${m}`);
    }
  }
  assert.equal(count, 241);
  assert.equal(ceilings.size, 17);
  for (const [band, minutes] of ceilings) {
    const months = [...Array(240).keys()].find(m => amandaPlan(String(m), m === 0 ? "early" : "")?.band === band) ?? 1;
    assert.equal(minutes, months < 12 ? 14 : months < 24 ? 22 : 45, band);
  }
});

test("matriz: cada limite pedido troca de faixa (ou rejeita 240) sem perder o registro mediado", () => {
  for (const [last, first] of boundaries) {
    const before = amandaPlan(String(last));
    assert.ok(before, `${last}`);
    const after = amandaPlan(String(first));
    if (first === 240) {
      assert.equal(after, null);
      assert.equal(prepareAmandaPlan("240").plan, null);
      continue;
    }
    assert.ok(after, `${first}`);
    assert.notEqual(before.band, after.band, `${last}/${first}`);
    assert.equal(before.steps.every(s => s.mode === "mediated"), last < 24, `${last}`);
    assert.equal(after.steps.every(s => s.mode === "mediated"), false, `${first}`);
  }
});

test("matriz: a revisão por tentativa funciona em todas as 17 faixas", () => {
  const seen = new Set<string>();
  for (let m = 0; m <= 239; m++) {
    for (const n of (m === 0 ? ["early", "later"] : [""]) as Array<"" | "early" | "later">) {
      const plan = amandaPlan(String(m), n)!;
      if (seen.has(plan.band)) continue;
      seen.add(plan.band);
      const [first] = plan.steps;
      assert.deepEqual(amandaFindings(first, f3).map(f => f.id), [`${first.id}:apoio`], plan.band);
      assert.deepEqual(amandaAttemptGaps(first, f3, true).map(g => g.id), [first.id], plan.band);
    }
  }
  assert.equal(seen.size, 17);
});
