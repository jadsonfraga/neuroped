export const SENSORIAL_VERSION = "sensorio-motor-12-23m-v1";
export const SENSORIAL_NATURE = "Atividade exploratória de observação funcional não validada.";
export const SENSORIAL_EXIT = "Sair ou reiniciar descarta o rascunho desta observação. Deseja continuar?";

export const SENSORIAL_ACTIVITIES = [
  {
    id: "buscar",
    name: "Buscar o objeto",
    material: "Um brinquedo grande e familiar e um pano mantido na mão do adulto.",
    younger: "Durante a brincadeira, cubra parte do brinquedo e dê tempo para a criança reagir.",
    older: "Comece cobrindo parte do brinquedo. Se a criança quiser seguir, o adulto pode esconder por um instante o mesmo brinquedo, à vista dela, e anotar essa mudança.",
    focus: "Anote o que fez: olhou, alcançou, afastou o pano, buscou ajuda ou fez outra coisa. Não atribua intenção.",
  },
  {
    id: "imitar",
    name: "Imitar uma ação",
    material: "As mãos do adulto ou um brinquedo grande e macio que a criança já conhece.",
    younger: "Mostre uma ação breve que a criança consiga ver, como bater a mão na mesa, e deixe que ela escolha o que fazer.",
    older: "Mostre uma ação com um objeto familiar, como empurrar um carrinho. Se oferecer outra ação, anote qual foi e se houve nova demonstração.",
    focus: "Descreva se a criança observou, repetiu parte do movimento, fez um gesto diferente ou preferiu não fazer.",
  },
  {
    id: "explorar",
    name: "Explorar um objeto",
    material: "Brinquedo grande, leve e sem peças soltas, com recipiente amplo e estável se houver.",
    younger: "Coloque o brinquedo ao alcance, sem exigir resposta. Deixe a criança explorar e não conduza as mãos dela.",
    older: "Se a criança já estiver interessada, ofereça também um recipiente amplo e observe como ela escolhe explorar. Não exija que coloque o objeto dentro.",
    focus: "Registre ações concretas: virar, tocar, transferir, colocar ou retirar, incluindo quem apresentou ou moveu o material.",
  },
] as const;

export type SensorialActivity = typeof SENSORIAL_ACTIVITIES[number];
export const SENSORIAL_STATUS = {
  recorded: "Descrição registrada",
  "no-response": "Sem resposta observável",
  "no-opportunity": "Sem oportunidade de observar",
  skipped: "Pulado pelo adulto",
  interrupted: "Atividade interrompida",
} as const;

export type SensorialStatus = keyof typeof SENSORIAL_STATUS;
export type SensorialDraft = { observed: string; caregiver: string; support: string; conditions: string };
export type SensorialRecord = SensorialDraft & { activityId: SensorialActivity["id"]; status: SensorialStatus };
export type SensorialOutcome = "finished" | "interrupted";

export const SENSORIAL_FIELDS = [
  { key: "observed", edit: "O que você observou diretamente", review: "Observação direta" },
  { key: "caregiver", edit: "O que o acompanhante relatou", review: "Relato do acompanhante" },
  { key: "support", edit: "Apoio oferecido nesta atividade", review: "Apoio oferecido" },
  { key: "conditions", edit: "Condições ou limites da observação", review: "Condições e limites" },
] as const;

export function sensorialAgeMonths(ageYears: string, extraMonths: string): number | null {
  if (!/^\d{1,2}$/.test(ageYears) || (extraMonths && !/^\d{1,2}$/.test(extraMonths))) return null;
  if (Number(ageYears) === 1 && !extraMonths) return null;
  const months = Number(extraMonths || "0");
  if (months > 11) return null;
  return Number(ageYears) * 12 + months;
}

export function isSensorialObservationAge(ageMonths: number | null): boolean {
  return ageMonths !== null && Number.isInteger(ageMonths) && ageMonths >= 12 && ageMonths <= 23;
}

export function sensorialOutcomeLabel(outcome: SensorialOutcome): string {
  return outcome === "interrupted" ? "Interrompida pelo adulto" : "Encerrada";
}

export function sensorialReview(ageMonths: number, records: SensorialRecord[], outcome: SensorialOutcome): string {
  const lines = [
    `Exploração sensório-motora mediada · ${SENSORIAL_VERSION}`,
    SENSORIAL_NATURE,
    `Consultório · Idade registrada: ${ageMonths} meses · ${sensorialOutcomeLabel(outcome)}`,
  ];
  for (const record of records) {
    const activity = SENSORIAL_ACTIVITIES.find(candidate => candidate.id === record.activityId);
    if (!activity) continue;
    lines.push("", `${activity.name}: ${SENSORIAL_STATUS[record.status]}`);
    for (const field of SENSORIAL_FIELDS) {
      if (record[field.key].trim()) lines.push(`${field.review}: ${record[field.key].trim()}`);
    }
  }
  if (records.length === 0) lines.push("", "Nenhuma atividade foi registrada.");
  return lines.join("\n");
}
