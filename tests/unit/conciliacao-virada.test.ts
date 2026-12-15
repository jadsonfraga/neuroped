/**
 * Frente 4 (2026-12-11) — conciliação de agenda futura, proveniência do
 * histórico e recuperação do original privado do Bridge BoaConsulta.
 * 100% sintético. Rodar: node --import tsx tests/unit/conciliacao-virada.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import {
  planAgendaImport,
  reconcileFutureAgenda,
  rollbackAgendaImportPlan,
  type SourceAppointment,
  type TargetAppointment,
} from "../../shared/agenda-reconciliation";
import { summarizeHistoryProvenance } from "../../shared/history-provenance";
import {
  onRequestGet as importGet,
  onRequestPost as importPost,
} from "../../functions/api/integrations/boaconsulta/import";

const CUTOFF = "2026-12-15T00:00";
const base: SourceAppointment = {
  sourceSystem: "boaconsulta",
  sourceId: "AG-1",
  sourcePatientId: "BC-PAC-1",
  provenPatientId: "pac-1",
  professional: "Dr. Exemplo",
  location: "NeuroPed SDG",
  startsAtLocal: "2026-12-16T09:00",
  durationMinutes: 60,
  modality: "presencial",
  status: "confirmado",
};
const targetOf = (s: SourceAppointment, over: Partial<TargetAppointment> = {}): TargetAppointment => ({
  id: `np-${s.sourceId}`,
  sourceSystem: s.sourceSystem,
  sourceId: s.sourceId,
  patientId: s.provenPatientId,
  professional: s.professional,
  location: s.location,
  startsAtLocal: s.startsAtLocal,
  durationMinutes: s.durationMinutes,
  modality: s.modality,
  status: "confirmed",
  ...over,
});

// ── Conciliação: simulação sem escrita, classificações completas ──────────
{
  const source: SourceAppointment[] = [
    base, // igual
    { ...base, sourceId: "AG-2", startsAtLocal: "2026-12-16T10:00" }, // ausente no destino
    { ...base, sourceId: "AG-3", startsAtLocal: "2026-12-16T11:00" }, // divergente (duração/local)
    { ...base, sourceId: "AG-4", startsAtLocal: "2026-12-16T12:00", status: "cancelado" }, // cancelado
    { ...base, sourceId: "AG-5", startsAtLocal: "2026-12-16T13:00" }, // duplicado na origem
    { ...base, sourceId: "AG-5", startsAtLocal: "2026-12-16T13:00" },
    // sem vínculo comprovado: nome/telefone nunca juntam
    { ...base, sourceId: "AG-6", startsAtLocal: "2026-12-16T14:00", provenPatientId: undefined },
    { ...base, sourceId: "AG-7", startsAtLocal: "2026-12-10T09:00" }, // fora do recorte (passado)
  ];
  const target: TargetAppointment[] = [
    targetOf(base),
    targetOf(source[2], { durationMinutes: 30, location: "Outra sala" }),
    targetOf(source[3], { status: "cancelled" }),
    // destino futuro sem origem correspondente
    targetOf({ ...base, sourceId: "AG-99", startsAtLocal: "2026-12-17T09:00" }),
  ];
  const frozen = JSON.stringify({ source, target });
  const report = reconcileFutureAgenda(source, target, { cutoffLocal: CUTOFF });
  assert.equal(report.mode, "simulation");
  assert.equal(report.writes, 0);
  assert.equal(JSON.stringify({ source, target }), frozen, "simulação não pode modificar as entradas");
  assert.deepEqual(report.counts, {
    iguais: 1,
    ausentesNoDestino: 1,
    ausentesNaOrigem: 1,
    duplicados: 2,
    cancelados: 1,
    divergentes: 1,
    semCorrespondencia: 1,
    foraDoRecorte: 1,
  });
  const divergente = report.items.find((i) => i.sourceId === "AG-3");
  assert.deepEqual(divergente?.divergences.map((d) => d.field).sort(), ["durationMinutes", "location"]);
  const semVinculo = report.items.find((i) => i.sourceId === "AG-6");
  assert.equal(semVinculo?.classification, "sem_correspondencia");
  assert.match(semVinculo?.reasons.join(" ") ?? "", /vínculo.*não comprovado/i);
  // Reexecutar: resultado idêntico, nada muda.
  assert.deepEqual(reconcileFutureAgenda(source, target, { cutoffLocal: CUTOFF }), report);
  console.log("✓ conciliação classifica igual/ausente/duplicado/cancelado/divergente/sem correspondência sem escrever");
}

// Cancelado na origem mas ativo no destino = divergência, nunca silêncio.
{
  const source = [{ ...base, status: "cancelado" }];
  const report = reconcileFutureAgenda(source, [targetOf(base)], { cutoffLocal: CUTOFF });
  assert.equal(report.counts.divergentes, 1);
  assert.equal(report.items[0].divergences[0].field, "status");
  console.log("✓ cancelamento só na origem aparece como divergência de situação");
}

// ── Plano de importação: idempotência, trava de produção, retorno ─────────
{
  const source = [base, { ...base, sourceId: "AG-2", startsAtLocal: "2026-12-16T10:00" }];
  const plan = planAgendaImport(source, [targetOf(base)], { cutoffLocal: CUTOFF, environment: "homologacao" });
  assert.equal(plan.blocked, undefined);
  assert.equal(plan.creates.length, 1);
  assert.equal(plan.creates[0].idempotencyKey, "boaconsulta:AG-2");
  // Aplicar o plano (simulado) e replanejar: zero criações novas.
  const applied = [targetOf(base), targetOf(source[1])];
  const replan = planAgendaImport(source, applied, { cutoffLocal: CUTOFF, environment: "homologacao" });
  assert.equal(replan.creates.length, 0, "reexecutar o importador não pode duplicar");

  const prod = planAgendaImport(source, [], { cutoffLocal: CUTOFF, environment: "producao" });
  assert.equal(prod.creates.length, 0);
  assert.match(prod.blocked ?? "", /aprovação.*lote|corte|reversão/i);
  const prodApproved = planAgendaImport(source, [], {
    cutoffLocal: CUTOFF,
    environment: "producao",
    approval: { batchId: "lote-sintetico", cutoffLocal: CUTOFF, rollbackPlanId: "retorno-sintetico" },
  });
  assert.equal(prodApproved.creates.length, 2);

  const rollback = rollbackAgendaImportPlan(["np-AG-2"], { environment: "homologacao" });
  assert.deepEqual(rollback.deleteIds, ["np-AG-2"]);
  const rollbackProd = rollbackAgendaImportPlan(["np-AG-2"], { environment: "producao" });
  assert.deepEqual(rollbackProd.deleteIds, []);
  assert.match(rollbackProd.blocked ?? "", /decisão|procedimento/i);
  console.log("✓ importador idempotente; produção exige aprovação de lote/corte/reversão; retorno só em homologação");
}

// Uma chave de origem é o par sistema + ID, mesmo quando outro sistema
// utiliza o mesmo valor de ID. O limite temporal não apaga identidade.
{
  const other = { ...base, sourceSystem: "outra-origem", startsAtLocal: "2026-12-16T11:00" };
  const mixed = planAgendaImport([base, other], [targetOf(other)], { cutoffLocal: CUTOFF, environment: "homologacao" });
  assert.deepEqual(mixed.creates.map((entry) => entry.idempotencyKey), ["boaconsulta:AG-1"], "não recriar item existente de outra origem");
  const shifted = targetOf(base, { startsAtLocal: "2026-12-14T09:00" });
  const report = reconcileFutureAgenda([base], [shifted], { cutoffLocal: CUTOFF });
  assert.equal(report.items[0]?.classification, "divergente", "registro com mesma chave antes do corte deve ser conferido");
  assert.equal(report.items[0]?.divergences[0]?.field, "startsAtLocal");
  assert.deepEqual(planAgendaImport([base], [shifted], { cutoffLocal: CUTOFF, environment: "homologacao" }).creates, []);
}

// Pedido não comprova agendamento. Status não reconhecido não cria horário,
// mesmo que o vínculo do paciente esteja comprovado e o lote aprovado.
{
  for (const status of ["requested", "solicitado", "solicitada", "status_novo"]) {
    const source = [{ ...base, status }];
    const matched = reconcileFutureAgenda(source, [targetOf(base)], { cutoffLocal: CUTOFF });
    const unmatched = reconcileFutureAgenda(source, [], { cutoffLocal: CUTOFF });
    assert.equal(matched.items[0]?.classification, "divergente", status);
    assert.equal(matched.items[0]?.divergences[0]?.field, "status", status);
    assert.equal(unmatched.items[0]?.classification, "sem_correspondencia", status);
    assert.equal(reconcileFutureAgenda(source, [targetOf(base, { status })], { cutoffLocal: CUTOFF }).items[0]?.classification, "sem_correspondencia", status);
    assert.deepEqual(planAgendaImport(source, [], {
      cutoffLocal: CUTOFF, environment: "producao",
      approval: { batchId: "sintetico", cutoffLocal: CUTOFF, rollbackPlanId: "retorno-sintetico" },
    }).creates, [], status);
  }
}

{
  const source = [{ ...base, startsAtLocal: "2026-12-14T09:00" }];
  const report = reconcileFutureAgenda(source, [targetOf(base)], { cutoffLocal: CUTOFF });
  assert.equal(report.writes, 0);
  assert.equal(report.counts.foraDoRecorte, 0, "a data do destino mantém o par no recorte");
  assert.equal(report.counts.ausentesNaOrigem, 0);
  assert.equal(report.items[0]?.classification, "divergente");
  assert.deepEqual(report.items[0]?.divergences, [{ field: "startsAtLocal", source: source[0].startsAtLocal, target: base.startsAtLocal }]);
  assert.deepEqual(planAgendaImport(source, [targetOf(base)], { cutoffLocal: CUTOFF, environment: "homologacao" }).creates, []);
}

// ── Proveniência do histórico: separar, não juntar por nome/telefone ──────
{
  const records = [
    { kind: "cadastro" as const, sourceSystem: "boaconsulta", sourceRecordId: "CAD-1", sourcePatientId: "BC-1" },
    { kind: "responsavel" as const, sourceSystem: "boaconsulta", sourceRecordId: "RES-1", sourcePatientId: "BC-1" },
    { kind: "atendimento" as const, sourceSystem: "boaconsulta", sourceRecordId: "ATE-1", sourcePatientId: "BC-1", occurredAt: "2025-01-10" },
    { kind: "agendamento" as const, sourceSystem: "boaconsulta", sourceRecordId: "AG-1", sourcePatientId: "BC-1", occurredAt: "2026-12-16" },
    { kind: "prescricao_historica" as const, sourceSystem: "boaconsulta", sourceRecordId: "RX-1", sourcePatientId: "BC-1", occurredAt: "2025-01-10" },
    { kind: "anexo" as const, sourceSystem: "boaconsulta", sourceRecordId: "ANX-1", sourcePatientId: "BC-1", attachmentAvailable: false },
    { kind: "anexo" as const, sourceSystem: "boaconsulta", sourceRecordId: "ANX-2", sourcePatientId: "BC-1", attachmentAvailable: true },
    // sem ID de paciente da origem: nome igual não junta
    { kind: "atendimento" as const, sourceSystem: "boaconsulta", sourceRecordId: "ATE-2" },
    // ID de origem repetido com tipo conflitante: ambiguidade vai para revisão
    { kind: "atendimento" as const, sourceSystem: "boaconsulta", sourceRecordId: "ATE-1", sourcePatientId: "BC-1", occurredAt: "2025-02-01" },
  ];
  const summary = summarizeHistoryProvenance(records, { sourcePatientId: "BC-1", registrationOccurrences: 1 });
  assert.equal(summary.status, "ok");
  assert.deepEqual(summary.counts, {
    cadastro: 1, responsavel: 1, atendimento: 0, agendamento: 1,
    prescricao_historica: 1, anexo: 2,
  });
  assert.equal(summary.anexosIndisponiveis, 1, "anexo ausente é contabilizado, nunca omitido");
  assert.equal(summary.revisao.length, 3, "sem vínculo + par ambíguo vão para revisão");
  const rx = summary.items.find((i) => i.kind === "prescricao_historica");
  assert.equal(rx?.historicalOnly, true);
  assert.equal(rx?.currentMedication, false, "prescrição antiga não é medicação em uso");
  assert.equal(rx?.sourceRecordId, "RX-1");
  const anexo = summary.items.find((i) => i.sourceRecordId === "ANX-1");
  assert.equal(anexo?.availability, "indisponivel");

  const ambiguous = summarizeHistoryProvenance(records, { sourcePatientId: "BC-1", registrationOccurrences: 2 });
  assert.equal(ambiguous.status, "revisao");
  assert.equal(ambiguous.items.length, 0, "cadastro ambíguo não libera histórico");
  console.log("✓ histórico separa cadastro/responsável/atendimento/agendamento/prescrição/anexo com proveniência");
}

// ── Original privado do Bridge: recuperar, origem visível, acesso negado ──
{
  const raw = new DatabaseSync(":memory:");
  raw.exec("PRAGMA foreign_keys = OFF;");
  raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
  for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
    try { raw.exec(readFileSync(`db/migrations/${nome}`, "utf8")); }
    catch (erro) { assert.match(String(erro), /duplicate column name/i); }
  }
  raw.exec("PRAGMA foreign_keys = ON;");
  const makeDb = (database: DatabaseSync): D1Database => {
    const prepare = (sql: string) => {
      const make = (args: unknown[]) => ({
        async first<T>() { return (database.prepare(sql).get(...(args as never[])) as T | undefined) ?? null; },
        async run() { const i = database.prepare(sql).run(...(args as never[])); return { meta: { changes: Number(i.changes) } }; },
        async all<T>() { return { results: database.prepare(sql).all(...(args as never[])) as T[] }; },
      });
      return { bind: (...args: unknown[]) => make(args), ...make([]) };
    };
    return {
      prepare,
      async batch(statements: Array<{ run(): Promise<unknown> }>) {
        database.exec("BEGIN");
        try { const r = []; for (const s of statements) r.push(await s.run()); database.exec("COMMIT"); return r; }
        catch (e) { database.exec("ROLLBACK"); throw e; }
      },
    } as unknown as D1Database;
  };
  const db = makeDb(raw);
  const IMPORT_KEY = "AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA"; // só teste
  const user = (id: string) => ({ id, email: `${id}@example.test`, name: id, role: "professional", mustChangePassword: false });
  raw.prepare("INSERT INTO users (id, name, email, role) VALUES ('dono','Dono','dono@example.test','professional')").run();
  raw.prepare("INSERT INTO users (id, name, email, role) VALUES ('outro','Outro','outro@example.test','professional')").run();

  const original = "Paciente;Data do atendimento\nSintetico Um;16/12/2026 09:00\n";
  const form = new FormData();
  form.set("mode", "store");
  form.set("file", new File([original], "agenda-sintetica.csv", { type: "text/csv" }));
  const postCtx = {
    request: new Request("https://neuroped.test/api/integrations/boaconsulta/import", { method: "POST", body: form }),
    env: { DB: db, NEUROPED_IMPORT_ENCRYPTION_KEY: IMPORT_KEY },
    params: {}, data: { authUser: user("dono") },
  };
  const stored = await importPost(postCtx as never);
  assert.equal(stored.status, 201);
  const batchId = ((await stored.json()) as { batch: { id: string } }).batch.id;

  const download = (uid: string) => importGet({
    request: new Request(`https://neuroped.test/api/integrations/boaconsulta/import?batch=${batchId}&download=original`),
    env: { DB: db, NEUROPED_IMPORT_ENCRYPTION_KEY: IMPORT_KEY },
    params: {}, data: { authUser: user(uid) },
  } as never);

  const ok = await download("dono");
  assert.equal(ok.status, 200, "dono recupera o original sintético");
  assert.equal(await ok.text(), original, "bytes recuperados são idênticos ao original");
  assert.equal(ok.headers.get("x-neuroped-source-system"), "boaconsulta");
  assert.match(ok.headers.get("content-disposition") ?? "", /agenda-sintetica\.csv/);
  assert.match(ok.headers.get("cache-control") ?? "", /no-store/);

  const denied = await download("outro");
  assert.equal(denied.status, 404, "outro usuário não enumera nem baixa o original alheio");
  assert.doesNotMatch(await denied.text(), /Sintetico/);
  console.log("✓ original do Bridge é recuperável pelo dono, com origem visível; acesso indevido recusado");
}
console.log("conciliacao-virada: OK");

// Uma cópia anterior ao corte não torna única uma identidade ainda futura.
{
  const before = { ...base, startsAtLocal: "2026-12-10T09:00" };
  const rows = [before, base];
  const report = reconcileFutureAgenda(rows, [], { cutoffLocal: CUTOFF });
  assert.equal(report.items[0]?.classification, "duplicado");
  assert.equal(report.writes, 0);
  assert.deepEqual(planAgendaImport(rows, [], { cutoffLocal: CUTOFF, environment: "homologacao" }).creates, []);
}
