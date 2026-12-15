/**
 * Camada de integração de prescrição eletrônica (Mevo) — CONTRATO INTERNO.
 *
 * Estado provado em 2026-12-12 nas fontes oficiais públicas da Mevo:
 * - consultório particular: plataforma própria gratuita (receita.mevosaude.com.br);
 * - hospitais/clínicas: "integração nativa nos principais HIS / PEP do mercado",
 *   sem documentação pública de API/SDK/iframe nem sandbox acessível sem
 *   parceria/credencial (busca em mevo.com.br em 2026-12-12).
 *
 * Portanto este módulo NÃO finge integração real: ele define o contrato que o
 * NeuroPed usará quando a parceria liberar credencial/documentação, atrás da
 * flag de clínica `mevo_prescription` (padrão DESLIGADA). O adaptador mock
 * reproduz apenas o fluxo público conhecido (emitir → link/QR → farmácia
 * valida/dispensa no portal → status não reutilizável; cancelar conforme
 * contrato futuro) para testar idempotência, registro no prontuário e erro
 * sem duplicar emissão. Nenhuma receita real sai daqui.
 */

export type PrescriptionKind =
  | "simples"
  | "controle_especial"
  | "antimicrobiano_retencao"
  | "notificacao_a"
  | "notificacao_b1"
  | "notificacao_b2"
  | "notificacao_especial";

export type PrescriptionStatus =
  | "rascunho"
  | "aguardando_assinatura"
  | "emitida"
  | "dispensada"
  | "cancelada"
  | "erro_envio";

export interface PrescriptionItem {
  medicamento: string;
  apresentacao: string;
  posologia: string;
  quantidade: string;
}

export interface PrescriptionDraft {
  clinicId: string;
  patientId: string;
  encounterId: string;
  prescriberId: string;
  kind: PrescriptionKind;
  items: PrescriptionItem[];
  /** Chave estável do rascunho no prontuário; repetir o envio não duplica. */
  draftId: string;
}

export interface PrescriptionRecord {
  draftId: string;
  clinicId: string;
  patientId: string;
  encounterId: string;
  prescriberId: string;
  kind: PrescriptionKind;
  status: PrescriptionStatus;
  /** ID externo do provedor; null enquanto não houver emissão real. */
  externalId: string | null;
  /** Link/QR que a família apresenta na farmácia; null sem emissão. */
  pharmacyAccessUrl: string | null;
  /** Numeração SNCR quando o tipo exigir; nunca inventada localmente. */
  sncrNumber: string | null;
  createdAt: string;
  updatedAt: string;
  history: Array<{ status: PrescriptionStatus; at: string; by: string; note?: string }>;
}

/** Notificações exigem autorização prévia da Vigilância local + SNCR. */
export function requiresSncrNumbering(kind: PrescriptionKind): boolean {
  return kind.startsWith("notificacao_");
}

export function validateDraft(draft: PrescriptionDraft): string[] {
  const errors: string[] = [];
  if (
    !draft.clinicId.trim() ||
    !draft.patientId.trim() ||
    !draft.encounterId.trim() ||
    !draft.prescriberId.trim()
  ) {
    errors.push("vínculo clínica/paciente/atendimento/prescritor é obrigatório");
  }
  if (!draft.draftId.trim()) errors.push("draftId é obrigatório para idempotência");
  if (draft.items.length === 0) errors.push("prescrição sem itens");
  for (const item of draft.items) {
    if (
      !item.medicamento.trim() ||
      !item.apresentacao.trim() ||
      !item.posologia.trim() ||
      !item.quantidade.trim()
    ) {
      errors.push(
        "item incompleto: medicamento, apresentação, posologia e quantidade são obrigatórios",
      );
      break;
    }
  }
  return errors;
}

/**
 * Impressão digital do conteúdo do rascunho. A chave de idempotência
 * (draftId) só pode repetir a MESMA prescrição: reutilizar o draftId com
 * outro paciente, tipo ou itens é conflito, nunca devolve a receita anterior
 * em silêncio.
 */
export function draftFingerprint(draft: PrescriptionDraft): string {
  return JSON.stringify([
    draft.clinicId,
    draft.patientId,
    draft.encounterId,
    draft.prescriberId,
    draft.kind,
    draft.items.map((item) => [
      item.medicamento,
      item.apresentacao,
      item.posologia,
      item.quantidade,
    ]),
  ]);
}

export interface PrescriptionProvider {
  readonly name: string;
  /** true somente com credencial/parceria reais e ambiente do provedor. */
  readonly real: boolean;
  issue(draft: PrescriptionDraft, at: string): Promise<PrescriptionRecord>;
  cancel(record: PrescriptionRecord, at: string, by: string): Promise<PrescriptionRecord>;
}

