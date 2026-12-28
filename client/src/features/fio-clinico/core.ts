export type FioBand = "primeiros" | "escola" | "adolescente";
export type FioVisit = "inicial" | "retorno";
export type FioSource = "responsável" | "adolescente" | "observação da assistente";
export type FioState = "" | "sozinho" | "com ajuda" | "não observei" | "não se aplica" | "prefiro não responder" | "não demonstrou nesta oportunidade" | "recusou" | "sem oportunidade";
export type FioReport = { source: FioSource; visit: FioVisit; date: string; context: string; situation: string; priority: string; example: string; support: string; state: FioState };
export function bandFor(months: number): FioBand | null {
  if (!Number.isInteger(months) || months < 12 || months > 215) return null;
  return months < 72 ? "primeiros" : months < 144 ? "escola" : "adolescente";
}
export function putReport(all: readonly FioReport[], report: FioReport): FioReport[] {
  return [...all.filter(r => r.visit !== report.visit || r.source !== report.source), {...report}];
}
export function clinicalLines(reports: readonly FioReport[], visit: FioVisit): string[] {
  const sources: FioSource[] = ["responsável", "adolescente", "observação da assistente"];
  return sources.flatMap(source => {
    const r = reports.find(item => item.visit === visit && item.source === source);
    if (!r) return [];
    return [`${r.date} · ${r.source} · ${r.context || "contexto não informado"}: ${r.priority || "prioridade não informada"}; ${r.state || "sem resposta"}${r.example ? `; ${r.example}` : "; sem exemplo informado"}${r.support ? `; apoio: ${r.support}` : ""}.`];
  });
}
export function compareContext(before?: FioReport, after?: FioReport): string {
  if (!before || !after) return "Não comparável: faltam registros de primeira consulta ou retorno.";
  if (before.visit !== "inicial" || after.visit !== "retorno" || before.date >= after.date) return "Não comparável: datas ou sequência de visitas insuficientes.";
  if (before.source !== after.source) return "Não comparável: a fonte mudou.";
  if (!before.situation || before.situation !== after.situation) return "Não comparável: a situação mudou.";
  if (!before.context || before.context !== after.context) return "Não comparável: o contexto mudou.";
  if (![before.state, after.state].every(state => state === "sozinho" || state === "com ajuda") || !before.example || !after.example) return "Não comparável: falta um exemplo observado em uma das visitas.";
  if ((before.state === "com ajuda" && !before.support) || (after.state === "com ajuda" && !after.support)) return "Não comparável: falta descrever um apoio usado.";
  const support = before.support !== after.support ? ` Apoio informado mudou: ${before.support || "não descrito"} → ${after.support || "não descrito"}.` : "";
  return `Antes (${before.date}): ${before.example}. Agora (${after.date}): ${after.example}.${support}`;
}
