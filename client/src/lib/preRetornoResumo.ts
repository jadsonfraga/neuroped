/**
 * Resumo do pré-retorno preenchido pela família.
 *
 * Decisão do Dr. Jadson (30/12/2026): o resumo só mostra o que a família
 * marcou. Quando ela não marca alerta nem ponto positivo, o resumo diz isso
 * e não completa a lista com frases fixas ("Família engajada.", "Revisar
 * relato." e afins), porque essas frases afirmavam coisas que ninguém
 * relatou. Os avisos de interpretação prudente continuam iguais.
 */
export interface PreRetornoResumoInput {
  paciente: string;
  idade: string;
  ultimaConsulta: string;
  motivo: string;
  evolucao: string;
  sono: string;
  comportamento: string;
  escola: string;
  alimentacao: string;
  comunicacao: string;
  crises: string;
  medicacao: string;
  sintomasTratamento?: string;
  duvida: string;
  prioridade: string;
  observacoes: string;
}

function numbered(items: string[], none: string): string {
  return items.length ? items.map((item, index) => `${index + 1}. ${item}`).join("\n") : `- ${none}`;
}

export function listAlertas(record: PreRetornoResumoInput) {
  const sintomasTratamento = record.sintomasTratamento || "";
  const alertas = [
    record.evolucao === "piorou" ? "Evolução geral relatada como piora." : "",
    record.comportamento === "piorou" || record.comportamento === "oscilando" ? "Oscilação ou piora comportamental relatada." : "",
    record.crises === "aumentou" || record.crises === "mudou padrão" ? "Mudança no padrão de crises relatada." : "",
    record.medicacao.includes("suspendeu") || record.medicacao.includes("mudou") || record.medicacao.includes("efeitos") ? "Há ponto de atenção envolvendo uso de medicação." : "",
    sintomasTratamento.trim() ? "Família descreveu sintomas ou efeitos percebidos durante o tratamento." : "",
  ].filter(Boolean);
  return alertas.slice(0, 3);
}

export function listPositivos(record: PreRetornoResumoInput) {
  const positivos = [
    record.evolucao === "melhorou" ? "Família percebe melhora geral desde a última consulta." : "",
    record.sono === "melhorou" ? "Sono relatado como melhor." : "",
    record.escola === "melhorou" ? "Escola relatada como melhor." : "",
    record.comunicacao === "melhorou" ? "Comunicação relatada como melhor." : "",
  ].filter(Boolean);
  return positivos.slice(0, 3);
}

export function buildResumo(record: PreRetornoResumoInput) {
  const alertas = listAlertas(record);
  const positivos = listPositivos(record);
  return `RESUMO PRÉ-RETORNO\n\nPaciente: ${record.paciente || "Não informado"}\nIdade: ${record.idade || "Não informada"}\nÚltima consulta: ${record.ultimaConsulta || "Não informada"}\nMotivo do retorno: ${record.motivo || "Não informado"}\n\nEvolução geral: ${record.evolucao || "Não informada"}\nSono: ${record.sono || "Não informado"}\nComportamento: ${record.comportamento || "Não informado"}\nEscola: ${record.escola || "Não informada"}\nAlimentação: ${record.alimentacao || "Não informada"}\nComunicação: ${record.comunicacao || "Não informada"}\nCrises, se aplicável: ${record.crises || "Não informado"}\nMedicação: ${record.medicacao || "Não informado"}\nSintomas/efeitos percebidos pela família: ${record.sintomasTratamento || "Não informado"}\n\nDúvida principal da família: ${record.duvida || "Não informada"}\nPrioridade da consulta de hoje: ${record.prioridade || "Não informada"}\n\nPontos de alerta:\n${numbered(alertas, "Nenhum ponto de alerta marcado pela família.")}\n\nPontos positivos:\n${numbered(positivos, "Nenhum ponto positivo marcado pela família.")}\n\nPerguntas estratégicas para o médico:\n1. Qual é a maior preocupação da família hoje?\n2. O que mais atrapalha a rotina em casa, escola ou terapias?\n\nInterpretação prudente:\n- relato familiar pré-consulta;\n- não substitui avaliação médica;\n- não define causalidade de sintomas relatados;\n- não orienta ajuste de dose sem avaliação médica;\n- correlacionar com exame clínico e contexto escolar/terapêutico.\n\nObservações livres:\n${record.observacoes || "- Sem observações adicionais."}`;
}
