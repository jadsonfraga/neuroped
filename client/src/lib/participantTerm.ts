/**
 * Linguagem por faixa etária para quem participa da atividade (dossiê
 * 11/12/2026, item 18): criança até 11 anos, adolescente dos 12 aos 17 e
 * jovem adulto dos 18 aos 19 — sem infantilizar quem já não é criança.
 * Sem idade conhecida, mantém o padrão histórico dos fluxos do assistente.
 * Só muda o texto exibido; nenhum vocabulário de registro é alterado.
 */
export type ParticipantTerm = {
  /** "criança" | "adolescente" | "jovem adulto" */
  noun: string;
  /** "esta criança" | "este adolescente" | "este jovem adulto" */
  demonstrative: string;
  /** "a criança" | "o adolescente" | "o jovem adulto" */
  subject: string;
  /** "da criança" | "do adolescente" | "do jovem adulto" */
  genitive: string;
  adjust: string;
  screen: string;
  showStimulus: string;
  howResponds: string;
};

export function participantTerm(months?: number): ParticipantTerm {
  const noun = months === undefined || months < 144 ? "criança" : months < 216 ? "adolescente" : "jovem adulto";
  const demonstrative = noun === "criança" ? "esta criança" : `este ${noun}`;
  const subject = noun === "criança" ? "a criança" : `o ${noun}`;
  const genitive = noun === "criança" ? "da criança" : `do ${noun}`;
  const dative = noun === "criança" ? "à criança" : `ao ${noun}`;
  return {
    noun,
    demonstrative,
    subject,
    genitive,
    adjust: `Ajustar para ${demonstrative}`,
    screen: `Tela ${genitive}`,
    showStimulus: `Mostrar estímulo ${dative}`,
    howResponds: `Como ${subject} costuma responder`,
  };
}
