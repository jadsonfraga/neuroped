/**
 * _purge.ts — execução física da eliminação LGPD, tenant-scoped e idempotente.
 *
 * A 0017 criou o ledger com claim/lease e `evaluateDeletionEligibility` decide
 * SE pode apagar. Faltava o que efetivamente apaga. Este módulo é essa peça.
 *
 * Três decisões que valem ser lidas antes do código:
 *
 * 1. A elegibilidade é reavaliada com dado FRESCO imediatamente antes do
 *    purge. O job pode ter ficado na fila por horas; um legal hold aposto
 *    nesse meio-tempo tem que valer. Confiar no snapshot do enfileiramento
 *    seria apagar sob uma autorização vencida.
 *
 * 2. O purge NÃO apaga a trilha que prova que ele aconteceu. Ficam de fora:
 *    saas_audit_log/saas_audit_events (prova de conformidade),
 *    live_export_requests/live_deletion_requests e live_lgpd_worker_jobs (a
 *    própria requisição e seu ledger), e billing/membership/settings (registro
 *    organizacional, não dado clínico do titular). Apagar a prova da
 *    eliminação junto com o dado deixaria a clínica sem como demonstrar que
 *    cumpriu o pedido.
 *
 * 3. A ordem é filha → mãe e o batch é único. Com foreign_keys ligado, uma
 *    ordem errada aborta a transação inteira em vez de deixar órfão — o teste
 *    roda contra o SQL real das migrações justamente para que isso apareça.
 */
import type { LgpdWorkerClaim } from "./_worker-core";
import type { DeletionEligibility, LgpdScope } from "./_worker-executor";
import { evaluateDeletionEligibility } from "./_worker-executor";
import { CLINICAL_RECORD_MIN_RETENTION_DAYS } from "../../../../shared/lgpd-compliance";
import { EXPORT_UNCOVERED_CLINIC_TABLES, isMissingExportTable, validExportRowCount } from "../../tenant/_exportPayload";
import { FOLLOWUP_CLINICAL_TABLES } from "../../tenant/_followupExport";

/**
 * Tabelas clínicas do Clinical LIVE, em ordem de dependência (filhas antes das
 * mães). `patientColumn` é a coluna que amarra a linha ao titular: em
 * live_patients o vínculo é a própria PK.
 */
const PURGE_ORDER: ReadonlyArray<{ table: string; patientColumn: string }> = [
  { table: "live_assessment_responses", patientColumn: "patient_id" },
  { table: "live_assessments", patientColumn: "patient_id" },
  { table: "live_scale_responses", patientColumn: "patient_id" },
  { table: "live_scale_invitations", patientColumn: "patient_id" },
  { table: "live_intake_submissions", patientColumn: "patient_id" },
  { table: "live_intake_invitations", patientColumn: "patient_id" },
  { table: "live_document_versions", patientColumn: "patient_id" },
  { table: "live_documents", patientColumn: "patient_id" },
  { table: "live_clinical_events", patientColumn: "patient_id" },
  { table: "live_diary_entries", patientColumn: "patient_id" },
  { table: "live_patients", patientColumn: "id" },
];

/**
 * Tabelas clínicas de migrations aditivas que podem ainda não existir no banco
 * (migration pendente). Ausente = nenhum dado a apagar: sai do batch em vez de
 * derrubar a eliminação inteira. Presente = entra no DELETE como as demais.
 */
const OPTIONAL_PURGE_TABLES: ReadonlyArray<string> = ["live_diary_entries"];

/**
 * Tabelas de governança que apontam para o titular com ON DELETE RESTRICT e
 * que são preservadas: o ponteiro precisa ser solto antes do DELETE do
 * paciente, senão a própria requisição de eliminação impede a eliminação.
 */
const GOVERNANCE_PATIENT_REFERENCES: ReadonlyArray<string> = [
  "live_export_requests",
  "live_deletion_requests",
];

/**
 * Registros fora do plano de eliminação bloqueiam a conclusão.
 * appointments.patient_id é ambíguo (issue #783). Tabelas *_demo têm FK para
 * patients_demo e usam outro espaço de IDs. Combinados tem escopo de clínica
 * definido, mas ainda depende de política de retenção e expurgo aprovada.
 */
