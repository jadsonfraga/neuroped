import { Link } from "wouter";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  FileLock2,
  Layers,
  LifeBuoy,
  ListChecks,
  Mail,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CANONICAL_PLAN_DISPLAY_NAME,
  CANONICAL_PRICE_CENTS,
  CANONICAL_TRIAL_DAYS,
  POST_CANCEL_RETENTION_DAYS,
} from "@shared/billing";

/**
 * Página comercial pública do NeuroPed (Fase 6 — experiência SaaS).
 *
 * Antes desta página, um visitante não tinha COMO descobrir o preço: o funil
 * começava em /cadastro, que já pede nome e senha. Quem não conhecia o produto
 * não tinha nada para decidir.
 *
 * Duas regras que esta página não pode violar:
 *
 * 1. O preço vem do domínio (`shared/billing.ts`), NUNCA de um literal aqui.
 *    Preço duplicado é preço que diverge do que o checkout cobra. A regressão
 *    `tests/unit/planos-page-contract.test.mjs` falha se um número aparecer
 *    escrito à mão nesta tela.
 * 2. Só entra aqui capacidade que existe no produto hoje. Vender função que
 *    não roda é o inverso da verdade clínica que o resto do repositório
 *    protege — e a conta chega no primeiro cliente que tentar usar.
 */

const priceFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
});

/** Preço mensal por profissional, derivado do domínio de billing. */
const MONTHLY_PRICE = priceFormatter.format(CANONICAL_PRICE_CENTS / 100);

// Decisão do Dr. Jadson em 29/12/2026: preço e "Criar conta" ficam fora da
// vitrine até os termos de uso finais (hoje em rascunho). Para reabrir a
// venda, basta voltar esta constante para true.
const VENDA_ABERTA = false;

/** Capacidades que o produto realmente executa hoje. */
const INCLUDED = [
  {
    icon: CalendarDays,
    title: "Agenda própria com marcação pela recepção",
    body:
      "Agenda da clínica com serviços e horários de atendimento. Só a recepção marca: a família deixa o pedido de contato na página da clínica, sem reservar horário, e a equipe marca, remarca e cancela pela agenda. Feriados e férias são bloqueados por dia inteiro, com rótulo.",
  },
  {
    icon: Mail,
    title: "E-mails da agenda para a família",
    body:
      "Confirmação, remarcação e cancelamento saem por e-mail para o responsável quando o envio de e-mail está configurado. Sem ele, as mensagens ficam prontas na caixa de saída para envio manual.",
  },
  {
    icon: ListChecks,
    title: "Lista de espera",
    body:
      "Famílias entram na lista de espera pela página pública quando não há horário, e a equipe acompanha cada pedido na agenda.",
  },
  {
    icon: Layers,
    title: "Clínica isolada por padrão",
    body:
      "Cada clínica tem seu próprio ambiente separado. Pacientes, documentos e escalas de uma clínica não são alcançáveis por outra — o isolamento é decidido no servidor, a partir do vínculo do usuário, e não do que o navegador envia.",
  },
  {
    icon: Mail,
    title: "Escalas respondidas pela família",
    body:
      "Envie um convite para a família responder de casa, sem criar conta. A resposta volta para o prontuário da clínica com trilha de auditoria do envio, e a pontuação continua sendo lida pelo profissional.",
  },
  {
    icon: FileLock2,
    title: "Cifra clínica após validação do ambiente",
    body:
      "A cifra no servidor e a emissão de PDFs identificados fazem parte do produto, mas só são liberadas depois da validação do ambiente publicado. Até essa prova, o acesso clínico permanece bloqueado e configuração local não é apresentada como disponibilidade.",
  },
  {
    icon: ShieldCheck,
    title: "Privacidade verificada no ambiente",
    body:
      "Consentimentos versionados, autorização por consultório e trilha de auditoria fazem parte do produto. Exportação, cifra clínica e integrações só são anunciadas como disponíveis depois da validação do ambiente publicado.",
  },
  {
    icon: LifeBuoy,
    title: "Encerramento sem refém",
    body:
      `Cancele a assinatura e solicite exportação ou encerramento pelo painel. A janela técnica de ${POST_CANCEL_RETENTION_DAYS} dias não elimina obrigações legais de guarda: a execução de qualquer eliminação depende da análise de retenção, ausência de bloqueios e confirmação pelo servidor.`,
  },
];

