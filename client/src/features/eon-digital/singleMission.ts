import type { EonKind, EonOption } from "./protocol";

/**
 * Estado de uma missão EON isolada (usada pela Amanda). Funções puras, mantidas em memória
 * pelo componente que aplica o roteiro, para que fechar a tela infantil não apague o registro.
 * A tela é compartilhada: o registro não distingue quem tocou.
 */
export const EON_SINGLE_PIECE_LIMIT = 24;
const EVENT_LIMIT = 200;

export type EonSingleEvent = { actor: "tela compartilhada" | "assistente"; action: string };
export type EonSingleState = {
  selected: EonOption | null; assembled: EonOption[]; revealed: boolean; adultTurn: boolean;
  first: string | null; removed: number; repeated: number; presentations: number;
  events: readonly EonSingleEvent[];
};

export const emptyEonSingle: EonSingleState = {
  selected: null, assembled: [], revealed: false, adultTurn: false,
  first: null, removed: 0, repeated: 0, presentations: 0, events: [],
};

export const hasEonCapture = (state?: EonSingleState): boolean =>
  Boolean(state && (state.presentations > 0 || state.events.length > 0));

const log = (state: EonSingleState, actor: EonSingleEvent["actor"], action: string): EonSingleState =>
  state.events.length >= EVENT_LIMIT ? state : { ...state, events: [...state.events, { actor, action }] };

export const openEonSingle = (state: EonSingleState): EonSingleState =>
  log({ ...state, presentations: state.presentations + 1 }, "assistente", "Abertura da tela infantil");

/** Toque na tela compartilhada. Na sequência, figura já colocada não é duplicada: o toque fica contado. */
export function selectEonPiece(state: EonSingleState, kind: EonKind, option: EonOption): EonSingleState {
  if ((kind === "turn" && state.adultTurn) || state.assembled.length >= EON_SINGLE_PIECE_LIMIT) return state;
  if (kind === "sequence" && state.assembled.some(piece => piece.label === option.label)) {
    return log({ ...state, repeated: state.repeated + 1 }, "tela compartilhada", `Toque repetido, não acrescentado: ${option.label}`);
  }
  return log({
    ...state, selected: option, adultTurn: kind === "turn", first: state.first ?? option.label,
    assembled: kind === "reveal" ? state.assembled : [...state.assembled, option],
  }, "tela compartilhada", `Seleção: ${option.label}`);
}

export function adultEonPiece(state: EonSingleState, option: EonOption): EonSingleState {
  if (state.assembled.length >= EON_SINGLE_PIECE_LIMIT) return state;
  return log({ ...state, assembled: [...state.assembled, option], adultTurn: false }, "assistente", `Vez da assistente: ${option.label}`);
}

export function removeEonPiece(state: EonSingleState): EonSingleState {
  if (!state.assembled.length) return state;
  return log({ ...state, assembled: state.assembled.slice(0, -1), adultTurn: false, removed: state.removed + 1 },
    "assistente", `Retirada da última peça: ${state.assembled[state.assembled.length - 1].label}`);
}

export const revealEonSingle = (state: EonSingleState): EonSingleState =>
  log({ ...state, revealed: true }, "assistente", "Revelação da pista");

/** Linhas descritivas, na ordem em que ocorreram, sem escore nem interpretação. */
export function describeEon(state: EonSingleState, kind: EonKind): string[] {
  if (!hasEonCapture(state)) return [];
  const lines = [`Tela infantil aberta ${state.presentations} ${state.presentations === 1 ? "vez" : "vezes"}.`];
  lines.push(state.first ? `Primeira escolha: ${state.first}.` : "Nenhuma escolha registrada na tela.");
  if (kind === "sequence" || kind === "turn") {
    lines.push(state.assembled.length
      ? `Sequência ao encerrar: ${state.assembled.map(piece => piece.label).join(" → ")}.`
      : "Sequência ao encerrar: vazia.");
  }
  if (state.removed) lines.push(`Peças retiradas pela aplicadora: ${state.removed}.`);
  if (state.repeated) lines.push(`Toques repetidos em figura já colocada, não acrescentados à sequência: ${state.repeated}.`);
  if (state.revealed) lines.push("Pista revelada pela aplicadora.");
  if (state.events.length) {
    lines.push(`Ações em ordem: ${state.events.map(event => `${event.action} (${event.actor === "assistente" ? "assistente" : "tela"})`).join(" → ")}.`);
  }
  return lines;
}
