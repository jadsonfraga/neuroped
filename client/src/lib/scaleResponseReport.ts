import { escapeHtml } from "./htmlEscape";
import { formatClinicalDateTime, formatClinicalLongDate } from "./clinicalDate";

/**
 * Natureza da linha no registro. Opcional e só declarada pela escala que a
 * conhece: sem `kind`, toda linha é uma resposta e o registro sai idêntico ao
 * de antes. "not_applied" fica fora da contagem e é rotulado como não
 * aplicado; "context" (natureza, versão, idade) não é item e também fica fora.
 */
export type ScaleResponseItemKind = "answer" | "not_applied" | "context";

export interface ScaleResponseItem {
  question: string;
  answer: string;
  kind?: ScaleResponseItemKind;
}

const ITEM_KINDS: ReadonlySet<string> = new Set(["answer", "not_applied", "context"]);

export interface ScaleResponseCounts {
  answered: number;
  notApplied: number;
  context: number;
}

export function scaleResponseCounts(items: ReadonlyArray<{ kind?: ScaleResponseItemKind }> = []): ScaleResponseCounts {
  const counts: ScaleResponseCounts = { answered: 0, notApplied: 0, context: 0 };
  for (const item of items) {
    if (item.kind === "not_applied") counts.notApplied += 1;
    else if (item.kind === "context") counts.context += 1;
    else counts.answered += 1;
  }
  return counts;
}

function itemsWord(n: number): string {
  return n === 1 ? "item registrado" : "itens registrados";
}

/** Rótulo da contagem: "N itens registrados" e, quando houver, "· M não aplicados". */
export function scaleResponseCountLabel(items: ReadonlyArray<{ kind?: ScaleResponseItemKind }> = []): string {
  const { answered, notApplied } = scaleResponseCounts(items);
  const base = `${answered} ${itemsWord(answered)}`;
  return notApplied > 0 ? `${base} · ${notApplied} ${notApplied === 1 ? "não aplicado" : "não aplicados"}` : base;
}

/** Rótulo do campo conforme a natureza da linha (tela, texto e PDF). */
export function scaleResponseAnswerLabel(kind: ScaleResponseItemKind | undefined): string {
  if (kind === "not_applied") return "Situação";
  if (kind === "context") return "Informação";
  return "Resposta";
}

/** Texto da linha: um item não aplicado sempre se declara como tal, sem repetir o rótulo. */
export function scaleResponseAnswerText(item: { answer: string; kind?: ScaleResponseItemKind }): string {
  const answer = clean(item.answer, "Não respondida");
  if (item.kind === "not_applied" && !/^(registro:\s*)?n[ãa]o aplicad/i.test(answer)) return `Não aplicado — ${answer}`;
  return answer;
}

export interface ScaleResponseReport {
  scaleName: string;
  scaleFullName?: string;
  patientAge?: string;
  /** Instante em que a aplicação foi concluída, não o instante da exportação. */
  applicationDate?: string | Date;
  items: ScaleResponseItem[];
  /** Cabeçalho padrão de sessão (opcional): início, quem conduziu e onde parou. */
  session?: ScaleSessionInfo;
}

export interface ScaleSessionInfo {
  startedAt?: string | Date;
  conductedBy?: string;
  /** Oportunidades registradas e previstas; não é pontuação. */
  completed?: number;
  planned?: number;
}

function validDate(value: string | Date | undefined): Date | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isFinite(date.getTime()) ? date : null;
}

function hourMinute(date: Date): string {
  return formatClinicalDateTime(date).match(/\d{2}:\d{2}/)?.[0] ?? "";
}

/** Linhas do cabeçalho de sessão, na ordem fixa; vazio quando a escala não informa sessão. */
export function sessionHeaderLines(
  session: ScaleSessionInfo | undefined,
  applicationDate: string | Date,
): string[] {
  if (!session) return [];
  const lines: string[] = [];
  const start = validDate(session.startedAt);
  const end = validDate(applicationDate);
  if (start) lines.push(`Início: ${hourMinute(start)}`);
  if (start && end && end.getTime() >= start.getTime()) {
    const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
    lines.push(`Duração: ${minutes < 1 ? "menos de 1 minuto" : `${minutes} min`}`);
  }
  lines.push(`Conduzido por: ${clean(session.conductedBy, "Não informado")}`);
  const planned = Number.isInteger(session.planned) && (session.planned as number) > 0 ? (session.planned as number) : null;
  const completed = Number.isInteger(session.completed) && (session.completed as number) >= 0 ? (session.completed as number) : null;
  if (planned !== null && completed !== null) {
    lines.push(completed >= planned
      ? `Situação: concluída (${planned} de ${planned})`
      : `Situação: encerrada antes do fim, parou em ${completed} de ${planned}`);
  }
  return lines;
}

