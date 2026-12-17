/**
 * Conciliação de agenda futura (virada BoaConsulta → NeuroPed) — simulação
 * pura, sem escrita. Compara a exportação de origem com a agenda de destino
 * apenas pelo ID de origem e pelo vínculo de paciente COMPROVADO
 * (`provenPatientId`, resolvido antes por conferência humana/ID exato).
 * Nome e telefone nunca são chave de junção — nem existem neste contrato.
 *
 * Reexecutar não modifica nada: as entradas não são mutadas e o relatório é
 * determinístico. Importar de verdade é outra etapa: `planAgendaImport`
 * apenas planeja (idempotente pela chave `sistema:idOrigem`) e recusa
 * produção sem aprovação explícita de lote + corte + reversão.
 */

export interface SourceAppointment {
  sourceSystem: string;
  sourceId: string;
  sourcePatientId?: string;
  /** ID do paciente no destino, somente quando o vínculo foi comprovado. */
  provenPatientId?: string;
  professional: string;
  location: string;
  /** Data-hora local "YYYY-MM-DDTHH:mm" (America/Recife), sem conversão. */
  startsAtLocal: string;
  durationMinutes: number;
  modality: string;
  status: string;
}

export interface TargetAppointment {
  id: string;
  sourceSystem?: string;
  sourceId?: string;
  patientId?: string;
  professional: string;
  location: string;
  startsAtLocal: string;
  durationMinutes: number;
  modality: string;
  status: string;
}

export type ReconciliationClass =
  | "igual"
  | "ausente_no_destino"
  | "ausente_na_origem"
  | "duplicado"
  | "cancelado"
  | "divergente"
  | "sem_correspondencia";

export interface FieldDivergence {
  field: string;
  source: string;
  target: string;
}

export interface ReconciliationItem {
  classification: ReconciliationClass;
  sourceSystem?: string;
  sourceId: string;
  targetId?: string;
  startsAtLocal: string;
  divergences: FieldDivergence[];
  reasons: string[];
}

export interface ReconciliationReport {
  mode: "simulation";
  writes: 0;
  cutoffLocal: string;
  counts: {
    iguais: number;
    ausentesNoDestino: number;
    ausentesNaOrigem: number;
    duplicados: number;
    cancelados: number;
    divergentes: number;
    semCorrespondencia: number;
    foraDoRecorte: number;
  };
  items: ReconciliationItem[];
}

const CANCELLED = new Set(["cancelado", "cancelada", "cancelled", "canceled"]);
const CONFIRMED = new Set(["confirmado", "confirmada", "confirmed", "agendado", "agendada"]);

export function normalizeAppointmentStatus(status: string): string {
  const key = status.trim().toLocaleLowerCase("pt-BR");
  if (CANCELLED.has(key)) return "cancelled";
  if (CONFIRMED.has(key)) return "confirmed";
  return key;
}

function normalizeModality(modality: string): string {
  const key = modality.trim().toLocaleLowerCase("pt-BR");
  if (["presencial", "in_person", "in person"].includes(key)) return "presencial";
  if (["remoto", "remota", "online", "teleconsulta", "remote"].includes(key)) return "remoto";
  return key;
}

const keyOf = (system: string | undefined, id: string | undefined) =>
  system && id ? `${system}:${id}` : undefined;

