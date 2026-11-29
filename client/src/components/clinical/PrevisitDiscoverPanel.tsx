import { useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatIsoDateBr } from "@/lib/clinicalDate";
import type { PrevisitFollowupDraft } from "@/lib/previsitFollowupHandoff";
import type { DescobertaPreConsulta } from "@/lib/resumoPreConsulta/descoberta";

const fontes = { family: "Família", school: "Escola" } as const;
const LIMITE_PERGUNTA = 300;

export function PrevisitDiscoverPanel({ descoberta, abrirCombinado }: {
  descoberta: DescobertaPreConsulta;
  abrirCombinado?: (rascunho: PrevisitFollowupDraft) => boolean;
}) {
  const [pergunta, setPergunta] = useState(descoberta.pergunta);
  const [copia, setCopia] = useState<"copiada" | "falhou" | null>(null);

  const [respondente, setRespondente] = useState<PrevisitFollowupDraft["respondent"] | "">("");
  const [prazo, setPrazo] = useState("");
  const [erroCombinado, setErroCombinado] = useState(false);

  async function copiarPergunta() {
    const texto = pergunta.trim();
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      setCopia("copiada");
    } catch {
      setCopia("falhou");
    }
  }

  function atualizarPergunta(valor: string) {
    setPergunta(valor);
    setCopia(null);
    setErroCombinado(false);
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card/80 p-4" data-testid="resumo-descoberta">
      <h2 className="flex items-center gap-2 text-sm font-bold"><MessageCircleQuestion aria-hidden="true" className="h-4 w-4" /> O que ainda preciso descobrir?</h2>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Veja o que cada fonte registrou. Os relatos podem descrever situações diferentes; o app não conclui se concordam ou se divergem.
      </p>

      {descoberta.ancoras.length > 0 && (
        <div className="grid gap-2 md:grid-cols-2">
          {descoberta.ancoras.map((ancora) => (
            <article key={ancora.eventoId} className="min-w-0 space-y-1.5 rounded-xl border border-border p-3">
              <h3 className="text-sm font-semibold">{fontes[ancora.fonte]}</h3>
              <p className="text-xs text-muted-foreground">
                {ancora.tipo === "resposta-formulario" ? "Resposta literal do formulário aceito" : "Trecho literal do prontuário atribuído à fonte"}
                {" · "}{ancora.data ? formatIsoDateBr(ancora.data) : "data não registrada"}
              </p>
              {ancora.nomeInformado && (
                <p className="break-words text-xs text-muted-foreground">
                  {ancora.tipo === "resposta-formulario" ? "Identificação autodeclarada" : "Fonte identificada no registro"}: {ancora.nomeInformado}
                  {ancora.vinculoInformado ? ` · ${ancora.vinculoInformado}` : ""}
                </p>
              )}
              <p className="text-xs font-medium">{ancora.campo}</p>
              <blockquote className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/60 p-2 text-sm" tabIndex={0}>
                {ancora.texto}
              </blockquote>
            </article>
          ))}
        </div>
      )}
      {descoberta.ancoras.length === 2 && (
        <p className="rounded-md border border-border bg-muted/45 p-2.5 text-xs leading-relaxed" data-testid="resumo-descoberta-sem-par">
          Os registros carregados não identificam a mesma situação nos dois contextos. Faltam exemplos da mesma atividade em casa e na escola para comparar.
        </p>
      )}
      {descoberta.faltam.length > 0 && (
        <p className="rounded-md border border-border bg-muted/45 p-2.5 text-xs leading-relaxed" data-testid="resumo-descoberta-faltam">
          {descoberta.faltam.length === 2
            ? "Nos dados carregados, faltam relatos atribuídos à família e à escola. Busque um exemplo recente de cada fonte antes de comparar."
            : `Nos dados carregados, falta relato atribuído à ${fontes[descoberta.faltam[0]].toLowerCase()}. Busque um exemplo recente dessa fonte antes de comparar.`}
        </p>
      )}

      <div className="space-y-2 border-t border-border pt-3">
        <label htmlFor="descoberta-pergunta" className="block text-xs font-semibold">Uma pergunta para observar na próxima consulta</label>
        <p className="text-xs text-muted-foreground" id="descoberta-aviso">Rascunho editável, não é conduta e não é gravado no prontuário.</p>
        <textarea id="descoberta-pergunta" aria-describedby="descoberta-aviso" rows={2} value={pergunta}
          maxLength={LIMITE_PERGUNTA} onChange={(event) => atualizarPergunta(event.currentTarget.value)}
          className="min-h-20 w-full rounded-md border border-input bg-background p-2 text-sm"
          placeholder="Escreva uma pergunta sobre o que aconteceu, em qual situação e com qual ajuda." />
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={() => void copiarPergunta()} disabled={!pergunta.trim()}>Copiar pergunta</Button>
          {pergunta && <Button type="button" size="sm" variant="ghost" onClick={() => atualizarPergunta("")}>Descartar pergunta</Button>}
          {descoberta.pergunta && descoberta.pergunta !== pergunta && (
            <Button type="button" size="sm" variant="ghost" onClick={() => atualizarPergunta(descoberta.pergunta)}>Restaurar sugestão</Button>
          )}
          {copia && <p role="status" className="text-xs text-muted-foreground">
            {copia === "copiada" ? "Só o texto da pergunta foi copiado." : "Não foi possível copiar. Selecione o texto e copie manualmente."}
          </p>}
        </div>
        {abrirCombinado && pergunta.trim() && (
          <details className="space-y-2 text-xs">
            <summary className="cursor-pointer py-2 font-semibold">Preparar como combinado</summary>
            <p className="text-muted-foreground">Leva só a pergunta ao prontuário para sua revisão. Não registra nem envia agora.</p>
            <div className="flex flex-wrap items-end gap-2">
              <label className="grid gap-1">Quem vai observar?
                <select className="rounded border border-input bg-background p-2" value={respondente}
                  onChange={(event) => { setRespondente(event.currentTarget.value as typeof respondente); setErroCombinado(false); }}>
                  <option value="">Selecione</option>
                  <option value="family">Família</option>
                  <option value="teacher">Escola</option>
                </select>
              </label>
              <label className="grid gap-1">Prazo de resposta
                <input type="datetime-local" className="rounded border border-input bg-background p-2" value={prazo}
                  onChange={(event) => { setPrazo(event.currentTarget.value); setErroCombinado(false); }} />
              </label>
              <Button type="button" size="sm" variant="outline" disabled={!respondente || !prazo} onClick={() => {
                if (respondente && !abrirCombinado({ question: pergunta, respondent: respondente, dueDate: prazo })) setErroCombinado(true);
              }}>Revisar no prontuário</Button>
            </div>
            {erroCombinado && <p role="alert" className="text-destructive">Confirme a pergunta, o respondente e um prazo futuro nos próximos 30 dias.</p>}
          </details>
        )}
      </div>
    </section>
  );
}
