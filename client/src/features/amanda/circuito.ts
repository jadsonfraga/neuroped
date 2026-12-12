import type { AmandaPlan, AmandaStep } from "./plan";

export const CIRCUIT_FLAG = "amanda_circuito_60";
const labels = {
  linguagem: "Linguagem",
  social: "Interação social",
  cognicao: "Cognição e conhecimento",
  "motor-grosso": "Motricidade grossa",
  "motor-fino": "Motricidade fina",
} as const;
type CircuitDomain = keyof typeof labels;
type Station = { index: number; title: string; source: string; minutes: number };

const fineScreen = new Set(["Minha marca no tablet", "Um risco de referência", "Reto ou ondulado"]);

function circuitDomain(step: AmandaStep): CircuitDomain | undefined {
  if (step.domain === "interacao") return "social";
  if (step.domain === "linguagem") return "linguagem";
  if (step.domain === "visual" || step.domain === "raciocinio" || step.domain === "aprendizagem") return "cognicao";
  if (step.domain !== "motor" || step.source !== "Só tablet" || !step.card) return undefined;
  if (fineScreen.has(step.card.title)) return "motor-fino";
  if (step.card.title === "Pés no campo de visão") return "motor-grosso";
  return undefined;
}

/** Projeta a composição já existente; não reclassifica resultados nem atribui domínio pelo slot. */
export function circuitCoverage(plan: Pick<AmandaPlan, "steps" | "minutes">) {
  const domains = (Object.keys(labels) as CircuitDomain[]).map(id => ({ id, label: labels[id], stations: [] as Station[] }));
  const unclassified: Station[] = [];
  plan.steps.forEach((step, index) => {
    const entry = { index, title: step.title, source: step.source, minutes: step.minutes };
    const group = domains.find(item => item.id === circuitDomain(step));
    (group?.stations ?? unclassified).push(entry);
  });
  return { domains, unclassified, plannedMinutes: plan.minutes };
}

/** Só a resposta explicitamente ativada para a clínica corrente abre o painel. */
export function circuitAuthorized(payload: unknown, clinicId: string | null): boolean {
  if (!clinicId || !payload || typeof payload !== "object") return false;
  const body = payload as { clinicId?: unknown; features?: unknown };
  if (body.clinicId !== clinicId || !Array.isArray(body.features)) return false;
  const matches = body.features.filter(
    (feature): feature is Record<string, unknown> => !!feature && typeof feature === "object" && feature.key === CIRCUIT_FLAG,
  );
  return matches.length === 1 && matches[0].enabled === true && matches[0].source === "clinic";
}