const UNREACHABLE_PATIENT_TABLES = [
  { table: "appointments", tenantScoped: false },
  // Não alcançar por cascata enquanto retenção e exportação da nova
  // superfície não estiverem aprovadas e comprovadas no executor.
  { table: "live_brincamente_releases", tenantScoped: true },
  { table: "live_brincamente_sessions", tenantScoped: true },
  { table: "live_followup_programs", tenantScoped: true },
  { table: "live_followup_checkins", tenantScoped: true },
  ...FOLLOWUP_CLINICAL_TABLES.map(table => ({ table, tenantScoped: true })),
];

/**
 * Piso legal de guarda do prontuário (Lei 13.787/2018, art. 6º: 20 anos do último registro).
 * Vale para a eliminação do titular (escopo 'patient'): qualquer registro clínico mais novo que o
 * corte bloqueia o purge. `ts` é a coluna de data do registro. Tabelas ausentes (migração
 * pendente) são ignoradas — não há registro para proteger nelas.
 */
const RETENTION_FLOOR_TABLES: ReadonlyArray<{ table: string; ts: string }> = [
  { table: "live_clinical_events", ts: "occurred_at" },
  { table: "live_assessments", ts: "applied_at" },
  { table: "live_documents", ts: "updated_at" },
  { table: "live_document_versions", ts: "issued_at" },
  { table: "live_scale_responses", ts: "submitted_at" },
  { table: "live_diary_entries", ts: "created_at" },
  { table: "live_patients", ts: "created_at" },
];

function retentionFloorTsColumn(table: string): string {
  return table === "live_patients" ? "id" : "patient_id";
}

export interface PatientRetentionRelease {
  /** Registro mais recente do titular entre as tabelas do piso legal; null se nenhum. */
  lastRecordAt: string | null;
  /** Primeiro instante em que o piso legal deixa de bloquear; null se não há registro. */
  releaseAt: string | null;
  floorDays: number;
}

/**
 * Leitura (sem efeito) do mesmo piso que o purge aplica, para a tela mostrar
 * QUANDO a eliminação do titular fica liberada. Usa as mesmas tabelas e o mesmo
 * prazo configurado; o purge continua reavaliando tudo com dado fresco.
 */
export async function readPatientRetentionRelease(
  db: D1Database,
  clinicId: string,
  patientId: string,
): Promise<PatientRetentionRelease> {
  let floorDays = CLINICAL_RECORD_MIN_RETENTION_DAYS;
  try {
    const rule = await db
      .prepare(`SELECT retention_days FROM clinic_retention_rules WHERE clinic_id = ? AND category = 'clinical_record' LIMIT 1`)
      .bind(clinicId)
      .first<{ retention_days: number }>();
    if (rule && Number.isInteger(rule.retention_days)) floorDays = Math.max(floorDays, rule.retention_days);
  } catch (error) {
    if (!isMissingExportTable(error, "clinic_retention_rules")) throw error;
  }
  let lastMs: number | null = null;
  for (const { table, ts } of RETENTION_FLOOR_TABLES) {
    const column = retentionFloorTsColumn(table);
    let row: { last: string | null } | null;
    try {
      row = await db
        .prepare(`SELECT MAX(${ts}) AS last FROM ${table} WHERE clinic_id = ? AND ${column} = ?`)
        .bind(clinicId, patientId)
        .first<{ last: string | null }>();
    } catch (error) {
      if (isMissingExportTable(error, table)) continue;
      throw error;
    }
    const ms = row?.last ? new Date(row.last).getTime() : NaN;
    if (Number.isFinite(ms) && (lastMs === null || ms > lastMs)) lastMs = ms;
  }
  if (lastMs === null) return { lastRecordAt: null, releaseAt: null, floorDays };
  return {
    lastRecordAt: new Date(lastMs).toISOString(),
    // O purge bloqueia registro com ts > (agora − floorDays); libera quando agora ≥ último + floorDays.
    releaseAt: new Date(lastMs + floorDays * 86_400_000).toISOString(),
    floorDays,
  };
}

