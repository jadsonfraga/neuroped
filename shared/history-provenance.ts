/**
 * Proveniência do histórico importado (BoaConsulta) — separação por tipo sem
 * inventar sincronização. Cadastro, responsável, atendimento, agendamento,
 * prescrição histórica e anexo são registros distintos, cada um com seu ID
 * de origem. A junção é só pelo ID de paciente da origem, exato e único no
 * cadastro; nome/telefone nunca juntam. Prescrição antiga é histórica —
 * nunca medicação em uso. Anexo ausente é contabilizado como indisponível,
 * nunca omitido. Ambiguidade vai para revisão e não é exibida como fato.
 */

export type HistoryKind =
  | "cadastro"
  | "responsavel"
  | "atendimento"
  | "agendamento"
  | "prescricao_historica"
  | "anexo";

export interface HistorySourceRecord {
  kind: HistoryKind;
  sourceSystem: string;
  sourceRecordId?: string;
  sourcePatientId?: string;
  occurredAt?: string;
  /** Só para anexo: o arquivo veio na exportação? Ausente = indisponível. */
  attachmentAvailable?: boolean;
}

export interface HistoryProvenanceItem {
  kind: HistoryKind;
  sourceSystem: string;
  sourceRecordId: string;
  occurredAt?: string;
  historicalOnly: boolean;
  currentMedication: false;
  availability?: "disponivel" | "indisponivel";
}

export interface HistoryProvenanceSummary {
  status: "ok" | "revisao";
  reason?: string;
  counts: Record<HistoryKind, number>;
  anexosIndisponiveis: number;
  items: HistoryProvenanceItem[];
  revisao: Array<{ sourceRecordId?: string; kind: HistoryKind; reason: string }>;
}

const KINDS: HistoryKind[] = [
  "cadastro", "responsavel", "atendimento", "agendamento", "prescricao_historica", "anexo",
];

export function summarizeHistoryProvenance(
  records: readonly HistorySourceRecord[],
  options: { sourcePatientId: string; registrationOccurrences: number },
): HistoryProvenanceSummary {
  const counts = Object.fromEntries(KINDS.map((k) => [k, 0])) as Record<HistoryKind, number>;
  const empty: HistoryProvenanceSummary = {
    status: "revisao", counts, anexosIndisponiveis: 0, items: [], revisao: [],
  };
  if (options.registrationOccurrences !== 1) {
    return {
      ...empty,
      reason: options.registrationOccurrences === 0
        ? "ID de paciente não encontrado no cadastro de origem; nenhum histórico liberado."
        : "ID de paciente repetido no cadastro de origem; ambiguidade exige revisão antes de exibir histórico.",
    };
  }

  const revisao: HistoryProvenanceSummary["revisao"] = [];
  const linked: HistorySourceRecord[] = [];
  for (const record of records) {
    if (!record.sourceRecordId) {
      revisao.push({ kind: record.kind, reason: "sem ID de registro da origem" });
    } else if (record.sourcePatientId !== options.sourcePatientId) {
      revisao.push({
        sourceRecordId: record.sourceRecordId, kind: record.kind,
        reason: "sem vínculo comprovado pelo ID de paciente da origem (nome/telefone não juntam)",
      });
    } else {
      linked.push(record);
    }
  }

  // Mesmo ID de origem com tipo ou data conflitantes: ambíguo, fora da exibição.
  const byId = new Map<string, HistorySourceRecord[]>();
  for (const record of linked) {
    const key = `${record.sourceSystem}:${record.sourceRecordId}`;
    byId.set(key, [...(byId.get(key) ?? []), record]);
  }
  const items: HistoryProvenanceItem[] = [];
  let anexosIndisponiveis = 0;
  for (const group of byId.values()) {
    const signatures = new Set(group.map((r) => `${r.kind}|${r.occurredAt ?? ""}`));
    if (signatures.size > 1) {
      for (const record of group) {
        revisao.push({
          sourceRecordId: record.sourceRecordId, kind: record.kind,
          reason: "ID de origem repetido com tipo/data conflitantes",
        });
      }
      continue;
    }
    const record = group[0];
    counts[record.kind] += 1;
    const availability = record.kind === "anexo"
      ? (record.attachmentAvailable === true ? "disponivel" as const : "indisponivel" as const)
      : undefined;
    if (availability === "indisponivel") anexosIndisponiveis += 1;
    items.push({
      kind: record.kind,
      sourceSystem: record.sourceSystem,
      sourceRecordId: record.sourceRecordId as string,
      occurredAt: record.occurredAt,
      historicalOnly: record.kind === "prescricao_historica",
      currentMedication: false,
      ...(availability ? { availability } : {}),
    });
  }

  items.sort((a, b) => (b.occurredAt ?? "").localeCompare(a.occurredAt ?? "") || a.sourceRecordId.localeCompare(b.sourceRecordId));
  return { status: "ok", counts, anexosIndisponiveis, items, revisao };
}