const ANALYSIS_SECTION =
  /(?:pontua(?:c|ç)[aã]o|escore|score|classifica(?:c|ç)[aã]o|interpreta(?:c|ç)[aã]o|s[ií]ntese|resultado geral|desempenho|percentual|n[ií]vel global)/i;

function clean(value: unknown, fallback: string): string {
  const text = String(value ?? "").trim();
  return text || fallback;
}

/**
 * O registro integral é uma transcrição literal da alternativa selecionada.
 * Não removemos prefixos, sufixos, códigos ou números do rótulo: qualquer
 * transformação aqui faria a tela/PDF divergir do que a família marcou.
 */
export function formatScaleResponseAnswer(value: unknown): string {
  return clean(value, "Não respondida");
}

export function responseItemsFromLegacySections(
  sections: Array<{ title: string; content: string }> = [],
): ScaleResponseItem[] {
  return sections
    .filter((section) => !ANALYSIS_SECTION.test(section.title))
    .map((section) => ({
      question: clean(section.title, "Item"),
      answer: formatScaleResponseAnswer(section.content),
    }));
}

export function normalizeScaleResponseItems(
  items: Array<{ question: string; answer: string; kind?: ScaleResponseItemKind }> = [],
): ScaleResponseItem[] {
  return items.map((item, index) => {
    const normalized: ScaleResponseItem = {
      question: clean(item.question, `Pergunta ${index + 1}`),
      // O relatório deve repetir exatamente o rótulo selecionado, inclusive
      // códigos/prefixos que façam parte da opção original.
      answer: clean(item.answer, "Não respondida"),
    };
    // Só carrega a natureza quando a escala a declarou: as demais seguem iguais.
    if (item.kind && ITEM_KINDS.has(item.kind) && item.kind !== "answer") normalized.kind = item.kind;
    return normalized;
  });
}

export function formatScaleResponseDate(date = new Date()): string {
  return formatClinicalLongDate(date);
}

export function formatScaleResponseDateTime(
  date: string | Date = new Date(),
): string {
  const value = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(value.getTime())) return "Data não informada";
  const dateLabel = formatClinicalLongDate(value);
  const timeLabel = formatClinicalDateTime(value).match(/\d{2}:\d{2}:\d{2}/)?.[0];
  return timeLabel ? `${dateLabel} às ${timeLabel}` : dateLabel;
}

export function buildScaleResponseText(
  report: ScaleResponseReport,
  date = new Date(),
): string {
  const items = normalizeScaleResponseItems(report.items);
  const applicationDate = report.applicationDate ?? date;
  let text = "REGISTRO INTEGRAL DE RESPOSTAS\n";
  text += `Escala: ${report.scaleName}${report.scaleFullName ? ` (${report.scaleFullName})` : ""}\n`;
  text += `Data da aplicação: ${formatScaleResponseDateTime(applicationDate)}\n`;
  if (report.patientAge) text += `Faixa etária: ${report.patientAge}\n`;
  for (const line of sessionHeaderLines(report.session, applicationDate)) text += `${line}\n`;
  const counts = scaleResponseCounts(items);
  text += `Itens registrados: ${counts.answered}${counts.notApplied ? ` (não aplicados nesta sessão: ${counts.notApplied})` : ""}\n\n`;
  text += "PERGUNTAS E RESPOSTAS\n\n";

  items.forEach((item, index) => {
    text += `${index + 1}. ${item.question}\n`;
    text += `   ${scaleResponseAnswerLabel(item.kind)}: ${scaleResponseAnswerText(item)}\n\n`;
  });

  text += "Registro descritivo para revisão do profissional responsável.\n";
  return text;
}

