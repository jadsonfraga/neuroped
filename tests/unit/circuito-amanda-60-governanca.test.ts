/**
 * Circuito Amanda 60 — governança da aplicação e treino, com dados sintéticos.
 * Rodar: node --import tsx --test tests/unit/circuito-amanda-60-governanca.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CIRCUITO_PROTOCOL_VERSION, GOVERNANCE_OUTCOMES, JUSTIFICATION_MIN_CHARS, appendAudit, applicationQuality,
  canonicalJson, carryJustification, decideEntry, deidentificationIssue, pendingAdaptations, protocolStamp,
  replayOutcomes, researchExport, type AuditTrail, type GovernanceRecord, type GovernanceStation,
} from "../../client/src/features/amanda/circuito60Governanca";
import { OUTCOME_DEFINITIONS, TRAINING_CASES, TRAINING_STATUS, checkTraining, trainingCoverage } from "../../client/src/features/amanda/circuito60Treino";
import { examBandForCompletedMonths } from "../../client/src/data/assistantAgeRouting";

const bandOf = (months: number) => examBandForCompletedMonths(String(months));
const station = (id: string, domain: GovernanceStation["domain"], extra: Partial<GovernanceStation> = {}): GovernanceStation => ({
  id, domain, title: `Estação sintética ${id}`, source: "Sintético", minutes: 6, maxMinutes: 9, status: "ativa",
  prompt: "convite sintético", observe: "observação sintética", limit: "parada sintética", setup: "preparo sintético", ...extra,
});
const STATIONS: GovernanceStation[] = [
  station("warmup", null, { minutes: 5, maxMinutes: 8 }),
  station("a", "linguagem"), station("b", "social"), station("c", "cognicao"),
  station("d", "motor-grosso"), station("e", "motor-fino"),
  station("gap", "motor-fino", { status: "aguardando-decisao", minutes: 0, maxMinutes: 0, prompt: "", observe: "" }),
];

test("versão do protocolo: impressão estável, muda quando o conteúdo da estação muda", async () => {
  const one = await protocolStamp(STATIONS);
  const two = await protocolStamp(STATIONS.map((s) => ({ ...s })));
  assert.equal(one.version, CIRCUITO_PROTOCOL_VERSION);
  assert.equal(one.routeSha256, two.routeSha256, "mesma rota, mesma versão");
  assert.equal(one.stations.length, STATIONS.length);
  for (const v of one.stations) assert.match(v.sha256, /^[0-9a-f]{64}$/);
  const changed = await protocolStamp(STATIONS.map((s) => s.id === "a" ? { ...s, prompt: "convite revisado" } : s));
  assert.notEqual(changed.stations.find((v) => v.stationId === "a")!.sha256, one.stations.find((v) => v.stationId === "a")!.sha256);
  assert.equal(changed.stations.find((v) => v.stationId === "b")!.sha256, one.stations.find((v) => v.stationId === "b")!.sha256, "só a estação alterada muda");
  assert.notEqual(changed.routeSha256, one.routeSha256);
  assert.equal(canonicalJson({ b: 1, a: [2, { d: 3, c: undefined }] }), '{"a":[2,{"d":3}],"b":1}');
});

test("início fora da faixa exige justificativa escrita e sem identificador", () => {
  assert.deepEqual(decideEntry({ months: 30 }, bandOf), { ok: true, outOfBand: false, bandMonths: 30, justification: "" });
  const missing = decideEntry({ months: 30, requestedMonths: 18 }, bandOf);
  assert.equal(missing.ok, false);
  assert.equal(missing.outOfBand, true);
  assert.match(missing.issue ?? "", /justificativa/);
  const short = decideEntry({ months: 30, requestedMonths: 18, justification: "curta" }, bandOf);
  assert.equal(short.ok, false);
  const reason = "Comunicação atual compatível com a faixa anterior, segundo o médico.";
  assert.ok(reason.length >= JUSTIFICATION_MIN_CHARS);
  assert.deepEqual(decideEntry({ months: 30, requestedMonths: 18, justification: reason }, bandOf),
    { ok: true, outOfBand: true, bandMonths: 18, justification: reason });
  assert.equal(decideEntry({ months: 30, requestedMonths: 18, justification: "Pedido da mãe, telefone 87 99999 0000." }, bandOf).ok, false);
  assert.equal(decideEntry({ months: 240 }, bandOf).ok, false);
  // Mesma faixa por outro mês não é "fora da faixa".
  assert.equal(decideEntry({ months: 24, requestedMonths: 35 }, bandOf).outOfBand, false);
});

test("trocar idade ou faixa descarta a justificativa anterior", () => {
  const before = { months: 30, requestedMonths: 18, justification: "Justificativa sintética longa o bastante." };
  assert.equal(carryJustification(before, { ...before }).justification, before.justification);
  assert.equal(carryJustification(before, { ...before, months: 31 }).justification, "");
  assert.equal(carryJustification(before, { ...before, requestedMonths: 12 }).justification, "");
});

test("trilha de auditoria: sequência, versão, adaptação sempre confirmada ou recusada, replay", () => {
  let trail: AuditTrail = [];
  trail = appendAudit(trail, { atActiveMs: 0, actor: "sistema", action: "rota-montada" });
  trail = appendAudit(trail, { atActiveMs: 60_000, actor: "assistente", action: "desfecho-registrado", stationId: "a", outcome: "recusou" });
  trail = appendAudit(trail, { atActiveMs: 60_000, actor: "sistema", action: "adaptacao-sugerida", stationId: "a", rule: "trocar-dominio-na-recusa" });
  assert.equal(pendingAdaptations(trail).length, 1, "adaptação não fica silenciosa");
  const suggestion = trail[2].seq;
  trail = appendAudit(trail, { atActiveMs: 61_000, actor: "assistente", action: "adaptacao-confirmada", refersTo: suggestion });
  assert.equal(pendingAdaptations(trail).length, 0);
  trail = appendAudit(trail, { atActiveMs: 120_000, actor: "medico", action: "desfecho-corrigido", stationId: "a", outcome: "nao-demonstrou-nesta-oportunidade" });
  assert.deepEqual(trail.map((e) => e.seq), [1, 2, 3, 4, 5]);
  assert.ok(trail.every((e) => e.protocolVersion === CIRCUITO_PROTOCOL_VERSION));
  assert.deepEqual(replayOutcomes(trail), { a: "nao-demonstrou-nesta-oportunidade" });
  assert.throws(() => appendAudit(trail, { atActiveMs: 1, actor: "assistente", action: "pausa" }), /fora de ordem/);
});

test("controle de qualidade: pulada, incompleto, tempos, apoio não declarado, domínio vazio", () => {
  const records: Record<string, GovernanceRecord> = {
    warmup: { outcome: "demonstrou-espontaneamente", note: "" },
    a: { outcome: "demonstrou-espontaneamente", note: "Fez depois que eu repeti a pergunta." },
    b: { outcome: "sem-oportunidade", note: "" },
    c: { outcome: "demonstrou-com-apoio-verbal", note: "" },
    d: { outcome: "nao-alcancado", note: "" },
  };
  const issues = applicationQuality({
    stations: STATIONS, records,
    stationActiveMs: { warmup: 200_000, a: 5_000, b: 60_000, c: 30 * 60_000 },
  });
  const kinds = (id: string) => issues.filter((i) => i.stationId === id).map((i) => i.kind).sort();
  assert.deepEqual(kinds("a"), ["apoio-nao-declarado", "tempo-curto"]);
  assert.deepEqual(kinds("b"), ["registro-incompleto"]);
  assert.deepEqual(kinds("c"), ["tempo-longo"]);
  assert.deepEqual(kinds("d"), ["estacao-pulada"]);
  assert.deepEqual(kinds("e"), ["estacao-pulada"]);
  assert.deepEqual(kinds("gap"), [], "lacuna aguardando decisão não é cobrada como pulada");
  assert.deepEqual(issues.filter((i) => i.kind === "dominio-sem-registro").map((i) => i.domain).sort(), ["motor-fino", "motor-grosso"]);
  for (const issue of issues) {
    assert.ok(!/criança (tem|apresenta)|atraso|déficit|normal|escore|percentil/i.test(issue.message), `qualidade fala da aplicação, não da criança: ${issue.message}`);
  }
  // Sem medição de tempo, o controle não inventa tempo.
  assert.ok(!applicationQuality({ stations: STATIONS, records }).some((i) => i.kind.startsWith("tempo")));
});

test("exportação para pesquisa: bloqueada sem base legal e sempre anonimizada", async () => {
  const stamp = await protocolStamp(STATIONS);
  const records: Record<string, GovernanceRecord> = { a: { outcome: "demonstrou-com-modelo-ou-gesto", note: "Nota com nome fictício Ana e 12/03/2022." } };
  let trail: AuditTrail = appendAudit([], { atActiveMs: 0, actor: "sistema", action: "adaptacao-sugerida", stationId: "a", rule: "apoio-uma-vez" });
  trail = appendAudit(trail, { atActiveMs: 10, actor: "assistente", action: "adaptacao-confirmada", refersTo: 1 });
  const input = { bandLabel: "2 anos", months: 30, outOfBand: false, stamp, stations: STATIONS, records, trail, legalBasisConfirmed: false };
  assert.throws(() => researchExport(input), /base legal/);
  const payload = researchExport({ ...input, legalBasisConfirmed: true });
  const text = JSON.stringify(payload);
  assert.ok(!text.includes("Ana") && !text.includes("2022") && !text.includes("Estação sintética"), "sem nota nem título livre");
  assert.equal(payload.ageYears, 2, "idade só em anos completos");
  assert.ok(!("months" in payload));
  assert.deepEqual(payload.adaptations, [{ rule: "apoio-uma-vez", confirmed: true }]);
  assert.equal(payload.stations.find((s) => s.stationSha === stamp.stations[1].sha256)?.outcome, "demonstrou-com-modelo-ou-gesto");
  assert.equal(deidentificationIssue(payload), null);
  assert.match(deidentificationIssue({ note: "x" }) ?? "", /campo proibido/);
  assert.match(deidentificationIssue({ a: ["ok", "cpf 123.456.789-00"] }) ?? "", /identificável/);
});

test("treino sintético: cobre os oito desfechos, gabarito único, concordância total para concluir", () => {
  assert.equal(TRAINING_STATUS, "proposta aguardando aprovação do Dr. Jadson");
  assert.deepEqual(trainingCoverage(), [], "todo desfecho tem ao menos uma situação");
  assert.deepEqual(Object.keys(OUTCOME_DEFINITIONS).sort(), [...GOVERNANCE_OUTCOMES].sort());
  assert.equal(new Set(TRAINING_CASES.map((c) => c.id)).size, TRAINING_CASES.length);
  const perfect = Object.fromEntries(TRAINING_CASES.map((c) => [c.id, c.expected]));
  assert.deepEqual(checkTraining(perfect), { total: TRAINING_CASES.length, agreed: TRAINING_CASES.length, passed: true, mismatches: [] });
  const oneOff = checkTraining({ ...perfect, t02: "demonstrou-espontaneamente" });
  assert.equal(oneOff.passed, false);
  assert.equal(oneOff.mismatches[0].definition, OUTCOME_DEFINITIONS["demonstrou-com-apoio-verbal"]);
  for (const item of TRAINING_CASES) {
    assert.ok(!/\d{2,}|anos|meses|nome|atraso|normal|esperado para a idade/i.test(item.situation), `situação ${item.id} sem idade, nome ou norma`);
  }
});

test("governança não persiste nem chama rede", () => {
  for (const file of ["circuito60Governanca.ts", "circuito60Treino.ts"]) {
    const source = readFileSync(new URL(`../../client/src/features/amanda/${file}`, import.meta.url), "utf8");
    for (const forbidden of ["localStorage", "sessionStorage", "fetch(", "XMLHttpRequest", "sendBeacon", "indexedDB", "Date.now", "new Date"]) {
      assert.ok(!source.includes(forbidden), `${file} contém ${forbidden}`);
    }
  }
});