/** Tabelas deliberadamente preservadas (ver decisão 2 no topo do arquivo). */
export const PURGE_PRESERVED_TABLES: ReadonlyArray<string> = [
  // Política de retenção é configuração da clínica (não tem sequer coluna
  // patient_id): é a regra que autoriza o purge, não dado do titular. Apagá-la
  // junto removeria o registro de sob qual política a eliminação ocorreu.
  "live_retention_policies",
  "saas_audit_log",
  "saas_audit_events",
  "live_export_requests",
  "live_deletion_requests",
  "live_lgpd_worker_jobs",
  "tenant_export_events",
  "tenant_lifecycle",
  "billing_customers",
  "billing_entitlements",
  "clinic_memberships",
  "clinic_settings",
  "clinic_feature_flags",
  "clinic_invitations",
];

export interface PurgeTargets {
  scope: LgpdScope;
  clinicId: string;
  /** Obrigatório quando scope === 'patient'. */
  patientId: string | null;
}

export interface ExecuteTenantScopedPurgeParams {
  db: D1Database;
  claim: LgpdWorkerClaim;
  targets: PurgeTargets;
  now?: Date | string;
  complete: (deletedCounts: Record<string, number>) => Promise<boolean>;
  fail: (failureCode: string) => Promise<unknown>;
}

export interface PurgeOutcome {
  deletedCounts: Record<string, number>;
}

interface FreshPolicyRow {
  clinic_status: string;
  lifecycle_status: string | null;
  legal_hold: number | null;
  retention_until: string | null;
}

function isoNow(value: Date | string | undefined): string {
  const date = value instanceof Date ? value : new Date(value ?? Date.now());
  if (!Number.isFinite(date.getTime()))
    throw new Error("LGPD_PURGE_INVALID_TIME");
  return date.toISOString();
}

/**
 * Relê clinics + tenant_lifecycle no momento do purge. Um legal hold aposto
 * depois do enfileiramento precisa bloquear.
 */
async function readFreshPolicySnapshot(
  db: D1Database,
  targets: PurgeTargets,
): Promise<FreshPolicyRow | null> {
  return db
    .prepare(
      `SELECT c.status AS clinic_status,
              l.status AS lifecycle_status,
              l.legal_hold AS legal_hold,
              l.retention_until AS retention_until
         FROM clinics c
         LEFT JOIN tenant_lifecycle l ON l.clinic_id = c.id
        WHERE c.id = ?
        LIMIT 1`,
    )
    .bind(targets.clinicId)
    .first<FreshPolicyRow>();
}

function evaluateFreshPolicySnapshot(
  row: FreshPolicyRow | null,
  targets: PurgeTargets,
  now: string,
): DeletionEligibility {
  // Clínica inexistente não é "pode apagar": é estado inesperado.
  if (!row) return { allowed: false, code: "ACTIVE_TENANT" };

  return evaluateDeletionEligibility({
    scope: targets.scope,
    clinicStatus: row.clinic_status as "active" | "suspended" | "closed",
    lifecycleStatus: (row.lifecycle_status ?? "active") as
      | "active"
      | "closure_requested"
      | "closed",
    legalHold: Number(row.legal_hold ?? 0) === 1,
    retentionUntil: row.retention_until,
    now,
  });
}

/** Mantém a API usada pelos chamadores; o executor também conserva o snapshot. */
export async function readFreshDeletionEligibility(
  db: D1Database,
  targets: PurgeTargets,
  now: string,
): Promise<DeletionEligibility> {
  return evaluateFreshPolicySnapshot(
    await readFreshPolicySnapshot(db, targets),
    targets,
    now,
  );
}

/**
 * Apaga o dado clínico do titular (scope 'patient') ou da clínica inteira
 * (scope 'clinic'), num único batch e sempre com clinic_id na cláusula.
 *
 * Idempotente por construção: reexecutar sobre um tenant já limpo apaga zero
 * linhas e conclui normalmente — replay depois de um ack perdido não é erro.
 */