export function reconcileFutureAgenda(
  source: readonly SourceAppointment[],
  target: readonly TargetAppointment[],
  options: { cutoffLocal: string },
): ReconciliationReport {
  const { cutoffLocal } = options;
  const items: ReconciliationItem[] = [];
  const counts: ReconciliationReport["counts"] = {
    iguais: 0, ausentesNoDestino: 0, ausentesNaOrigem: 0, duplicados: 0,
    cancelados: 0, divergentes: 0, semCorrespondencia: 0, foraDoRecorte: 0,
  };
  const push = (item: ReconciliationItem, countKey: keyof typeof counts) => {
    items.push(item);
    counts[countKey] += 1;
  };

  const futureTarget = target.filter((t) => t.startsAtLocal >= cutoffLocal);
  const futureTargetKeys = new Set(futureTarget.map((t) => keyOf(t.sourceSystem, t.sourceId)).filter(Boolean));
  const futureSource = source.filter((s) => {
    // Uma identidade com horário futuro de qualquer lado fica no recorte:
    // não se perde a divergência se o horário da origem cruzou o corte.
    if (s.startsAtLocal >= cutoffLocal || futureTargetKeys.has(keyOf(s.sourceSystem, s.sourceId))) return true;
    counts.foraDoRecorte += 1;
    return false;
  });

  // O corte recorta a lista, não elimina duplicatas da mesma identidade.
  const sourceKeyCounts = new Map<string, number>();
  for (const s of source) {
    const k = keyOf(s.sourceSystem, s.sourceId);
    if (k) sourceKeyCounts.set(k, (sourceKeyCounts.get(k) ?? 0) + 1);
  }
  const targetByKey = new Map<string, TargetAppointment[]>();
  // O corte recorta a lista, não a identidade: um horário remarcado
  // antes do corte ainda pode pertencer ao mesmo registro da origem.
  for (const t of target) {
    const k = keyOf(t.sourceSystem, t.sourceId);
    if (k) targetByKey.set(k, [...(targetByKey.get(k) ?? []), t]);
  }
  const matchedTargetIds = new Set<string>();

  for (const s of futureSource) {
    const k = keyOf(s.sourceSystem, s.sourceId);
    const baseItem = { sourceSystem: s.sourceSystem, sourceId: s.sourceId ?? "", startsAtLocal: s.startsAtLocal, divergences: [] as FieldDivergence[], reasons: [] as string[] };

    if (!k || !s.provenPatientId) {
      push({
        ...baseItem, classification: "sem_correspondencia",
        reasons: [!k ? "sem ID de origem" : "vínculo de paciente não comprovado (nome/telefone não juntam)"],
      }, "semCorrespondencia");
      continue;
    }
    if ((sourceKeyCounts.get(k) ?? 0) > 1) {
      push({ ...baseItem, classification: "duplicado", reasons: ["ID de origem repetido na exportação"] }, "duplicados");
      continue;
    }
    const targets = targetByKey.get(k) ?? [];
    if (targets.length > 1) {
      targets.forEach((t) => matchedTargetIds.add(t.id));
      push({ ...baseItem, classification: "duplicado", reasons: ["ID de origem repetido no destino"] }, "duplicados");
      continue;
    }
    const t = targets[0];
    const sourceStatus = normalizeAppointmentStatus(s.status);
    const sourceCancelled = sourceStatus === "cancelled";
    const statusNeedsReview = !sourceCancelled && sourceStatus !== "confirmed";
    if (!t) {
      if (sourceCancelled) {
        push({ ...baseItem, classification: "cancelado", reasons: ["cancelado na origem e ausente no destino; nada a importar"] }, "cancelados");
      } else if (statusNeedsReview) {
        push({ ...baseItem, classification: "sem_correspondencia", reasons: ["situação da origem sem confirmação de agendamento; requer revisão e não entra no plano de criação"] }, "semCorrespondencia");
      } else {
        push({ ...baseItem, classification: "ausente_no_destino", reasons: ["vínculo comprovado, sem correspondente no destino"] }, "ausentesNoDestino");
      }
      continue;
    }
    matchedTargetIds.add(t.id);
    const divergences: FieldDivergence[] = [];
    const compare = (field: string, sourceValue: string, targetValue: string) => {
      if (sourceValue !== targetValue) divergences.push({ field, source: sourceValue, target: targetValue });
    };
    compare("professional", s.professional.trim(), t.professional.trim());
    compare("location", s.location.trim(), t.location.trim());
    compare("startsAtLocal", s.startsAtLocal, t.startsAtLocal);
    compare("durationMinutes", String(s.durationMinutes), String(t.durationMinutes));
    compare("modality", normalizeModality(s.modality), normalizeModality(t.modality));
    compare("status", sourceStatus, normalizeAppointmentStatus(t.status));
    compare("patientId", s.provenPatientId, t.patientId ?? "");

    if (divergences.length > 0) {
      push({ ...baseItem, classification: "divergente", targetId: t.id, divergences, reasons: ["campos divergentes entre origem e destino"] }, "divergentes");
    } else if (sourceCancelled) {
      push({ ...baseItem, classification: "cancelado", targetId: t.id, reasons: ["cancelado nos dois sistemas"] }, "cancelados");
    } else if (statusNeedsReview) {
      push({ ...baseItem, classification: "sem_correspondencia", targetId: t.id, reasons: ["situação igual nos dois sistemas, mas sem confirmação de agendamento; requer revisão"] }, "semCorrespondencia");
    } else {
      push({ ...baseItem, classification: "igual", targetId: t.id, reasons: [] }, "iguais");
    }
  }

  for (const t of futureTarget) {
    if (matchedTargetIds.has(t.id)) continue;
    if (!keyOf(t.sourceSystem, t.sourceId)) continue; // agendamento nativo do destino, fora da conciliação
    push({
      classification: "ausente_na_origem", sourceSystem: t.sourceSystem, sourceId: t.sourceId ?? "", targetId: t.id,
      startsAtLocal: t.startsAtLocal, divergences: [],
      reasons: ["existe no destino com ID de origem, mas não veio na exportação"],
    }, "ausentesNaOrigem");
  }

  items.sort((a, b) => a.startsAtLocal.localeCompare(b.startsAtLocal) || a.sourceId.localeCompare(b.sourceId));
  return { mode: "simulation", writes: 0, cutoffLocal, counts, items };
}

