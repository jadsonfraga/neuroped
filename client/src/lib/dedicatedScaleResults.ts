/** Somas descritivas; SNAP-IV não recebe corte nem classificação aqui. */
export function snapRawTotals(answers: Record<number, number>) {
  const sum = (first: number, end: number) => Array.from({ length: end - first }, (_, offset) => answers[first + offset] ?? 0)
    .reduce((total, answer) => total + answer, 0);
  const inattention = sum(0, 9);
  const hyperactivity = sum(9, 18);
  return { inattention, hyperactivity, total: inattention + hyperactivity };
}

/** Regra já usada pelo GAD-7 Pediátrico; exibição local, sem escrita clínica. */
export function gad7Score(answers: Record<string, number>) {
  const total = [0, 1, 2, 3, 4, 5, 6].reduce((sum, index) => sum + (answers[`0-${index}`] ?? 0), 0);
  const classification = total <= 4 ? "Ansiedade Mínima" : total <= 9 ? "Ansiedade Leve"
    : total <= 14 ? "Ansiedade Moderada" : "Ansiedade Grave";
  const color = total <= 4 ? "emerald" : total <= 9 ? "blue" : total <= 14 ? "amber" : "red";
  const description = total <= 4
    ? "Pontuação mínima. Sem indicativo de transtorno ansioso significativo pela triagem GAD-7. Monitorização em consultas de rotina é suficiente."
    : total <= 9
      ? "Pontuação na faixa leve. Observar evolução clínica. Estratégias psicoeducativas e de manejo do estresse podem ser indicadas."
      : total <= 14
        ? "Pontuação sugestiva de ansiedade moderada. Recomenda-se avaliação clínica detalhada e consideração de intervenção psicoterapêutica."
        : "Pontuação na faixa grave. Indicado encaminhamento para avaliação especializada e possível intervenção terapêutica intensiva (psicoterapia e/ou farmacoterapia).";
  return {
    total,
    totalLabel: "Pontuação Total GAD-7 (máx. 21)",
    classification,
    color,
    description,
    domainResults: [{ domain: "Ansiedade Generalizada", score: total, classification, color }],
  };
}
