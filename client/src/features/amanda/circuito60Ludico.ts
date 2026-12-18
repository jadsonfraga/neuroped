/**
 * Circuito Amanda 60 — camada lúdica e de facilidade de aplicação (aditiva).
 *
 * Só apresentação e navegação: nenhum item, critério, escore, norma ou
 * interpretação clínica nasce aqui. A criança vê a trilha da jornada com
 * figuras e adesivos de PARTICIPAÇÃO (toda parada visitada ganha o mesmo
 * adesivo, qualquer que seja o desfecho) — nunca acerto, erro ou domínio.
 * A assistente ganha atalhos de navegação e o registro agrupado por tipo,
 * com os mesmos 8 desfechos e os mesmos rótulos do motor.
 */
import {
  CIRCUITO_OUTCOMES, type CircuitoDomain, type CircuitoOutcome, type CircuitoRoute,
  type CircuitoSession, type CircuitoStation,
} from "./circuito60";

export const CIRCUITO_MAX_MONTHS = 239;

/**
 * Meses completos entre a data de nascimento (AAAA-MM-DD) e hoje, calculados
 * só no aparelho. A data não é guardada nem entra no registro: serve apenas
 * para preencher a idade em meses. Data futura, inválida ou acima de 239
 * meses completos devolve null.
 */
export function monthsFromBirthDate(birth: string, today: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const probe = new Date(year, month - 1, day);
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) return null;
  let months = (today.getFullYear() - year) * 12 + (today.getMonth() - (month - 1));
  if (today.getDate() < day) months -= 1;
  if (months < 0 || months > CIRCUITO_MAX_MONTHS) return null;
  return months;
}

/** Ícone de cada domínio no painel adulto (nunca na tela da criança). */
export const circuitoDomainIcons: Record<CircuitoDomain, string> = {
  linguagem: "💬",
  social: "🤝",
  cognicao: "🧩",
  "motor-grosso": "🏃",
  "motor-fino": "✏️",
};

export type CircuitoOutcomeGroup = {
  id: "demonstrou" | "nao-demonstrou" | "nao-se-aplica";
  title: string;
  hint: string;
  outcomes: CircuitoOutcome[];
};

/**
 * Os 8 desfechos do motor, agrupados para a assistente achar o toque certo
 * de primeira. Agrupamento visual apenas: rótulos e valores não mudam.
 */
export const CIRCUITO_OUTCOME_GROUPS: CircuitoOutcomeGroup[] = [
  {
    id: "demonstrou",
    title: "Demonstrou",
    hint: "Escolha o menor apoio que foi preciso.",
    outcomes: [
      "demonstrou-espontaneamente", "demonstrou-com-apoio-verbal",
      "demonstrou-com-modelo-ou-gesto", "demonstrou-com-ajuda-fisica",
    ],
  },
  {
    id: "nao-demonstrou",
    title: "Não demonstrou",
    hint: "Houve oportunidade e convite, mas não aconteceu hoje.",
    outcomes: ["nao-demonstrou-nesta-oportunidade", "recusou"],
  },
  {
    id: "nao-se-aplica",
    title: "Não se aplica hoje",
    hint: "Faltou material, tempo ou contexto.",
    outcomes: ["sem-oportunidade", "nao-alcancado"],
  },
];

// Garante, em tempo de carga, que o agrupamento cobre os 8 desfechos uma vez.
const grouped = CIRCUITO_OUTCOME_GROUPS.flatMap((group) => group.outcomes);
if (grouped.length !== CIRCUITO_OUTCOMES.length || CIRCUITO_OUTCOMES.some((o) => !grouped.includes(o))) {
  throw new Error("Agrupamento de desfechos do Circuito incompleto");
}

export type StepperState = "registrada" | "visitada" | "atual" | "adiante";
export type StepperItem = {
  index: number;
  id: string;
  title: string;
  domain: CircuitoDomain | null;
  state: StepperState;
};

/** Mapa rápido da rota para a assistente: onde está, o que já tem registro. */
export function stationStepper(session: CircuitoSession, ordered: CircuitoStation[], current: number): StepperItem[] {
  return ordered.map((station, index) => ({
    index,
    id: station.id,
    title: station.title,
    domain: station.domain,
    state: index === current ? "atual"
      : session.records[station.id] ? "registrada"
        : session.opened.includes(station.id) ? "visitada" : "adiante",
  }));
}

export const stepperStateLabels: Record<StepperState, string> = {
  registrada: "com registro",
  visitada: "visitada, sem registro",
  atual: "estação atual",
  adiante: "ainda não visitada",
};

export type ChildTrailTheme = "descobertas" | "explorador" | "percurso";
export type ChildTrailStop = {
  position: number;
  icon: string;
  state: "visitada" | "agora" | "adiante";
  /** Adesivo de participação: igual para toda parada já visitada. */
  sticker: boolean;
};
export type ChildTrail = {
  theme: ChildTrailTheme;
  title: string;
  guide: string;
  stops: ChildTrailStop[];
  visited: number;
  total: number;
};