/** O que o produto NÃO faz — a mesma honestidade das telas clínicas. */
const NOT_INCLUDED = [
  "Não emite diagnóstico. Nenhuma escala do NeuroPed conclui um quadro clínico.",
  "Não toma decisões clínicas nem assina documentos automaticamente: a emissão exige revisão e aceite do profissional habilitado.",
  "Não substitui o julgamento profissional: instrumentos incompletos ou de aplicação assistida são rotulados como tal, e não se apresentam como versão oficial.",
  "Não vende consultoria, implantação ou treinamento — a assinatura é só o software.",
  "Não envia WhatsApp, SMS nem lembretes automáticos na véspera da consulta. As mensagens da agenda saem por e-mail ou ficam para envio manual.",
];

export default function PlanosPage() {
  return (
    <div className="space-y-6 pb-12">
      <header className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary/15 via-chart-2/10 to-transparent p-6">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {CANONICAL_PLAN_DISPLAY_NAME}
        </span>
        <h1 className="mt-2 break-words hyphens-auto text-2xl font-bold text-foreground">
          O acompanhamento do neurodesenvolvimento organizado em um lugar só
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Para o neuropediatra que conduz o próprio consultório e hoje espalha
          escalas em papel, planilhas e mensagens soltas. O NeuroPed reúne a
          escolha do instrumento, a coleta com a família e o acompanhamento
          clínico em um fluxo organizado para um profissional.
        </p>
      </header>

      <Card className="border-primary/30">
        <CardContent className="p-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                {CANONICAL_PLAN_DISPLAY_NAME}
              </h2>
              {VENDA_ABERTA ? (<>
              <p className="mt-1 flex flex-wrap items-baseline gap-2">
                <span className="text-3xl font-bold text-foreground" data-testid="plan-price">
                  {MONTHLY_PRICE}
                </span>
                <span className="text-sm text-muted-foreground">
                  por mês, para um profissional
                </span>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {CANONICAL_TRIAL_DAYS} dias de avaliação antes da primeira
                cobrança. A assinatura Solo cobre um profissional; a oferta
                para clínicas com equipe fica para uma etapa posterior.
              </p>
              </>) : (
                <p className="mt-2 max-w-xl text-sm text-muted-foreground" data-testid="plan-coming-soon">
                  A assinatura está em preparação. Preço e cadastro pelo site
                  voltam a aparecer quando os termos de uso forem finalizados.
                  Quem recebeu convite da clínica entra por Já tenho conta.
                </p>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {VENDA_ABERTA && (
              <Button asChild size="lg">
                <Link href="/cadastro" data-testid="link-signup">
                  Criar conta e avaliar
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              )}
              <Button asChild variant="outline">
                <Link href="/login">Já tenho conta</Link>
              </Button>
            </div>
          </div>

          <p className="mt-4 rounded-2xl border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
            O cadastro direto pelo site pode estar temporariamente fechado. Se
            for o caso, a tela de cadastro avisa na hora e o acesso continua
            possível por convite da clínica.
          </p>
          <p
            className="mt-3 text-xs leading-relaxed text-muted-foreground"
            data-testid="solo-availability-note"
          >
            Recursos clínicos e integrações só são liberados quando o ambiente
            publicado conclui as validações de segurança, privacidade, e-mail e
            cobrança.
          </p>
        </CardContent>
      </Card>

      <section aria-labelledby="incluido">
        <h2 id="incluido" className="mb-3 text-lg font-bold text-foreground">
          O que está incluído
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {INCLUDED.map(({ icon: Icon, title, body }) => (
            <Card key={title}>
              <CardContent className="p-5">
                <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-foreground">
                  <Icon className="h-4 w-4 text-primary" aria-hidden="true" />
                  {title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-600 dark:text-rose-400">
            <XCircle className="h-4 w-4" aria-hidden="true" /> O que o plano não faz
          </h2>
          <ul className="space-y-1.5 text-sm text-muted-foreground">
            {NOT_INCLUDED.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> Segurança e privacidade
          </h2>
          <ul className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
            <li>
              • Autenticação com sessão revogável, rotação de refresh e detecção
              de reuso; recuperação de senha por link de uso único.
            </li>
            <li>
              • Autorização decidida no servidor a cada requisição — o que a tela
              esconde não é o que protege o dado.
            </li>
            <li>
              • Trilha de auditoria das operações sensíveis, sem conteúdo clínico
              nos metadados.
            </li>
            <li>
              • Pedidos de exportação e eliminação acompanhados por fluxos auditáveis.
              O atendimento efetivo exige configuração operacional, verificação da execução e observância da retenção legal.
            </li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Condições da assinatura nos{" "}
            <Link href="/termos-de-uso" className="underline">
              Termos de Uso
            </Link>{" "}
            e tratamento de dados na{" "}
            <Link href="/privacidade" className="underline">
              Política de Privacidade
            </Link>
            , aceitos com versão registrada no cadastro. Limites do conteúdo
            educativo em{" "}
            <Link href="/termos" className="underline">
              Termos de uso
            </Link>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