/**
 * Adaptador mock fiel ao fluxo público, para testes sintéticos.
 * Idempotente por draftId: repetir `issue` devolve o mesmo registro.
 * Falha simulável sem gravar emissão parcial.
 */
export class MockPrescriptionProvider implements PrescriptionProvider {
  readonly name = "mevo-mock";
  readonly real = false;
  private readonly byDraft = new Map<string, PrescriptionRecord>();
  private readonly fingerprintByDraft = new Map<string, string>();
  failNextIssue = false;

  async issue(draft: PrescriptionDraft, at: string): Promise<PrescriptionRecord> {
    const errors = validateDraft(draft);
    if (errors.length > 0) throw new Error(`PRESCRIPTION_INVALID: ${errors.join("; ")}`);
    // Notificação A/B/B2/Especial exige numeração SNCR (RDC 1.000/2025) e
    // autorização da Vigilância: sem provedor real que forneça o número,
    // bloquear — nunca emitir "emitida" com sncrNumber null nem inventar número.
    if (requiresSncrNumbering(draft.kind)) {
      throw new Error(
        "PRESCRIPTION_SNCR_UNAVAILABLE: notificação exige numeração SNCR do provedor e autorização da Vigilância; emissão bloqueada sem integração homologada",
      );
    }
    const existing = this.byDraft.get(draft.draftId);
    if (existing && existing.status !== "erro_envio") {
      if (this.fingerprintByDraft.get(draft.draftId) !== draftFingerprint(draft)) {
        throw new Error(
          "PRESCRIPTION_DRAFT_CONFLICT: draftId já emitido com conteúdo diferente; crie um novo rascunho",
        );
      }
      return existing;
    }
    if (this.failNextIssue) {
      this.failNextIssue = false;
      const failed: PrescriptionRecord = {
        draftId: draft.draftId,
        clinicId: draft.clinicId,
        patientId: draft.patientId,
        encounterId: draft.encounterId,
        prescriberId: draft.prescriberId,
        kind: draft.kind,
        status: "erro_envio",
        externalId: null,
        pharmacyAccessUrl: null,
        sncrNumber: null,
        createdAt: existing?.createdAt ?? at,
        updatedAt: at,
        history: [...(existing?.history ?? []), { status: "erro_envio", at, by: draft.prescriberId }],
      };
      this.byDraft.set(draft.draftId, failed);
      this.fingerprintByDraft.set(draft.draftId, draftFingerprint(draft));
      return failed;
    }
    const record: PrescriptionRecord = {
      draftId: draft.draftId,
      clinicId: draft.clinicId,
      patientId: draft.patientId,
      encounterId: draft.encounterId,
      prescriberId: draft.prescriberId,
      kind: draft.kind,
      status: "emitida",
      externalId: `mock-${draft.draftId}`,
      pharmacyAccessUrl: `https://mock.invalid/receita/${encodeURIComponent(draft.draftId)}`,
      // Mock nunca inventa numeração oficial.
      sncrNumber: null,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
      history: [
        ...(existing?.history ?? []),
        { status: "aguardando_assinatura", at, by: draft.prescriberId },
        { status: "emitida", at, by: draft.prescriberId, note: "mock sintético, sem validade" },
      ],
    };
    this.byDraft.set(draft.draftId, record);
    this.fingerprintByDraft.set(draft.draftId, draftFingerprint(draft));
    return record;
  }

  async cancel(record: PrescriptionRecord, at: string, by: string): Promise<PrescriptionRecord> {
    if (record.status === "dispensada") {
      throw new Error("PRESCRIPTION_ALREADY_DISPENSED: receita dispensada não cancela");
    }
    if (record.status === "cancelada") return record;
    const cancelled: PrescriptionRecord = {
      ...record,
      status: "cancelada",
      updatedAt: at,
      history: [...record.history, { status: "cancelada", at, by }],
    };
    this.byDraft.set(record.draftId, cancelled);
    return cancelled;
  }
}

/**
 * Porta de entrada única: flag desligada ou provedor não real em produção
 * bloqueia emissão de verdade. Teste sintético usa o mock explicitamente.
 */
export function assertPrescriptionAllowed(input: {
  flagEnabled: boolean;
  provider: PrescriptionProvider;
  syntheticTest: boolean;
}): void {
  if (!input.flagEnabled) {
    throw new Error("MEVO_DISABLED: integração de prescrição desligada para esta clínica");
  }
  if (!input.provider.real && !input.syntheticTest) {
    throw new Error(
      "MEVO_NOT_CONNECTED: sem parceria/credencial Mevo não há emissão real; use a plataforma Mevo do consultório",
    );
  }
}
