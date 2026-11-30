import { AlertTriangle, Info } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AVISO_APOIO, trechosComparaveis, type PendenteEvolucao, type SerieEvolucao } from "@/lib/evolucaoEscalas";
import { formatIsoDateBr } from "@/lib/clinicalDate";

const br = (iso: string): string => formatIsoDateBr(iso) ?? "—";

const LABEL_FONTE: Readonly<Record<string, string>> = {
  patient: "Paciente", family: "Família", school: "Escola", therapist: "Terapeuta",
  clinician: "Profissional", instrument: "Instrumento", document: "Documento", system: "Sistema",
};

function nomeDaFonte(fonte: string): string {
  return fonte ? (Object.hasOwn(LABEL_FONTE, fonte) ? LABEL_FONTE[fonte] : "Outra fonte registrada") : "Não informada";
}

/** Gráficos de evolução + alertas (apoio ao médico). Dados já calculados em lib/evolucaoEscalas. */
export function EvolucaoEscalasPanel({ series, pendentes }: { series: SerieEvolucao[]; pendentes: PendenteEvolucao[] }) {
  return (
    <div className="space-y-5" data-testid="evolucao-panel">
      <div role="note" data-testid="evolucao-aviso-apoio" className="flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
        <Info className="mt-0.5 h-4 w-4 shrink-0" /><p>{AVISO_APOIO}</p>
      </div>

      {series.length === 0 && <p className="text-sm text-muted-foreground" data-testid="evolucao-vazio">Nenhum instrumento com regra de evolução validada e escore salvo para este paciente.</p>}

      {series.map((s) => {
        const trechos = trechosComparaveis(s.pontos);
        const dados: Record<string, string | number>[] = s.pontos.map((p) => ({ data: br(p.data) }));
        for (const [trecho, indices] of trechos.entries()) {
          for (const indice of indices) dados[indice][`trecho-${trecho}`] = s.pontos[indice].escore;
        }
        const recorteCompleto = trechos.length === 1 && trechos[0].length === s.pontos.length;
        return (
          <section key={s.instrumento.id} className="space-y-3 rounded-2xl border border-border/70 bg-card/80 p-4" data-testid={`evolucao-serie-${s.instrumento.id}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold">
                <Info className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                {s.instrumento.nome}
              </h3>
              <span className="text-xs text-muted-foreground">{s.pontos.length} aplicação(ões) · fonte: {s.instrumento.fonte}</span>
            </div>
            {s.instrumento.nota && <p className="text-xs text-muted-foreground">{s.instrumento.nota}</p>}

            {trechos.length > 0 ? (
              <div className="h-56 w-full" data-testid={`evolucao-grafico-${s.instrumento.id}`} role="img"
                aria-label={`Escores salvos de ${s.instrumento.nome}: ${trechos.length === 1 ? "1 trecho" : `${trechos.length} trechos sem ligação entre si`}. Consulte a tabela para todas as aplicações.`}>
                <ResponsiveContainer width="100%" height="100%" minWidth={200} minHeight={200}>
                  <LineChart data={dados} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="data" tick={{ fontSize: 11 }} />
                    <YAxis domain={[s.instrumento.minimo ?? "auto", s.instrumento.maximo ?? "auto"]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    {recorteCompleto && s.cortes.map((c) => (
                      <ReferenceLine key={c.nome} y={c.deEscore} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" label={{ value: c.nome, fontSize: 10, position: "insideTopRight" }} />
                    ))}
                    {trechos.map((_, i) => (
                      <Line key={i} type="linear" dataKey={`trecho-${i}`} name={`Escore salvo · trecho ${i + 1}`} connectNulls={false}
                        stroke="hsl(var(--chart-2))" strokeWidth={2} dot={{ r: 4 }} isAnimationActive={false} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground" data-testid={`evolucao-sem-grafico-${s.instrumento.id}`}>
                {s.pontos.length === 1 ? "Uma única aplicação: não há comparação." : "Nenhum par comparável. Os escores salvos permanecem na tabela."}
              </p>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[29rem] text-xs" data-testid={`evolucao-tabela-${s.instrumento.id}`}>
                <caption className="sr-only">Aplicações de {s.instrumento.nome}</caption>
                <thead><tr className="text-left text-muted-foreground"><th scope="col">Data</th><th scope="col">Escore</th><th scope="col">Faixa de referência</th><th scope="col">Versão</th><th scope="col">Fonte registrada</th><th scope="col">Diferença</th></tr></thead>
                <tbody>
                  {s.pontos.map((p) => (
                    <tr key={p.id}><td>{br(p.data)}</td><td>{p.escore}</td><td>{p.faixa ?? "Não atribuída"}</td>
                      <td>{p.versaoConflitante ? "Conflitante" : p.versao || "Não registrada"}</td><td>{nomeDaFonte(p.fonte)}</td>
                      <td>{p.delta === null ? "—" : `${p.delta > 0 ? "+" : ""}${p.delta}`}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            {s.alertas.length > 0 && (
              <ul className="space-y-1" data-testid={`evolucao-alertas-${s.instrumento.id}`}>
                {s.alertas.map((a, i) => (
                  <li key={i} data-codigo={a.codigo} className={`flex gap-2 text-xs ${a.nivel === "atencao" ? "text-red-700 dark:text-red-300" : "text-muted-foreground"}`}>
                    {a.nivel === "atencao"
                      ? <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      : <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                    <span>{a.nivel === "atencao" ? "Atenção: " : "Nota: "}{a.mensagem}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}

      {pendentes.length > 0 && (
        <section className="space-y-2 rounded-2xl border border-dashed p-4" data-testid="evolucao-pendentes">
          <h3 className="text-sm font-bold">Aplicações sem série comparável</h3>
          <p className="text-xs text-muted-foreground">Aplicações salvas exibidas sem gráfico nem alerta. Veja o motivo em cada instrumento:</p>
          <ul className="space-y-1 text-xs">
            {pendentes.map((p) => (
              <li key={p.nome} data-testid="evolucao-pendente">
                <span className="font-semibold">{p.nome}</span>: {p.aplicacoes.map((a) =>
                  `${br(a.data)} ${a.escore ?? "sem escore"} (versão: ${a.versaoConflitante ? "conflitante" : a.versao || "não registrada"}; fonte: ${nomeDaFonte(a.fonte)})`
                ).join(" · ")}
                <span className="block text-muted-foreground">{p.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
