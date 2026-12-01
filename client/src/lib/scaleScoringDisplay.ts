import type { ScaleEntry } from "@/data/scaleFilter";

/** Metadados legados permanecem no catálogo para auditoria; não são normas clínicas. */
export function getScaleScoringDisplay(
  scale: Pick<ScaleEntry, "licencaUso" | "scoringCutoff">,
): string {
  if (scale.licencaUso === "autoral") {
    return "Registro descritivo por item e domínio. Não há ponto de corte psicométrico validado registrado nesta base; a soma não define normalidade, gravidade ou diagnóstico.";
  }
  return scale.scoringCutoff ?? "";
}
