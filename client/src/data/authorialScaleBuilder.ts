import type { InteractiveScaleDef } from "./interactiveScaleItems";
import type { DomainKey } from "./authorialDomainMeta";
import { DOMAIN_LABELS } from "./authorialDomainMeta";
import { AUTHORIAL_DOMAIN_BANK_1 } from "./authorialDomainBank1";
import { AUTHORIAL_DOMAIN_BANK_2 } from "./authorialDomainBank2";
import { AUTHORIAL_DOMAIN_BANK_3 } from "./authorialDomainBank3";
import type { ScaleSentinelRiskType } from "@/lib/scaleSentinelGuidance";

const DOMAIN_BANK: Record<DomainKey, readonly string[]> = {
  ...AUTHORIAL_DOMAIN_BANK_1,
  ...AUTHORIAL_DOMAIN_BANK_2,
  ...AUTHORIAL_DOMAIN_BANK_3,
};

const SENTINEL_ITEMS: ReadonlyArray<{ text: string; riskType: ScaleSentinelRiskType }> = [
  { text: "Há perda de habilidades previamente adquiridas.", riskType: "developmental_regression" },
  { text: "Há fala de morte, desejo de desaparecer ou ideação autolesiva.", riskType: "self_harm" },
  { text: "Há automutilação, tentativa de suicídio ou risco imediato.", riskType: "self_harm" },
  { text: "Há crise convulsiva prolongada, repetida ou com dificuldade respiratória.", riskType: "seizure" },
  { text: "Há alteração aguda de consciência, força, marcha ou linguagem.", riskType: "acute_neurological" },
  { text: "Há agressividade grave com risco para si ou terceiros.", riskType: "severe_aggression" },
  { text: "Há suspeita de abuso, violência, negligência ou ambiente inseguro.", riskType: "suspected_abuse" },
  { text: "Há relato de vozes, visões ou pensamento muito desorganizado.", riskType: "psychotic_symptoms" },
  { text: "Há ronco com pausas respiratórias e sonolência importante.", riskType: "respiratory" },
  { text: "Há recusa alimentar grave, desidratação ou perda de peso relevante.", riskType: "nutritional" },
];

export const AUTHORIAL_BANDS: InteractiveScaleDef["bands"] = [
  { minPct: 0, classification: "Registro descritivo", color: "amber", description: "Leia os itens e domínios individualmente, em conjunto com história, contexto e observação clínica. A soma não estabelece gravidade ou diagnóstico." },
];

const LABELS = ["0 — ausente/esperado", "1 — leve/ocasional", "2 — moderado/frequente", "3 — intenso ou com prejuízo importante"];

export function buildScale(id: string, domains: DomainKey[], itemsPerDomain: number): InteractiveScaleDef {
  const totalItems = domains.length * itemsPerDomain;
  return {
    instruction: "Pontue cada item nos últimos 30 dias: 0 ausente/esperado; 1 leve ou ocasional; 2 moderado ou frequente; 3 intenso, persistente ou com prejuízo funcional importante.",
    infoBox: `Versão operacional harmonizada no app para ${id}. Instrumento autoral experimental do Dr. Jadson Fraga, sem validação psicométrica publicada. Triagem/monitorização; não estabelece diagnóstico isolado. Red flags exigem avaliação independente do escore total.`,
    labels: LABELS,
    optionPoints: [0, 1, 2, 3],
    scoreDirection: "higher_worse",
    instrumentVersion: "authorial-descriptive-v2",
    descriptiveDomainSummary: true,
    totalLabel: `${id} — registro descritivo (0–${totalItems * 3})`,
    bands: [...AUTHORIAL_BANDS],
    domains: domains.map((key) => ({ name: DOMAIN_LABELS[key], items: DOMAIN_BANK[key].slice(0, itemsPerDomain).map((text) => ({ text })) })),
  };
}

export function buildWithSentinels(id: string, core: DomainKey[], coreItems: number, sentinelCount: number): InteractiveScaleDef {
  const def = buildScale(id, core, coreItems);
  def.domains.push({
    name: "Itens sentinela de gravidade",
    items: SENTINEL_ITEMS.slice(0, sentinelCount).map(({ text, riskType }) => ({
      text,
      emoji: "⚠️",
      sentinel: { positiveOptionIndexes: [1, 2, 3], label: text, riskType },
    })),
  });
  const n = core.length * coreItems + sentinelCount;
  def.totalLabel = `${id} — registro descritivo (0–${n * 3}); sentinelas exigem leitura independente`;
  return def;
}
