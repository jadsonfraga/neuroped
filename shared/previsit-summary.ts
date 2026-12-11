import type { LiveDiaryId, LiveDiaryReporter } from "./live-diaries";
import type { RemoteIntakeFormKind, RemoteIntakeRespondentKind } from "./remote-intake";

/** Prévia operacional; não inclui respostas, observações ou identificação do informante. */
export const PREVISIT_SUMMARY_VIEW = "previsit-summary";
export const PREVISIT_INTAKE_LIMIT = 5;

export interface PendingIntakeMetadata {
  id: string;
  respondentKind: RemoteIntakeRespondentKind;
  formKind: RemoteIntakeFormKind;
  submittedAt: string;
}

export interface LatestDiaryMetadata {
  id: string;
  diaryId: LiveDiaryId;
  entryDate: string;
  reportedBy: LiveDiaryReporter;
  createdAt: string;
}

interface ScopedPrevisitResponse {
  view: typeof PREVISIT_SUMMARY_VIEW;
  clinicId: string;
  patientId: string;
}

export interface PrevisitIntakeSummary extends ScopedPrevisitResponse {
  data: PendingIntakeMetadata[];
  hasMore: boolean;
}

export interface PrevisitDiarySummary extends ScopedPrevisitResponse {
  data: LatestDiaryMetadata | null;
}