const TRAIL_ICONS: Record<ChildTrailTheme, string[]> = {
  descobertas: ["🐢", "🦋", "🐞", "🐠", "🦊", "🐝", "🐸", "🦉", "🐿️", "🦔", "🐧", "🐳"],
  explorador: ["🧭", "🌲", "⛰️", "🏝️", "🌋", "🏰", "🌉", "🛶", "🗺️", "🔭", "🚀", "🌟"],
  percurso: ["●", "●", "●", "●", "●", "●", "●", "●", "●", "●", "●", "●"],
};

/** Tema por idade: pré-escolar brinca, escolar explora, adolescente segue um percurso sóbrio. */
export function childTrailTheme(months: number): ChildTrailTheme {
  if (months < 72) return "descobertas";
  if (months < 144) return "explorador";
  return "percurso";
}

/**
 * Trilha da criança: só participação. Nenhum domínio, título técnico,
 * desfecho ou contagem de acertos entra aqui.
 */
export function childTrail(route: CircuitoRoute, currentIndex: number): ChildTrail {
  const theme = childTrailTheme(route.months);
  const icons = TRAIL_ICONS[theme];
  const total = route.stations.filter((s) => s.status === "ativa").length;
  const stops: ChildTrailStop[] = Array.from({ length: total }, (_, index) => {
    const state = index < currentIndex ? "visitada" : index === currentIndex ? "agora" : "adiante";
    return { position: index + 1, icon: icons[index % icons.length], state, sticker: state === "visitada" };
  });
  const visited = Math.min(Math.max(currentIndex, 0), total);
  const copy: Record<ChildTrailTheme, { title: string; guide: string }> = {
    descobertas: { title: "Trilha das descobertas", guide: "Vamos visitar o próximo amigo?" },
    explorador: { title: "Mapa do explorador", guide: "Próxima parada da expedição!" },
    percurso: { title: "Percurso da sessão", guide: "Vamos seguir para a próxima etapa." },
  };
  return { theme, ...copy[theme], stops, visited, total };
}

// ------------------------------------------------- painel visual da revisão

export type SupportKind =
  | "sozinho" | "apoio-verbal" | "modelo-gesto" | "ajuda-fisica"
  | "nao-demonstrou" | "recusou" | "sem-oportunidade" | "nao-alcancado"
  | "sem-registro" | "fora-da-rota";

/** Rótulo curto de cada nível de apoio, para a legenda do painel. */
export const supportKindLabels: Record<SupportKind, string> = {
  sozinho: "Fez sozinho",
  "apoio-verbal": "Com apoio verbal",
  "modelo-gesto": "Com modelo ou gesto",
  "ajuda-fisica": "Com ajuda física",
  "nao-demonstrou": "Não demonstrou hoje",
  recusou: "Recusou (respeitado)",
  "sem-oportunidade": "Sem oportunidade",
  "nao-alcancado": "Não alcançado",
  "sem-registro": "Sem desfecho registrado",
  "fora-da-rota": "Fora da rota de hoje",
};

const outcomeToKind: Record<CircuitoOutcome, SupportKind> = {
  "demonstrou-espontaneamente": "sozinho",
  "demonstrou-com-apoio-verbal": "apoio-verbal",
  "demonstrou-com-modelo-ou-gesto": "modelo-gesto",
  "demonstrou-com-ajuda-fisica": "ajuda-fisica",
  "nao-demonstrou-nesta-oportunidade": "nao-demonstrou",
  recusou: "recusou",
  "sem-oportunidade": "sem-oportunidade",
  "nao-alcancado": "nao-alcancado",
};

export type SupportCell = { id: string; title: string; kind: SupportKind; detail?: string };
export type DomainSupportRow = { domain: CircuitoDomain; cells: SupportCell[] };

/**
 * Painel de apoio por domínio: cada estação vira uma célula com o apoio
 * registrado, ou com o motivo de não ter sido observada. Descritivo — não
 * soma, não pontua, não compara com norma e não conclui. Estação sem
 * desfecho aparece como "sem desfecho registrado", nunca como falha.
 */
export function domainSupportProfile(session: CircuitoSession, domains: readonly CircuitoDomain[]): DomainSupportRow[] {
  return domains.map((domain) => ({
    domain,
    cells: session.route.stations
      .filter((station) => station.domain === domain)
      .map((station) => {
        if (station.status !== "ativa") {
          return { id: station.id, title: station.title, kind: "fora-da-rota" as const, detail: station.statusReason };
        }
        const record = session.records[station.id];
        return {
          id: station.id,
          title: station.title,
          kind: record ? outcomeToKind[record.outcome] : "sem-registro" as const,
          detail: record?.note?.trim() || undefined,
        };
      }),
  }));
}
