/** Orientações operacionais para respostas de risco, independentes do escore da escala. */
export const SCALE_SENTINEL_GUIDANCE = {
  developmental_regression: "Perda de habilidade já adquirida exige avaliação médica sem aguardar o escore. Se começou subitamente ou acompanha alteração de consciência, força, marcha ou respiração, procure atendimento de urgência.",
  self_harm: "Pensamentos de morte, autolesão ou tentativa exigem avaliação de segurança imediata. Se há risco atual, mantenha a pessoa acompanhada e procure o serviço de emergência local; não aguarde o resultado da escala.",
  seizure: "Crise prolongada ou repetida, dificuldade respiratória ou recuperação incompleta exige atendimento de urgência. Se está acontecendo agora, acione o serviço de emergência local.",
  acute_neurological: "Alteração súbita de consciência, força, marcha ou linguagem exige atendimento de urgência. Se está acontecendo agora, acione o serviço de emergência local.",
  severe_aggression: "Agressividade com risco de lesão exige medidas imediatas de proteção para todos os envolvidos e avaliação clínica urgente. Se não há segurança no local, acione o serviço de emergência local.",
  suspected_abuse: "Suspeita de violência, abuso ou negligência exige proteção da criança e avaliação pela rede de saúde e proteção competente. Se há perigo atual, procure atendimento de urgência ou o serviço de emergência local.",
  psychotic_symptoms: "Vozes, visões ou pensamento muito desorganizado exigem avaliação clínica prioritária. Se há risco de lesão, confusão intensa ou mudança súbita, procure atendimento de urgência.",
  respiratory: "Pausas respiratórias ou dificuldade para respirar exigem avaliação médica. Se há dificuldade respiratória atual, alteração de cor ou consciência, acione o serviço de emergência local.",
  nutritional: "Desidratação, recusa alimentar grave ou perda de peso relevante exige avaliação médica prioritária. Se não consegue ingerir líquidos ou há prostração, procure atendimento de urgência.",
} as const;

export type ScaleSentinelRiskType = keyof typeof SCALE_SENTINEL_GUIDANCE;

export function sentinelGuidance(riskType: ScaleSentinelRiskType): string {
  return SCALE_SENTINEL_GUIDANCE[riskType];
}
