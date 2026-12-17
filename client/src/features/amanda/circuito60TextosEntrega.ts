/**
 * Textos compartilháveis do Circuito Amanda 60 (lacunas 5 e 19 da matriz de
 * 16/12/2026), atrás de VITE_CIRCUITO_COMPARTILHAVEL (desligada por padrão).
 *
 * - Versão para a família, em linguagem simples (lacuna 19).
 * - Resumo para outros profissionais que acompanham a criança (lacuna 5).
 *
 * Os dois só nascem DEPOIS que o médico aprova a revisão de uma página, e
 * derivam dos mesmos registros que ela mostra: nada de escore, corte,
 * classificação, diagnóstico ou conclusão automática. Cada texto segue o
 * fluxo rascunho → revisão → aprovação → liberação manual (consultaProsa),
 * com o hash amarrando a aprovação ao texto exato. Liberar não envia nada: só
 * destrava copiar/baixar para o médico entregar. Nada é guardado no servidor.
 */
import { buildDomainMap, renderDoctorReviewText, type CircuitoSession } from "./circuito60";
import { hashTexto } from "@/lib/consultaProsa";

/** Flag desligada por padrão; só "1"/"true" ligam. */
export function circuitoCompartilhavelEnabled(value: unknown): boolean {
  return value === "1" || value === "true";
}

/** Aprovação da revisão de uma página, presa ao texto exato que o médico leu. */
export interface DoctorReviewApproval {
  hash: string;
  quem: string;
  quando: string;
}

export function approveDoctorReview(session: CircuitoSession, quem: string, quando: string): DoctorReviewApproval {
  return { hash: hashTexto(renderDoctorReviewText(session)), quem, quando };
}

/** Qualquer mudança nos registros depois da aprovação invalida a aprovação. */
export function doctorReviewApprovalValid(session: CircuitoSession, approval: DoctorReviewApproval | null): boolean {
  return approval !== null && approval.hash === hashTexto(renderDoctorReviewText(session));
}

const SUPPORT_PLAIN: Record<string, string> = {
  "Demonstrou com apoio verbal": "com uma dica falada",
  "Demonstrou com modelo ou gesto": "depois de ver como fazer",
  "Demonstrou com ajuda física": "com a nossa ajuda nas mãos",
};

function list(items: string[]): string {
  return items.join("; ");
}

/**
 * Linguagem simples para os pais. Mostra o que a criança fez (sozinha e com
 * ajuda) e o que ainda vamos observar, sem "não conseguiu", sem notas e sem
 * comparação com outras crianças.
 */
export function renderFamilyVersionText(session: CircuitoSession): string {
  const lines: string[] = [
    "O que vimos na consulta de hoje",
    "",
    "Este resumo conta o que a criança mostrou durante as brincadeiras e atividades da consulta. Ele descreve um único dia: não é uma avaliação completa e não dá nota.",
  ];
  for (const entry of buildDomainMap(session)) {
    const solo = entry.demonstrated.filter((d) => d.outcome === "Demonstrou espontaneamente").map((d) => d.title);
    const helped = entry.demonstrated
      .filter((d) => d.outcome !== "Demonstrou espontaneamente")
      .map((d) => `${d.title} (${SUPPORT_PLAIN[d.outcome] ?? "com ajuda"})`);
    const later = [
      ...entry.notDemonstrated.map((d) => d.title),
      ...entry.noOpportunity.map((d) => d.title),
      ...entry.presentedNoRecord,
      ...entry.visitedNoRecord,
      ...entry.notVisited,
    ];
    if (!solo.length && !helped.length && !later.length && !entry.refused.length) continue;
    lines.push("", `${entry.label}:`);
    if (solo.length) lines.push(`- Fez sozinha: ${list(solo)}.`);
    if (helped.length) lines.push(`- Fez com ajuda: ${list(helped)}.`);
    if (entry.refused.length) lines.push(`- Preferiu não fazer hoje, e respeitamos: ${list(entry.refused)}.`);
    if (later.length) lines.push(`- Vamos observar de novo em outro momento: ${list(later)}.`);
  }
  lines.push(
    "",
    "Um dia de consulta mostra só uma parte do que a criança sabe fazer. Se em casa vocês virem algo diferente, anotem e tragam para a próxima consulta.",
    "Texto revisado e liberado pelo médico responsável.",
  );
  return lines.join("\n");
}

/**
 * Resumo neutro para outros profissionais (escola, terapeutas): mesmos
 * registros da revisão de uma página, sem dados identificadores (o médico
 * acrescenta o que precisar antes de aprovar) e sem conclusão.
 */
export function renderProfessionalSummaryText(session: CircuitoSession): string {
  const lines: string[] = [
    `Resumo de observação estruturada — faixa ${session.route.band}`,
    "Registro de uma sessão do Circuito Amanda 60, roteiro observacional autoral não validado. Não é teste padronizado, não dá nota e não substitui a avaliação médica.",
  ];
  for (const entry of buildDomainMap(session)) {
    const solo = entry.demonstrated.filter((d) => d.outcome === "Demonstrou espontaneamente").map((d) => d.title);
    const helped = entry.demonstrated
      .filter((d) => d.outcome !== "Demonstrou espontaneamente")
      .map((d) => `${d.title} (${d.outcome.replace(/^Demonstrou /, "").toLowerCase()})`);
    const notShown = entry.notDemonstrated.map((d) => d.title);
    const notObserved = [
      ...entry.noOpportunity.map((d) => `${d.title} — ${d.reason}`),
      ...entry.presentedNoRecord,
      ...entry.visitedNoRecord,
      ...entry.notVisited,
    ];
    if (!solo.length && !helped.length && !notShown.length && !notObserved.length && !entry.refused.length) continue;
    lines.push("", `${entry.label}`);
    if (solo.length) lines.push(`  Realizou de forma espontânea: ${list(solo)}.`);
    if (helped.length) lines.push(`  Realizou com apoio: ${list(helped)}.`);
    if (notShown.length) lines.push(`  Não realizou nesta oportunidade: ${list(notShown)}.`);
    if (entry.refused.length) lines.push(`  Recusou: ${list(entry.refused)}.`);
    if (notObserved.length) lines.push(`  Sem observação nesta sessão: ${list(notObserved)}.`);
  }
  lines.push(
    "",
    "Ausência de registro não é ausência de habilidade. Interpretação clínica pelo médico responsável.",
    "Resumo revisado e liberado pelo médico responsável.",
  );
  return lines.join("\n");
}