export function buildScaleResponsePrintHtml(
  report: ScaleResponseReport,
  professional: {
    name: string;
    specialty: string;
    registry: string;
    service: string;
  },
  date = new Date(),
): string {
  const items = normalizeScaleResponseItems(report.items);
  const applicationDate = report.applicationDate ?? date;
  const dateLabel = formatScaleResponseDateTime(applicationDate);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Respostas — ${escapeHtml(report.scaleName)}</title>
  <style>
    @page { margin: 1.7cm; size: A4; }
    :root { --doc-ink: #172033; --doc-accent: #243a62; --doc-muted: #526079; --doc-inverse: #fff; --doc-rule: #dce2ec; --doc-zebra: #f6f8fb; --doc-number: #667085; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Arial, Helvetica, sans-serif; font-size: 10pt; line-height: 1.45; color: var(--doc-ink); }
    .header { display: flex; justify-content: space-between; gap: 20px; border-bottom: 3px solid var(--doc-accent); padding-bottom: 12px; margin-bottom: 18px; }
    .brand { font-size: 15pt; font-weight: 700; color: var(--doc-accent); }
    .meta { margin-top: 3px; color: var(--doc-muted); font-size: 8.5pt; }
    .scale { max-width: 48%; text-align: right; font-weight: 700; }
    h1 { margin: 0 0 4px; color: var(--doc-accent); font-size: 13pt; text-transform: uppercase; letter-spacing: .4px; }
    .summary { margin: 0 0 16px; color: var(--doc-muted); font-size: 9pt; }
    table { width: 100%; border-collapse: collapse; table-layout: fixed; }
    th { padding: 7px 8px; background: var(--doc-accent); color: var(--doc-inverse); text-align: left; font-size: 8.5pt; }
    td { padding: 8px; border-bottom: 1px solid var(--doc-rule); vertical-align: top; overflow-wrap: anywhere; }
    tr:nth-child(even) td { background: var(--doc-zebra); }
    .number { width: 7%; text-align: center; color: var(--doc-number); }
    .question { width: 58%; }
    .answer { width: 35%; font-weight: 700; color: var(--doc-accent); }
    .answer.not_applied, .answer.context { font-weight: 400; color: var(--doc-muted); }
    .footer { margin-top: 24px; border-top: 2px solid var(--doc-accent); padding-top: 10px; display: flex; justify-content: space-between; gap: 16px; color: var(--doc-muted); font-size: 8pt; }
    tr { break-inside: avoid; }
  </style>
</head>
<body>
  <header class="header">
    <div>
      <div class="brand">${escapeHtml(professional.name)}</div>
      <div class="meta">${escapeHtml(professional.specialty)} · ${escapeHtml(professional.registry)}</div>
    </div>
    <div class="scale">
      ${escapeHtml(report.scaleName)}${report.scaleFullName ? `<div class="meta">${escapeHtml(report.scaleFullName)}</div>` : ""}
      <div class="meta">${dateLabel}</div>
      ${report.patientAge ? `<div class="meta">Faixa etária: ${escapeHtml(report.patientAge)}</div>` : ""}
      ${sessionHeaderLines(report.session, applicationDate).map((line) => `<div class="meta">${escapeHtml(line)}</div>`).join("")}
    </div>
  </header>

  <main>
    <h1>Registro integral de respostas</h1>
    <p class="summary">${escapeHtml(scaleResponseCountLabel(items))}. Cada pergunta é apresentada com a resposta selecionada por extenso.</p>
    <table>
      <thead><tr><th class="number">Nº</th><th class="question">Pergunta</th><th class="answer">Resposta</th></tr></thead>
      <tbody>
        ${items.map((item, index) => `<tr><td class="number">${index + 1}</td><td class="question">${escapeHtml(item.question)}</td><td class="answer${item.kind ? ` ${item.kind}` : ""}">${escapeHtml(scaleResponseAnswerText(item))}</td></tr>`).join("")}
      </tbody>
    </table>
  </main>

  <footer class="footer">
    <div><strong>${escapeHtml(professional.service)}</strong><br>Registro descritivo para revisão profissional.</div>
    <div>${escapeHtml(professional.name)}<br>${escapeHtml(professional.registry)}</div>
  </footer>
</body>
</html>`;
}