export async function executeTenantScopedPurge(
  params: ExecuteTenantScopedPurgeParams,
): Promise<PurgeOutcome | null> {
  const { db, claim, targets } = params;

  if (claim.requestType !== "delete") {
    await params.fail("REQUEST_TYPE_MISMATCH");
    return null;
  }
  // O ledger amarra o job a uma request do mesmo tenant; ainda assim o
  // executor nunca aceita um alvo de outra clínica.
  if (claim.clinicId !== targets.clinicId) {
    await params.fail("PURGE_TENANT_MISMATCH");
    return null;
  }
  if (targets.scope === "patient" && !targets.patientId) {
    await params.fail("PURGE_PATIENT_REQUIRED");
    return null;
  }

  let now: string;
  try {
    now = isoNow(params.now);
  } catch {
    await params.fail("LGPD_PURGE_INVALID_TIME");
    return null;
  }

  let approvedPolicy: FreshPolicyRow | null;
  let eligibility: DeletionEligibility;
  try {
    approvedPolicy = await readFreshPolicySnapshot(db, targets);
    eligibility = evaluateFreshPolicySnapshot(approvedPolicy, targets, now);
  } catch {
    await params.fail("PURGE_POLICY_READ_FAILED");
    return null;
  }
  if (!eligibility.allowed || !approvedPolicy) {
    // O código do bloqueio vira failure_code: quem opera precisa saber que foi
    // legal hold, retenção pendente ou tenant ativo — não um erro genérico.
    await params.fail(eligibility.code ?? "PURGE_BLOCKED");
    return null;
  }

  // Piso legal do prontuário: eliminação individual só depois de 20 anos (ou do prazo maior que a
  // clínica configurou) contados do ÚLTIMO registro. Reavaliado aqui, com dado fresco.
  let floorDays = CLINICAL_RECORD_MIN_RETENTION_DAYS;
  try {
    const rule = await db
      .prepare(`SELECT retention_days FROM clinic_retention_rules WHERE clinic_id = ? AND category = 'clinical_record' LIMIT 1`)
      .bind(targets.clinicId)
      .first<{ retention_days: number }>();
    if (rule && Number.isInteger(rule.retention_days)) floorDays = Math.max(floorDays, rule.retention_days);
  } catch (error) {
    if (!isMissingExportTable(error, "clinic_retention_rules")) {
      await params.fail("PURGE_RETENTION_READ_FAILED");
      return null;
    }
  }
  const floorCutoff = new Date(new Date(now).getTime() - floorDays * 86_400_000).toISOString();
  const floorPredicates: string[] = [];
  const floorBindings: Array<string | number | null> = [];
  if (targets.scope === "patient") {
    for (const { table, ts } of RETENTION_FLOOR_TABLES) {
      const column = retentionFloorTsColumn(table);
      let recent: { n: number } | null;
      try {
        recent = await db
          .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE clinic_id = ? AND ${column} = ? AND ${ts} > ?`)
          .bind(targets.clinicId, targets.patientId, floorCutoff)
          .first<{ n: number }>();
        validExportRowCount(recent);
      } catch (error) {
        if (isMissingExportTable(error, table)) continue;
        await params.fail(`PURGE_PREFLIGHT_FAILED:${table}`);
        return null;
      }
      if (Number(recent?.n ?? 0) > 0) {
        await params.fail("RETENTION_PENDING");
        return null;
      }
      floorPredicates.push(`NOT EXISTS (SELECT 1 FROM ${table} WHERE clinic_id = ? AND ${column} = ? AND ${ts} > ?)`);
      floorBindings.push(targets.clinicId, targets.patientId, floorCutoff);
    }
  }

  // A política que aprovou a operação deve continuar exatamente igual na
  // transação. IS é igualdade NULL-safe no SQLite: não confundir ausência de
  // lifecycle com uma linha ativa nem mascarar uma retenção recém-alterada.
  // Os nomes de tabelas abaixo vêm somente de catálogos internos constantes.
  const atomicPredicates = [
    `EXISTS (
       SELECT 1 FROM clinics c
       LEFT JOIN tenant_lifecycle l ON l.clinic_id = c.id
       WHERE c.id = ? AND c.status IS ? AND l.status IS ?
         AND l.legal_hold IS ? AND l.retention_until IS ?
     )`,
  ];
  const atomicBindings: Array<string | number | null> = [
    targets.clinicId,
    approvedPolicy.clinic_status,
    approvedPolicy.lifecycle_status,
    approvedPolicy.legal_hold,
    approvedPolicy.retention_until,
  ];

  atomicPredicates.push(...floorPredicates);
  atomicBindings.push(...floorBindings);

  // LTB-02 (ciclo 4, 2026-09-26 — docs/audits/SAAS_TENANCY_AUDIT_2026-09-26.md):
  // o export do tenant declarava `complete: true` sem levar documentos,
  // avaliações, intake e respostas de escala — e o encerramento seguia
  // export → purge, apagando exatamente o que nunca tinha sido exportado.
  // EXPORT_UNCOVERED_CLINIC_TABLES (functions/api/tenant/_exportPayload.ts)
  // é a MESMA lista usada para calcular `complete` no export: se sobrar
  // qualquer linha da clínica nelas, o purge de escopo 'clinic' recusa em
  // vez de destruir dado que ninguém levou para fora. Escopo 'patient' não
  // entra aqui de propósito: a eliminação individual não depende de um
  // export de tenant inteiro ter sido feito antes.
  if (targets.scope === "clinic") {
    for (const table of EXPORT_UNCOVERED_CLINIC_TABLES) {
      let remaining: { n: number } | null;
      try {
        remaining = await db
          .prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE clinic_id = ?`)
          .bind(targets.clinicId)
          .first<{ n: number }>();
        validExportRowCount(remaining);
      } catch (error) {
        if (isMissingExportTable(error, table)) continue;
        await params.fail(`PURGE_PREFLIGHT_FAILED:${table}`);
        return null;
      }
      if (Number(remaining?.n ?? 0) > 0) {
        await params.fail(`EXPORT_MANIFEST_INCOMPLETE:${table}`);
        return null;
      }
      atomicPredicates.push(
        `NOT EXISTS (SELECT 1 FROM ${table} WHERE clinic_id = ?)`,
      );
      atomicBindings.push(targets.clinicId);
    }
  }

  // Antes de apagar: a eliminação vai de fato alcançar tudo do titular?
  // Uma linha remanescente em tabela fora do alcance torna a eliminação
  // incompleta, e reportar `completed` nesse caso seria mentir na trilha.
  for (const { table, tenantScoped } of UNREACHABLE_PATIENT_TABLES) {
    let where: string;
    let bindings: Array<string | null>;
    if (tenantScoped) {
      where = "clinic_id = ?";
      bindings = [targets.clinicId];
      if (targets.scope === "patient") {
        where += " AND patient_id = ?";
        bindings.push(targets.patientId);
      }
    } else if (targets.scope === "patient") {
      where = "patient_id = ?";
      bindings = [targets.patientId];
    } else {
      where = "patient_id IN (SELECT id FROM live_patients WHERE clinic_id = ?)";
      bindings = [targets.clinicId];
    }
    let remaining: { n: number } | null;
    try {
      remaining = await db.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE ${where}`)
        .bind(...bindings).first<{ n: number }>();
      validExportRowCount(remaining);
    } catch (error) {
      if (isMissingExportTable(error, table)) continue;
      await params.fail(`PURGE_PREFLIGHT_FAILED:${table}`);
      return null;
    }
    if (Number(remaining?.n ?? 0) > 0) {
      await params.fail(`PURGE_UNREACHABLE_DATA:${table}`);
      return null;
    }
    atomicPredicates.push(`NOT EXISTS (SELECT 1 FROM ${table} WHERE ${where})`);
    atomicBindings.push(...bindings);
  }

  const deleteFor = ({
    table,
    patientColumn,
  }: {
    table: string;
    patientColumn: string;
  }) =>
    targets.scope === "patient"
      ? db
          .prepare(
            `DELETE FROM ${table} WHERE clinic_id = ? AND ${patientColumn} = ?`,
          )
          .bind(targets.clinicId, targets.patientId)
      : db
          .prepare(`DELETE FROM ${table} WHERE clinic_id = ?`)
          .bind(targets.clinicId);

  // As requisições de governança apontam para o titular com ON DELETE RESTRICT
  // e são preservadas como evidência — ou seja, a própria requisição impediria
  // apagar o paciente. Soltar o ponteiro ANTES do DELETE resolve sem perder a
  // prova: a requisição sobrevive com id, tenant, escopo, status e datas, e o
  // que some é o identificador do titular — exatamente o que a eliminação
  // deveria fazer sumir.
  const detachStatements = GOVERNANCE_PATIENT_REFERENCES.map((table) =>
    targets.scope === "patient"
      ? db
          .prepare(
            `UPDATE ${table} SET patient_id = NULL WHERE clinic_id = ? AND patient_id = ?`,
          )
          .bind(targets.clinicId, targets.patientId)
      : db
          .prepare(
            `UPDATE ${table} SET patient_id = NULL WHERE clinic_id = ? AND patient_id IS NOT NULL`,
          )
          .bind(targets.clinicId),
  );

  let absentOptionalTables: Set<string>;
  try {
    const placeholders = OPTIONAL_PURGE_TABLES.map(() => "?").join(", ");
    const present = await db
      .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${placeholders})`)
      .bind(...OPTIONAL_PURGE_TABLES)
      .all<{ name: string }>();
    const presentNames = new Set((present.results ?? []).map((row) => row.name));
    absentOptionalTables = new Set(OPTIONAL_PURGE_TABLES.filter((table) => !presentNames.has(table)));
  } catch {
    await params.fail("PURGE_PREFLIGHT_FAILED:optional_tables");
    return null;
  }
  const children = PURGE_ORDER.filter(
    ({ table }) => table !== "live_patients" && !absentOptionalTables.has(table),
  );
  const patientsEntry = PURGE_ORDER.find(
    ({ table }) => table === "live_patients",
  )!;
  // D1 batch é transacional. A cerca é a PRIMEIRA instrução, antes de
  // qualquer DELETE ou detach. CASE usa avaliação lazy; abs(INT64_MIN) lança
  // integer overflow somente se alguma pré-condição tiver mudado, abortando
  // TODO o batch. RAISE() fora de trigger não é permitido no SQLite. Este
  // sentinela não grava dado/tabela auxiliar nem depende de migração.
  const atomicFence = db
    .prepare(
      `SELECT CASE WHEN ${atomicPredicates.join(" AND ")}
         THEN 1 ELSE abs(-9223372036854775808) END AS purge_precondition_fence`,
    )
    .bind(...atomicBindings);
  const statements = [
    atomicFence,
    ...children.map(deleteFor),
    ...detachStatements,
    deleteFor(patientsEntry),
  ];

  let deletedCounts: Record<string, number>;
  try {
    const results = await db.batch(statements);
    // Resposta ausente/malformada não prova efeito: jamais converter em zero.
    if (
      results.length !== statements.length ||
      results.some((result) => !result.success)
    ) {
      throw new Error("PURGE_BATCH_RESULT_INVALID");
    }
    const changedRows = (index: number): number => {
      const changes = results[index]?.meta?.changes;
      if (!Number.isSafeInteger(changes) || changes < 0) {
        throw new Error("PURGE_BATCH_RESULT_INVALID");
      }
      return changes;
    };
    deletedCounts = {};
    children.forEach(({ table }, index) => {
      deletedCounts[table] = changedRows(index + 1);
    });
    deletedCounts[patientsEntry.table] = changedRows(statements.length - 1);
  } catch {
    // Falha SQL (incluindo a cerca) reverte o batch. Resposta inválida não
    // permite atestar conclusão, mesmo se a escrita tiver ocorrido: o replay
    // continua idempotente e nenhuma contagem é inventada.
    await params.fail("PURGE_EXECUTION_FAILED");
    return null;
  }

  let completed: boolean;
  try {
    completed = await params.complete(deletedCounts);
  } catch {
    completed = false;
  }
  if (!completed) {
    // O dado já foi apagado — não há como desfazer. Registrar a falha de
    // conclusão deixa o job disponível para replay, que recontará zero linhas
    // e fechará a evidência. Nunca fingir que concluiu.
    await params.fail("PURGE_COMPLETION_FAILED");
    return null;
  }

  return { deletedCounts };
}
