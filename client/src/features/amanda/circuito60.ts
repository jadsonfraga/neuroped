import type { AmandaObservation } from "./observation";
import type { AmandaPlan, AmandaStep } from "./plan";

export const circuitDomains = ["Linguagem", "Interação social", "Cognição/conhecimento", "Motricidade grossa", "Motricidade fina"] as const;
export type CircuitDomain = typeof circuitDomains[number];
export const circuitEnabled = import.meta.env?.VITE_CIRCUITO_AMANDA_60 === "true";
export const clinicalPending = "aguardando decisão clínica do Dr. Jadson" as const;

/** Etiqueta de leitura da atividade de origem. Não reclassifica o instrumento de origem. */
export function circuitDomainOf(step: AmandaStep): CircuitDomain | null {
  if (step.source === "Observação Motora") return "Motricidade grossa";
  // "draw" permite desenhar uma resposta, mas não aprova uma observação de motricidade fina.
  if (step.domain === "linguagem") return "Linguagem";
  if (step.domain === "interacao") return "Interação social";
  if (step.domain === "raciocinio" || step.domain === "aprendizagem") return "Cognição/conhecimento";
  return null;
}

export function circuitMatrix(plan: AmandaPlan) {
  return circuitDomains.map(domain => {
    const activities = plan.steps.filter(step => circuitDomainOf(step) === domain).map(step => ({
      id: step.id, title: step.title, source: step.source, minutes: step.minutes,
      material: step.setup, script: step.prompt, observable: step.observe, stop: step.limit,
    }));
    return { domain, activities, status: activities.length ? "atividade existente · revisão clínica pendente" as const : clinicalPending };
  });
}

/** Mapa apenas em memória; a revisão médica é necessária antes de qualquer exportação. */
export function circuitReview(plan: AmandaPlan, records: Readonly<Record<string, AmandaObservation>>) {
  return {
    band: plan.band,
    months: plan.months,
    disclaimer: "Roteiro observacional experimental, sem escore, norma, classificação ou diagnóstico. Ausência de oportunidade não indica ausência de habilidade.",
    entries: plan.steps.map(step => {
      const record = records[step.id];
      return { id: step.id, domain: circuitDomainOf(step), title: step.title, source: step.source,
        outcome: record?.outcome || "Etapa não alcançada", support: record?.support || "Não registrado",
        note: record?.note || "", retry: record?.retry ?? null };
    }),
    gaps: circuitMatrix(plan).filter(row => row.status === clinicalPending).map(row => row.domain),
  };
}
