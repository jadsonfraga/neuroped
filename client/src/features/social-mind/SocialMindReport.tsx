import { Link } from "wouter";
import { ClinicalReport } from "@/components/ClinicalReport";
import { SaveToPatient } from "@/components/SaveToPatient";
import { useAuth } from "@/contexts/AuthContext";
import { useClinic } from "@/contexts/ClinicContext";
import { roleHasPermission } from "@shared/permissions";
import { SOCIAL_MIND_VERSION } from "@shared/social-mind-contract";
import type { AssessmentEntry, PatientProfile } from "./taskTypes";
import { buildSocialMindRows, socialMindDescription, socialMindRecordTitle } from "./reportRows";

export function SocialMindReport({ months, entries, patientId, profile, applicationDate, savedPatientId, onSaved, onSavePending, pragmaticsOnly = false }: {
  pragmaticsOnly?: boolean;
  months: number;
  entries: readonly AssessmentEntry[];
  patientId?: string;
  profile?: PatientProfile;
  applicationDate: Date;
  savedPatientId?: string;
  onSaved?: (patientId: string) => void;
  onSavePending?: (pending: boolean) => void;
}) {
  const { isAuthenticated, accessMode } = useAuth();
  const { activeClinic, activeClinicId } = useClinic();
  const canSave = isAuthenticated && accessMode === "remote" && activeClinic?.status === "active" &&
    activeClinic.id === activeClinicId && roleHasPermission(activeClinic.role, "clinical.write");
  if (entries.length === 0) return null;

  const items = buildSocialMindRows(months, entries, profile, pragmaticsOnly);
  const recordTitle = socialMindRecordTitle(pragmaticsOnly);
  const patientAge = `${months} meses completos`;
  const storedRows = items.map(({ id, question, answer }, itemPosition) => ({
    itemId: id, itemPosition, value: { question, answer },
  }));
  const exceedsAssessmentLimit = new TextEncoder().encode(JSON.stringify(storedRows)).byteLength > 100_000;
  return (
    <section className="space-y-4" data-testid="social-mind-record">
      <ClinicalReport
        scaleName={recordTitle}
        scaleFullName={`${SOCIAL_MIND_VERSION} · ${socialMindDescription}`}
        patientAge={patientAge}
        applicationDate={applicationDate}
        items={items}
        localExportOnly
      />
      {savedPatientId && <div className="space-y-1 rounded-xl border border-border p-4" role="status">
        <p>Respostas salvas com sucesso!</p>
        <Link className="text-sm font-semibold underline" href={`/paciente/${encodeURIComponent(savedPatientId)}`}>Abrir prontuário do registro</Link>
      </div>}
      {canSave && !savedPatientId && exceedsAssessmentLimit && (
        <p role="alert" className="text-sm text-destructive">O registro excede o limite do prontuário. Exporte o relatório integral antes de revisar as anotações.</p>
      )}
      {canSave && !savedPatientId && !exceedsAssessmentLimit && (
        <SaveToPatient
          scaleName={recordTitle}
          instrumentVersion={SOCIAL_MIND_VERSION}
          patientAge={patientAge}
          applicationDate={applicationDate}
          responses={items}
          responseItemIds={items.map(item => item.id)}
          lockedPatientId={patientId}
          existingPatientsOnly
          observational
          onSaved={onSaved}
          onSavePending={onSavePending}
        />
      )}
      {!canSave && !savedPatientId && <p className="text-sm text-muted-foreground">Para salvar, entre na clínica com permissão de escrita no prontuário.</p>}
    </section>
  );
}
