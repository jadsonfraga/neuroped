import {
  SOCIAL_MIND_DIRECT_MIN_MONTHS,
  SOCIAL_MIND_MAX_MONTHS,
  SOCIAL_MIND_MIN_MONTHS,
  isSocialMindAge,
} from "@shared/social-mind-contract";
import type { FilterContext } from "./advancedFilterLogic";
import { norm } from "./queixaMapping";

export const SOCIAL_MIND_ROUTE = "/social-mind";
export const SOCIAL_MIND_ROUTE_SCOPE = "socialMind";
export const SOCIAL_MIND_TITLE = "NeuroPed Social Mind";
export type SocialMindDiscoveryMode = "observation" | "direct" | "both";

const searchTerms = [
  "social mind",
  "pragmática",
  "teoria da mente",
  "cognição social",
  "ironia",
  "ironias",
  "sarcasmo",
  "inferência",
  "inferências",
  "comunicação social",
  "falsa crença",
  "falsas crenças",
  "perspectiva social",
  "duplo sentido",
].map(norm);

const socialSignals = new Set([
  "linguagem-inferencia",
  "linguagem-pragmatica-social",
  "social-nao-le-emocao",
  "social-sem-amigos",
  "tea-amizade-dificuldade",
  "tea-amizade-ingenua",
  "tea-amizades-instaveis",
  "tea-atencao-compartilhada",
  "tea-compreensao-regras-sociais",
  "tea-dificuldade-conversa",
  "tea-empatia-observada",
  "tea-gestos-funcionais",
  "tea-jogar-simbolico",
  "tea-linguagem-literal",
  "tea-nao-aponta",
  "tea-nao-aponta-social",
  "tea-pragmatica-contexto",
  "tea-pragmatica-conversa",
  "tea-pragmatica-piadas",
  "tea-pragmatica-turnos",
  "tea-regras-sociais-implicitas",
  "tea-resposta-social",
  "tea-vulnerabilidade-social",
]);

type DiscoveryFilter = Pick<FilterContext,
  "queixas" | "ageMonths" | "ageBand" | "ageInputInvalid" | "respondente" | "assessmentUse" | "selectedSignals"
> & {
  acuteRisk?: boolean;
  timeBudget?: number | null;
};

/** Contextual discovery without adding the module to the scale ranking. */
export function matchSocialMindDiscovery(
  context: DiscoveryFilter,
  query: string,
): { mode: SocialMindDiscoveryMode; months: number | null } | null {
  if (context.acuteRisk || context.ageInputInvalid || context.assessmentUse === "diagnostico" || context.timeBudget != null) return null;
  if (context.respondente && context.respondente !== "clinico" && context.respondente !== "teste_direto_crianca") return null;
  const normalizedQuery = ` ${norm(query).replace(/[^\w]+/g, " ")} `;
  const matchesQuery = searchTerms.some((term) => normalizedQuery.includes(` ${term} `));
  const matchesProfile = context.selectedSignals?.length
    ? context.selectedSignals.some((signal) => socialSignals.has(signal))
    : context.queixas.some((complaint) => complaint === "tea" || complaint === "social");
  if (!matchesQuery && !matchesProfile) return null;

  const months = context.ageMonths ?? null;
  if (months !== null && !isSocialMindAge(months)) return null;
  const min = months ?? context.ageBand?.min ?? SOCIAL_MIND_MIN_MONTHS;
  const max = months ?? context.ageBand?.max ?? SOCIAL_MIND_MAX_MONTHS;
  const observation = min < SOCIAL_MIND_DIRECT_MIN_MONTHS
    && max >= SOCIAL_MIND_MIN_MONTHS && context.respondente !== "teste_direto_crianca";
  const direct = min <= SOCIAL_MIND_MAX_MONTHS && max >= SOCIAL_MIND_DIRECT_MIN_MONTHS;
  if (!observation && !direct) return null;
  return { mode: observation && direct ? "both" : observation ? "observation" : "direct", months };
}

export function socialMindHref(months?: number | null, patientId?: string, focus?: "pragmatics"): string {
  // Wouter preserves the old search when a link has no query string.
  // Every entry replaces it, including entries without a patient or age.
  const query = new URLSearchParams({ [SOCIAL_MIND_ROUTE_SCOPE]: "1" });
  if (months != null && isSocialMindAge(months)) query.set("months", String(months));
  if (patientId) query.set("patientId", patientId);
  if (focus) query.set("focus", focus);
  return `${SOCIAL_MIND_ROUTE}?${query.toString()}`;
}
