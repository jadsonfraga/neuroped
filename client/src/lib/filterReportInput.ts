import { getFilterSignalLabels } from "@/data/filterSignalState";

export const REPORT_INPUT_LIMIT = 12000;

const rules = [
  ["sono", "sono-inicio-demorado", /\b(?:demora (?:muito )?(?:a|para) dormir|dificuldade (?:para|de) iniciar o sono|latencia prolongada do sono)\b/],
  ["sono", "sono-despertares", /\b(?:despertares noturnos frequentes|(?:acorda|desperta) varias vezes (?:a noite|durante a noite))\b/],
  ["sono", "sono-sonolencia-diurna", /\b(?:sonolencia diurna|sono diurno|cochila durante o dia)\b/],
  ["tdah", "tdah-desatento", /\b(?:desatencao|dificuldade (?:para|de) manter a atencao)\b/],
  ["tdah", "tdah-distrai-facil", /\b(?:distrai-se facilmente|distrai com facilidade)\b/],
  ["tdah", "tdah-nao-espera", /\b(?:nao espera a vez|dificuldade (?:para|de) esperar a vez)\b/],
  ["linguagem", "linguagem-poucas-palavras", /\b(?:fala|usa) poucas palavras\b/],
  ["linguagem", "linguagem-nao-junta", /\bnao (?:junta|combina) palavras\b/],
  ["linguagem", "linguagem-gagueja", /\b(?:gagueja|gagueira)\b/],
  ["tea", "tea-nao-aponta", /\bnao aponta (?:para|pra) mostrar\b/],
  ["tea", "tea-ecolalia", /\b(?:ecolalia|repete falas como eco)\b/],
  ["epilepsia", "epilepsia-convulsao", /\b(?:teve convuls(?:ao|oes)|apresentou crise convulsiva)\b/],
] as const;

export interface ReportSignal {
  id: string;
  queixaId: string;
  label: string;
  evidence: string;
}

const uncertain = /\b(?:nega(?:m|va|da|do|das|dos)?|negacao|sem|ausencia de|nao (?:tem|ha|ocorre|refere|apresenta|foi)|nunca|investiga\w*|hipotese|suspeita|possivel|duvida|descartar|avaliar|monitorar|observar|risco de|historia familiar|antecedent\w*|na infancia|anteriormente|antigamente|no passado|previament\w*|apresentava|tinha|aos \w+ anos|resolvid\w*|em uso|medicad\w*|prescrit\w*|tratamento com)\b/;
const familySubject = /(?:^|:\s*)\s*(?:(?:a|o|sua|seu) )?(?:mae|pai|irma|irmao|avo|tia|tio|primo|prima)\s+(?!informa\b|relata\b|refere\b|descreve\b|conta\b)/;

function normalize(value: string): string {
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
}

/** Bounded, local matching. Unknown and ambiguous language stays for manual review. */
export function suggestReportSignals(value: string): ReportSignal[] {
  const matches = new Map<string, ReportSignal>();
  const clauses = value.slice(0, REPORT_INPUT_LIMIT).split(/\r?\n|[.!?;]+|\s*,\s*(?:mas|porém|contudo)\s+/iu);
  for (const part of clauses) {
    const evidence = part.trim();
    if (!evidence || evidence.length > 450) continue;
    const clause = normalize(evidence);
    if (uncertain.test(clause) || familySubject.test(clause)) continue;
    for (const [queixaId, id, alias] of rules) {
      if (matches.has(id) || !alias.test(clause)) continue;
      const label = getFilterSignalLabels([queixaId], [id])[0];
      if (label) matches.set(id, { id, queixaId, label, evidence });
    }
  }
  return [...matches.values()];
}
