/**
 * Texto do registro das tarefas cronometradas aplicadas no Cogteste.
 *
 * Copia para o prontuário as mesmas medidas que a tela de resultado mostra
 * (acertos, erros, tempos, variabilidade, critérios automáticos de
 * execução). Não calcula escore padronizado, percentil, ponto de corte,
 * índice de risco nem interpretação: o registro é triagem descritiva para
 * revisão do médico.
 */
import { buildToolReportItems, type ToolReportSection } from "@/lib/toolReportProntuario";
import type { ScaleResponseItem } from "@/lib/scaleResponseReport";
import type { CognitiveSession } from "./types";

export const TIMED_TASK_REPORT_VERSION = "cogteste-cronometrado-v1";

export const TIMED_TASK_NOTICE =
  "Tarefa cognitiva cronometrada do NeuroPed, de triagem e apoio à observação. " +
  "Sem norma validada: não gera escore padronizado, percentil, ponto de corte, índice de risco nem diagnóstico. " +
  "Os tempos dependem do aparelho, da colaboração e das condições da aplicação. A interpretação clínica é do médico.";

export interface TimedTaskMeta {
  id: string;
  name: string;
  domain: string;
  ageLabel: string;
}

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const ms = (x: number | null) => (x === null ? "sem dado" : `${x} ms`);

function ageText(ageMonths: number | null | undefined): string {
  if (ageMonths === null || ageMonths === undefined || !Number.isFinite(ageMonths)) {
    return "Idade na aplicação: sem data de nascimento no cadastro";
  }
  const years = Math.floor(ageMonths / 12);
  const months = ageMonths % 12;
  return `Idade na aplicação: ${years} ano(s) e ${months} mês(es)`;
}

export function timedTaskReportSections(
  session: CognitiveSession,
  meta: TimedTaskMeta,
  ageMonths?: number | null,
): ToolReportSection[] {
  const s = session.stats;
  const taskLines = [
    `Tarefa: ${meta.name}`,
    `Domínio descrito: ${meta.domain}`,
    `Faixa programada: ${meta.ageLabel}`,
    ageText(ageMonths),
    `Início: ${session.startedAtIso || "sem registro"}`,
    `Semente da sequência: ${session.seed}`,
    `Versão do registro: ${TIMED_TASK_REPORT_VERSION}`,
  ];
  const customLines = (session.customSummary ?? []).map((c) => `${c.label}: ${c.value}${c.hint ? ` (${c.hint})` : ""}`);
  const measureLines = session.descriptiveOnly ? customLines : [
    `Ensaios avaliados: ${s.nTrials}`,
    `Acurácia: ${pct(s.accuracy)}`,
    `Omissões: ${pct(s.omissionRate)}`,
    `Comissões: ${pct(s.commissionRate)}`,
    `Antecipações (resposta abaixo de 150 ms): ${pct(s.anticipationRate)}`,
    `Tempo de reação médio: ${ms(s.meanRt)} (mediana ${ms(s.medianRt)})`,
    `Desvio padrão do tempo de reação: ${ms(s.sdRt)}${s.cvRt !== null ? ` (coeficiente de variação ${(s.cvRt * 100).toFixed(1)}%)` : ""}`,
    `Tempo de reação mínimo e máximo: ${ms(s.minRt)} e ${ms(s.maxRt)}`,
    `Diferença entre o último e o primeiro bloco: ${s.fatigueDeltaMs === null ? "sem dado" : `${s.fatigueDeltaMs > 0 ? "+" : ""}${s.fatigueDeltaMs} ms`}`,
    ...s.blockMeans.map((b) => `Bloco ${b.block + 1}: ${ms(b.meanRt)} · acurácia ${pct(b.accuracy)}`),
    ...Object.entries(s.byTag).map(([tag, v]) => `Condição ${tag}: ${v.n} ensaio(s), ${ms(v.meanRt)} · acurácia ${pct(v.accuracy)}`),
    ...customLines,
  ];
  const validityText = session.validity.valid
    ? "Critérios automáticos de execução atendidos (engajamento e padrão de resposta). Isso não é validade psicométrica."
    : ["Critérios automáticos de execução não atendidos:", ...session.validity.issues.map((i) => `- ${i}`)].join("\n");
  return [
    { label: "Natureza do registro", text: TIMED_TASK_NOTICE },
    { label: "Tarefa e aplicação", text: taskLines.join("\n") },
    { label: "Medidas descritivas", text: measureLines.join("\n") },
    { label: "Execução", text: validityText },
  ];
}

export function buildTimedTaskReportItems(
  session: CognitiveSession,
  meta: TimedTaskMeta,
  ageMonths?: number | null,
): ScaleResponseItem[] {
  return buildToolReportItems(timedTaskReportSections(session, meta, ageMonths));
}
