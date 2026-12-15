/**
 * AgendaTabGuard — cada aba da Agenda & Gestão contém as próprias falhas.
 *
 * Antes, uma resposta de formato inesperado ou um erro de exibição em qualquer
 * aba derrubava o app inteiro na tela de erro geral, e a falha ao atualizar o
 * painel trocava a Agenda inteira por um aviso. Agora, dentro da aba:
 *  1. leitura que falha depois de já haver dados (prazo, rede, 5xx, formato):
 *     a aba segue com a última leitura válida e diz isso, com "Tentar novamente";
 *  2. seção do painel com formato inesperado: a aba não a exibe (nunca vira
 *     "vazio") e oferece "Tentar novamente";
 *  3. erro de exibição: limite de erro da própria aba.
 * Aba escolhida, data e rascunhos vivem na página, acima deste componente, e
 * sobrevivem à nova tentativa. Nada aqui grava dados.
 */
import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { agendaFailureReason, type DashboardSection } from "@/lib/agendaResponses";

export function AgendaTabAlert({ title, detail, onRetry, busy = false }: {
  title: string;
  detail?: string;
  onRetry: () => void;
  busy?: boolean;
}) {
  return (
    <div
      role="alert"
      data-testid="agenda-tab-alert"
      className="flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-medium">{title}</p>
          {detail && <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p>}
        </div>
      </div>
      <Button type="button" size="sm" variant="outline" className="shrink-0" disabled={busy} onClick={onRetry}>
        Tentar novamente
      </Button>
    </div>
  );
}

interface BoundaryProps {
  /** Nome da aba no aviso ("a aba Espera"). */
  label: string;
  onRetry: () => void;
  /** Mudou (ex.: nova leitura bem-sucedida)? A aba tenta exibir de novo. */
  resetKey?: unknown;
  children: ReactNode;
}

interface BoundaryState {
  failed: boolean;
}

/** Limite de erro de uma aba: o restante da Agenda continua de pé. */
export class AgendaTabBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Sem mensagem, props nem dados: só o tipo e os componentes, como no limite global.
    console.error("[Agenda] falha ao exibir a aba", {
      tab: this.props.label,
      errorType: error.name,
      componentStack: info.componentStack?.slice(0, 600),
    });
  }

  componentDidUpdate(previous: BoundaryProps) {
    if (this.state.failed && !Object.is(previous.resetKey, this.props.resetKey)) {
      this.setState({ failed: false });
    }
  }

  private retry = () => {
    this.props.onRetry();
    this.setState({ failed: false });
  };

  render() {
    if (this.state.failed) {
      return (
        <AgendaTabAlert
          title={`Não foi possível exibir ${this.props.label} agora.`}
          detail="O restante da Agenda continua disponível; nada foi alterado."
          onRetry={this.retry}
        />
      );
    }
    return this.props.children;
  }
}

/** Situação da leitura do painel, montada uma vez pela página. */
export interface DashboardTabState {
  invalidSections: readonly DashboardSection[];
  /** Falha da última leitura quando há dados anteriores na tela; `null` sem falha. */
  staleError: unknown;
  fetching: boolean;
  /** Momento da última leitura válida (ms); 0 se nunca houve. */
  updatedAt: number;
  refresh: () => void;
}

// Sem Intl: o horário da última leitura não pode, ele mesmo, falhar fora do limite da aba.
function clockOf(timestamp: number): string {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * Monta o conteúdo da aba DENTRO do limite: o JSX passado pronto seria avaliado
 * pela página (pai), onde um erro escaparia do limite e iria à tela geral.
 */
function TabContent({ render }: { render: () => ReactNode }) {
  return <>{render()}</>;
}

/** Aba que lê seções do painel da agenda. O conteúdo vem como função (ver TabContent). */
export function AgendaDashboardTab({ label, sections, state, className = "space-y-3", children }: {
  label: string;
  sections: readonly DashboardSection[];
  state: DashboardTabState;
  /** Espaçamento entre os blocos da aba (o mesmo que a aba já usava). */
  className?: string;
  children: () => ReactNode;
}) {
  const invalid = sections.some((section) => state.invalidSections.includes(section));
  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-end gap-2 text-xs text-muted-foreground">
        {state.updatedAt > 0 && <span>Lido às {clockOf(state.updatedAt)}</span>}
        <Button type="button" size="sm" variant="ghost" className="gap-1.5" disabled={state.fetching} onClick={state.refresh}>
          <RefreshCw className={`h-3.5 w-3.5 ${state.fetching ? "animate-spin" : ""}`} aria-hidden="true" />
          Atualizar
        </Button>
      </div>
      {invalid ? (
        <AgendaTabAlert
          title={`Não foi possível carregar ${label}.`}
          detail="A resposta do servidor veio em formato inesperado. Nada foi exibido como vazio e nada foi alterado."
          onRetry={state.refresh}
          busy={state.fetching}
        />
      ) : (
        <>
          {state.staleError != null && (
            <AgendaTabAlert
              title="Não foi possível atualizar a agenda agora."
              detail={`Motivo: ${agendaFailureReason(state.staleError)}. Abaixo, a última leitura bem-sucedida.`}
              onRetry={state.refresh}
              busy={state.fetching}
            />
          )}
          <AgendaTabBoundary label={label} onRetry={state.refresh} resetKey={state.updatedAt}>
            <TabContent render={children} />
          </AgendaTabBoundary>
        </>
      )}
    </div>
  );
}
