/**
 * Registro em memória dos toques feitos na tela infantil do DIRECT-5 quando a tarefa é
 * aberta de dentro da Amanda. Funções puras: nada é enviado, salvo ou pontuado.
 * A tela é compartilhada, então um toque não prova quem o fez.
 */
export const DIRECT_TAP_LIMIT = 24;

export type DirectTap = { round: number; presentation: number; value: string };
export type DirectCapture = { presentations: number; round: number; taps: readonly DirectTap[] };

export const emptyDirectCapture: DirectCapture = { presentations: 0, round: 0, taps: [] };

/** Tarefas com regras sucessivas. O rótulo é só para a aplicadora; a criança vê apenas "Rodada n de m". */
export const directRules: Readonly<Record<string, readonly string[]>> = {
  "d5-48-06": ["Primeira regra · vermelho", "Segunda regra · azul"],
};

export const hasDirectCapture = (capture?: DirectCapture): boolean =>
  Boolean(capture && (capture.presentations > 0 || capture.taps.length > 0));

/** Cada abertura da tela infantil conta como uma apresentação; as seguintes são reapresentações. */
export const openDirect = (capture: DirectCapture): DirectCapture =>
  ({ ...capture, presentations: capture.presentations + 1 });

export function tapDirect(capture: DirectCapture, value: string): DirectCapture {
  if (capture.taps.length >= DIRECT_TAP_LIMIT) return capture;
  return { ...capture, taps: [...capture.taps, { round: capture.round, presentation: capture.presentations, value }] };
}

/** A rodada só avança; reabrir a tela continua na rodada corrente. */
export function advanceDirectRound(capture: DirectCapture, rounds: number): DirectCapture {
  return capture.round + 1 < rounds ? { ...capture, round: capture.round + 1 } : capture;
}

function sequence(taps: readonly DirectTap[]): string {
  if (!taps.length) return "nenhum toque";
  const presentations = [...new Set(taps.map(tap => tap.presentation))].sort((a, b) => a - b);
  return presentations.map(presentation => {
    const values = taps.filter(tap => tap.presentation === presentation).map(tap => tap.value).join(" → ");
    return presentation <= 1 ? values : `reapresentação ${presentation - 1}: ${values}`;
  }).join(" · ");
}

/** Linhas descritivas, na ordem em que ocorreram, sem escore nem interpretação. */
export function describeDirect(capture: DirectCapture, rules?: readonly string[]): string[] {
  if (!hasDirectCapture(capture)) return [];
  const lines = [`Tela infantil aberta ${capture.presentations} ${capture.presentations === 1 ? "vez" : "vezes"}.`];
  if (rules?.length) {
    rules.forEach((label, round) => {
      const started = round <= capture.round;
      const taps = capture.taps.filter(tap => tap.round === round);
      lines.push(`${label}: ${started ? sequence(taps) : "rodada não iniciada"}.`);
    });
  } else {
    lines.push(`Seleções em ordem: ${sequence(capture.taps)}.`);
  }
  if (capture.taps.length >= DIRECT_TAP_LIMIT) lines.push(`Limite de ${DIRECT_TAP_LIMIT} seleções atingido.`);
  return lines;
}
