import type { Appointment, OperationsDashboard } from "@shared/operations";

export function canOpenTodayVisit(appointment: Appointment): boolean {
  return Boolean(appointment.patientId)
    && ["confirmed", "checked_in", "in_care", "completed"].includes(appointment.status);
}

export function resolveTodayVisit(
  dashboard: OperationsDashboard | undefined,
  appointmentId: string,
  scope: { clinicId: string | null; userId: string | undefined },
  hintedPatientId: string | null,
): Appointment | null {
  if (!dashboard?.access || !scope.clinicId || !scope.userId
      || dashboard.access.clinicId !== scope.clinicId
      || dashboard.access.actorUserId !== scope.userId
      || dashboard.access.providerUserId !== scope.userId
      || dashboard.access.delegated || !Array.isArray(dashboard.appointments)) return null;
  const matches = dashboard.appointments.filter(a => a.id===appointmentId);
  if (matches.length!==1) return null;
  const a = matches[0];
  return canOpenTodayVisit(a) && a.providerUserId===scope.userId
    && (!hintedPatientId || hintedPatientId===a.patientId) ? a : null;
}
