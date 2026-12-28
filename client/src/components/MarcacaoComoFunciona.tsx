import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { copyText } from "@/lib/shareText";
import { MarcacaoCaminhoIllustration } from "@/components/illustrations/MarcacaoCaminhoIllustration";

/**
 * "Como funciona a marcação" (acréscimo lúdico de 23/12/2026).
 *
 * Mostra, em três passos ilustrados, o caminho que a página já descreve em
 * texto: a família chama a recepção, a recepção combina o horário e a equipe
 * orienta o preparo. O paciente continua sem se autoagendar; nada aqui marca,
 * reserva ou envia coisa alguma. O modelo de mensagem só é copiado quando a
 * família toca no botão, e os colchetes são para ela completar.
 */
export const MODELO_MENSAGEM_RECEPCAO =
  "Olá! Sou [seu nome], responsável por [nome da criança], de [idade]. " +
  "Gostaria de marcar uma consulta em neuropediatria. Tenho preferência por [manhã ou tarde].";

const PASSOS = [
  { titulo: "Você chama a recepção", texto: "Pelo WhatsApp da clínica ou deixando seu contato na lista de espera." },
  { titulo: "A recepção combina o horário", texto: "Confirma com a família o melhor dia e hora." },
  { titulo: "A equipe orienta o preparo", texto: "Antes da consulta, a família recebe as orientações de preparo." },
] as const;

export function MarcacaoComoFunciona() {
  const { toast } = useToast();

  async function copiarModelo() {
    if (await copyText(MODELO_MENSAGEM_RECEPCAO)) {
      toast({ title: "Modelo copiado", description: "Cole no WhatsApp e troque o que está entre colchetes." });
    } else {
      toast({ title: "Não foi possível copiar", description: "Selecione o texto do modelo e copie manualmente.", variant: "destructive" });
    }
  }

  return (
    <section
      aria-labelledby="marcacao-como-funciona-titulo"
      className="space-y-4 rounded-2xl border border-primary/15 bg-primary/5 p-4"
      data-testid="marcacao-como-funciona"
    >
      <h3 id="marcacao-como-funciona-titulo" className="text-sm font-semibold text-foreground">Como funciona, em 3 passos</h3>
      <MarcacaoCaminhoIllustration className="mx-auto" />
      <ol className="grid gap-3 sm:grid-cols-3">
        {PASSOS.map((passo, i) => (
          <li key={passo.titulo} className="flex gap-2.5">
            <span aria-hidden="true" className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
            <span className="text-sm leading-relaxed">
              <strong className="block font-semibold text-foreground">{passo.titulo}</strong>
              <span className="text-muted-foreground">{passo.texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <details className="group rounded-xl border border-border/70 bg-card p-3" data-testid="marcacao-modelo-mensagem">
        <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-primary">
          Não sabe o que escrever? Veja um modelo de mensagem
        </summary>
        <div className="mt-2 space-y-3">
          <p className="whitespace-pre-line rounded-lg bg-muted/60 p-3 text-sm leading-relaxed text-foreground">{MODELO_MENSAGEM_RECEPCAO}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Troque o que está entre colchetes. Não precisa contar diagnóstico, medicação ou detalhes de saúde na
            mensagem; isso fica para a consulta.
          </p>
          <Button type="button" variant="outline" size="sm" className="min-h-11 gap-2" onClick={copiarModelo}>
            <Copy className="h-4 w-4" aria-hidden="true" /> Copiar modelo
          </Button>
        </div>
      </details>
    </section>
  );
}
