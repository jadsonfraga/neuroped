import { apiRequest } from "@/lib/queryClient";
import {
  DIARY_COMMENT_FAMILY_KEY,
  DIARY_COMMENT_KEYS,
  DIARY_COMMENT_TEXT_KEY,
  type LiveDiaryFieldValue,
  type LiveDiaryReporter,
} from "@shared/live-diaries";

/**
 * Cliente dos diários LIVE (/api/live/diaries). Os registros vivem no servidor,
 * cifrados por clínica e vinculados ao paciente; nada é gravado no navegador.
 */
export interface LiveDiaryRow {
  id: string;
  patientId: string;
  diaryId: string;
  entryDate: string;
  reportedBy: string;
  fields: Record<string, LiveDiaryFieldValue>;
  status: string;
  createdAt: string;
}

/** Entrada no formato que o DiarioClinico já desenha (data em `date`). */
export interface LiveDiaryEntryView {
  id: string;
  createdAt: number;
  date: string;
  reportedBy: string;
  [key: string]: string | number;
}

export const REPORTER_LABELS: Record<LiveDiaryReporter, string> = {
  family: "Família",
  patient: "Paciente",
  school: "Escola",
  therapist: "Terapeuta",
  clinician: "Equipe clínica",
};

export function liveDiaryEntriesFromResponse(body: unknown): LiveDiaryEntryView[] {
  const rows = (body as { data?: unknown } | null)?.data;
  if (!Array.isArray(rows)) return [];
  return (rows as LiveDiaryRow[])
    .filter((row) => row && typeof row.id === "string" && row.status === "active")
    .map((row) => {
      const created = Date.parse(row.createdAt);
      const raw = row.fields && typeof row.fields === "object" ? row.fields : {};
      // O DiarioClinico desenha texto: listas viram "a; b" e sim/não vira texto.
      const fields: Record<string, string> = {};
      for (const [key, value] of Object.entries(raw)) {
        fields[key] = Array.isArray(value) ? value.join("; ") : typeof value === "boolean" ? (value ? "Sim" : "Não") : String(value);
      }
      return {
        ...fields,
        id: row.id,
        createdAt: Number.isFinite(created) ? created : 0,
        date: row.entryDate,
        reportedBy: row.reportedBy,
      };
    });
}

/** Separa a data (vai em entryDate) dos demais campos preenchidos. */
export function liveDiaryWriteBody(params: {
  clinicId: string;
  patientId: string;
  diaryId: string;
  reportedBy: LiveDiaryReporter;
  form: Record<string, string>;
  fallbackDate: string;
}) {
  const { date, ...rest } = params.form;
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(rest)) {
    const text = String(value ?? "").trim();
    if (text) fields[key] = text;
  }
  return {
    clinicId: params.clinicId,
    patientId: params.patientId,
    diaryId: params.diaryId,
    entryDate: (date || params.fallbackDate).trim(),
    reportedBy: params.reportedBy,
    fields,
  };
}

async function errorMessage(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => null);
  return typeof body?.error === "string" ? body.error : fallback;
}

export async function listLiveDiaryEntries(clinicId: string, patientId: string, diaryId: string): Promise<LiveDiaryEntryView[]> {
  const response = await fetchLive(
    "GET",
    `/api/live/diaries?clinicId=${encodeURIComponent(clinicId)}&patientId=${encodeURIComponent(patientId)}&diaryId=${encodeURIComponent(diaryId)}`,
  );
  if (!response.ok) throw new Error(await errorMessage(response, "Não foi possível carregar o diário."));
  return liveDiaryEntriesFromResponse(await response.json());
}

export interface LiveDiaryWriteBody {
  clinicId: string;
  patientId: string;
  diaryId: string;
  entryDate: string;
  reportedBy: LiveDiaryReporter;
  fields: Record<string, LiveDiaryFieldValue>;
  supersedesEntryId?: string;
}

/**
 * Comentário do clínico (lacuna 16): reenvia o relato EXATO do registro ativo
 * (lido cru do servidor) com o comentário, por sucessão. O servidor confere
 * que nada do relato mudou. Comentário vazio tira o comentário.
 */
export async function commentLiveDiaryEntry(params: {
  clinicId: string;
  patientId: string;
  diaryId: string;
  entryId: string;
  comment: string;
  forFamily: boolean;
}): Promise<void> {
  const rows = await listLiveDiaryRows(params.clinicId, params.patientId, params.diaryId);
  const row = rows.find((item) => item.id === params.entryId);
  if (!row) throw new Error("O registro mudou ou não está mais ativo. Recarregue o diário.");
  const fields: Record<string, LiveDiaryFieldValue> = {};
  for (const [key, value] of Object.entries(row.fields ?? {})) {
    if (!(DIARY_COMMENT_KEYS as readonly string[]).includes(key)) fields[key] = value;
  }
  const text = params.comment.trim();
  if (text) {
    fields[DIARY_COMMENT_TEXT_KEY] = text;
    fields[DIARY_COMMENT_FAMILY_KEY] = params.forFamily;
  }
  await createLiveDiaryEntry({
    clinicId: params.clinicId,
    patientId: params.patientId,
    diaryId: params.diaryId,
    entryDate: row.entryDate,
    reportedBy: row.reportedBy as LiveDiaryReporter,
    fields,
    supersedesEntryId: row.id,
  });
}

/** Linhas ativas cruas (para telas com modelo próprio, como crises e cefaleia). */
export async function listLiveDiaryRows(clinicId: string, patientId: string, diaryId: string): Promise<LiveDiaryRow[]> {
  const response = await fetchLive(
    "GET",
    `/api/live/diaries?clinicId=${encodeURIComponent(clinicId)}&patientId=${encodeURIComponent(patientId)}&diaryId=${encodeURIComponent(diaryId)}`,
  );
  const body = (await response.json()) as { data?: unknown };
  return Array.isArray(body?.data) ? (body.data as LiveDiaryRow[]).filter((row) => row?.status === "active") : [];
}

export async function createLiveDiaryEntry(body: LiveDiaryWriteBody): Promise<void> {
  const response = await fetchLive("POST", "/api/live/diaries", body);
  if (!response.ok) throw new Error(await errorMessage(response, "Não foi possível salvar no prontuário."));
}

export async function voidLiveDiaryEntry(clinicId: string, id: string, patientId?: string): Promise<void> {
  const response = await fetchLive("PATCH", "/api/live/diaries", { clinicId, id, action: "void", ...(patientId ? { patientId } : {}) });
  if (!response.ok) throw new Error(await errorMessage(response, "Não foi possível anular o registro."));
}

/** apiRequest lança em status não-2xx; aqui o erro do servidor vira mensagem legível. */
async function fetchLive(method: string, url: string, body?: unknown): Promise<Response> {
  try {
    return await apiRequest(method, url, body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const match = message.match(/^\d{3}: (.*)$/s);
    const text = match ? parseServerError(match[1]) : null;
    throw new Error(text ?? "Serviço do diário indisponível. Nada foi gravado.", { cause: error });
  }
}

function parseServerError(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    return typeof parsed?.error === "string" ? parsed.error : null;
  } catch {
    return null;
  }
}