export interface AgendaImportApproval {
  batchId: string;
  cutoffLocal: string;
  rollbackPlanId: string;
}

export interface AgendaImportPlan {
  environment: "homologacao" | "producao";
  blocked?: string;
  creates: Array<{ idempotencyKey: string; appointment: SourceAppointment }>;
  skips: Array<{ sourceId: string; reason: string }>;
}

/**
 * Planeja a importação sem escrever. Só entram ausentes no destino com
 * vínculo comprovado. A chave de idempotência é `sistema:idOrigem`:
 * aplicar o plano e replanejar produz zero criações. Produção exige
 * aprovação de lote/corte/reversão registrada — sem ela, nada é criado.
 */
export function planAgendaImport(
  source: readonly SourceAppointment[],
  target: readonly TargetAppointment[],
  options: { cutoffLocal: string; environment: "homologacao" | "producao"; approval?: AgendaImportApproval },
): AgendaImportPlan {
  const report = reconcileFutureAgenda(source, target, { cutoffLocal: options.cutoffLocal });
  const skips = report.items
    .filter((i) => i.classification !== "ausente_no_destino")
    .map((i) => ({ sourceId: i.sourceId, reason: i.classification }));
  if (options.environment === "producao") {
    const a = options.approval;
    if (!a?.batchId || a.cutoffLocal !== options.cutoffLocal || !a.rollbackPlanId) {
      return {
        environment: options.environment, creates: [], skips,
        blocked: "Importação em produção exige aprovação registrada de lote, corte e reversão.",
      };
    }
  }
  const absentKeys = new Set(
    report.items.filter((i) => i.classification === "ausente_no_destino")
      .map((i) => keyOf(i.sourceSystem, i.sourceId)),
  );
  const creates = source
    .filter((s) => absentKeys.has(keyOf(s.sourceSystem, s.sourceId)) && s.startsAtLocal >= options.cutoffLocal)
    .map((appointment) => ({
      idempotencyKey: `${appointment.sourceSystem}:${appointment.sourceId}`,
      appointment,
    }));
  return { environment: options.environment, creates, skips };
}

/**
 * Retorno (rollback) do lote importado: em homologação, lista os IDs criados
 * pelo lote para remoção. Em produção não apaga nada por aqui — retorno é
 * decisão do Dr. Jadson pelo procedimento de retorno, sem apagar prontuário.
 */
export function rollbackAgendaImportPlan(
  createdIds: readonly string[],
  options: { environment: "homologacao" | "producao" },
): { deleteIds: string[]; blocked?: string } {
  if (options.environment === "producao") {
    return {
      deleteIds: [],
      blocked: "Retorno em produção exige decisão e procedimento próprios; nenhum registro é apagado automaticamente.",
    };
  }
  return { deleteIds: [...createdIds] };
}
