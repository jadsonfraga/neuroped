import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { REPORT_INPUT_LIMIT, suggestReportSignals, type ReportSignal } from "@/lib/filterReportInput";

export function FilterReportInput({ onApply }: { onApply: (signals: ReportSignal[]) => void }) {
  const uid = useId();
  const [mode, setMode] = useState<"manual" | "report">("manual");
  const [source, setSource] = useState<"report" | "family">("report");
  const [value, setValue] = useState("");
  const [medication, setMedication] = useState("");
  const [review, setReview] = useState<ReportSignal[] | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const clear = () => { setValue(""); setMedication(""); setReview(null); setChecked([]); };

  return (
    <section aria-label="Como preencher o filtro" className="space-y-3 rounded-2xl border border-border bg-card p-3">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={mode === "manual" ? "default" : "outline"} aria-pressed={mode === "manual"} onClick={() => { clear(); setMode("manual"); }}>Marcar manualmente</Button>
        <Button type="button" variant={mode === "report" ? "default" : "outline"} aria-pressed={mode === "report"} onClick={() => setMode("report")}>Usar laudo</Button>
      </div>
      {mode === "manual" ? <p className="text-sm text-muted-foreground">Marque as queixas, diagnósticos já registrados e sinais ou sintomas nos filtros abaixo.</p> : <>
        <fieldset className="flex flex-wrap gap-3 text-sm">
          <legend className="font-semibold">Origem do texto</legend>
          <label className="flex items-center gap-1"><input type="radio" name={uid} checked={source === "report"} onChange={() => { clear(); setSource("report"); }} /> Laudo</label>
          <label className="flex items-center gap-1"><input type="radio" name={uid} checked={source === "family"} onChange={() => { clear(); setSource("family"); }} /> Queixa da família</label>
        </fieldset>
        <label className="block text-sm font-semibold" htmlFor={uid + "-text"}>{source === "report" ? "Trecho clínico do laudo" : "Queixa da família"}</label>
        <textarea id={uid + "-text"} autoComplete="off" spellCheck={false} maxLength={REPORT_INPUT_LIMIT} rows={4} className="w-full rounded-lg border border-input bg-background p-2 text-sm" value={value}
          onChange={e => { setValue(e.currentTarget.value); setReview(null); setChecked([]); }} />
        {source === "family" && <>
          <label className="block text-sm font-semibold" htmlFor={uid + "-med"}>Medicação em uso (opcional)</label>
          <input id={uid + "-med"} autoComplete="off" spellCheck={false} maxLength={300} className="w-full rounded-lg border border-input bg-background p-2 text-sm" value={medication} onChange={e => setMedication(e.currentTarget.value)} />
          <p className="text-xs text-muted-foreground">Use como contexto da revisão. O nome do remédio não gera sinais ou hipóteses.</p>
        </>}
        <p className="text-xs text-muted-foreground">Cole apenas o trecho necessário, sem nome ou outros identificadores. O texto não é enviado nem salvo pelo filtro.</p>
        <Button type="button" variant="outline" disabled={!value.trim()} onClick={() => { setReview(suggestReportSignals(value)); setChecked([]); }}>Sugerir sinais para revisar</Button>
        {review && <div className="space-y-2 rounded-lg border border-border p-2">
          <p role="status" className="text-sm font-medium">{review.length ? "Marque apenas os sinais atuais que o trecho sustenta." : "Não encontrei sinais com correspondência clara. Confira o texto ou use a marcação manual."}</p>
          {review.length > 0 && <>
            <ul className="space-y-2">
              {review.map(signal => <li key={signal.id}>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={checked.includes(signal.id)} onChange={e => {
                    const selected = e.currentTarget.checked;
                    setChecked(prev => selected ? [...prev, signal.id] : prev.filter(id => id !== signal.id));
                  }} />
                  <span className="min-w-0 break-words"><strong>{signal.label}</strong><span className="block text-muted-foreground">{signal.evidence}</span></span>
                </label>
              </li>)}
            </ul>
            <p className="text-xs text-muted-foreground">Aplicar substitui as queixas e sinais atuais do filtro. A idade e o respondente são mantidos. Nenhum diagnóstico é inferido.</p>
            <Button type="button" disabled={!checked.length} onClick={() => {
              onApply(review.filter(signal => checked.includes(signal.id)));
              clear(); setMode("manual");
            }}>Aplicar sinais marcados</Button>
          </>}
        </div>}
      </>}
    </section>
  );
}
