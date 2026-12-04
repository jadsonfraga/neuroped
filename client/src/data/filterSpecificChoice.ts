import { calculateEvidenceQuality, getAssessmentUse, isAcuteRiskContext, scaleCoversSelectedSignalExactly, type FilterContext, type RefinedScaleMatch } from "./advancedFilterLogic";
import { getQuestionCountInfo, PODIUM_QUESTION_CAP } from "./filterPodium";
import { sameClinicalConstruct } from "./filterPodiumComplementarity";

type Choice = { match: RefinedScaleMatch; signals: string[]; questions: number };
type Result = { state: "inactive" | "needs_age" | "needs_respondent" | "ready"; choices: Choice[]; uncovered: string[]; questionCount: number };

export type SpecificClinicalPurpose = "triagem" | "monitorizacao" | "seguimento";

/** A finalidade explícita vale somente para esta seleção; o perfil geral fica intacto. */
export function resolveSpecificClinicalContext(ctx: FilterContext, purpose: SpecificClinicalPurpose | null): FilterContext {
  return purpose && purpose !== ctx.assessmentUse ? {...ctx, assessmentUse: purpose} : ctx;
}

/** Narrow an already safety-filtered pool. Never expands or substitutes the safety flow. */
export function selectSpecificClinicalChoices(pool: readonly RefinedScaleMatch[], ctx: FilterContext): Result {
  const signals = [...new Set(ctx.selectedSignals ?? [])];
  const out: Result = {state:"inactive",choices:[],uncovered:signals,questionCount:0};
  if (!signals.length || isAcuteRiskContext(ctx)) return out;
  if (ctx.ageBand || ctx.ageInputInvalid || ctx.ageMonths == null || !Number.isInteger(ctx.ageMonths)) return {...out,state:"needs_age"};
  if (!ctx.respondente) return {...out,state:"needs_respondent"};
  const age = ctx.ageMonths;
  const respondent = ctx.respondente;
  const candidates = pool.flatMap(match => {
    const s = match.scale;
    const questions = getQuestionCountInfo(s).count;
    if (s.manualSelectionOnly || !s.appRoute || match.isBroadbandFallback || match.licenseRestricted || match.implementationStatus !== "complete" ||
        s.pendente_validacao_clinica || !s.respondente.includes(respondent) || s.ageMin > age || s.ageMax < age ||
        (ctx.assessmentUse && getAssessmentUse(s) !== ctx.assessmentUse) ||
        questions === null || questions > PODIUM_QUESTION_CAP) return [];
    const covered = signals.filter(signal=>scaleCoversSelectedSignalExactly(s,{queixas:ctx.queixas,selectedSignals:[signal]}));
    return covered.length ? [{match,signals:covered,questions}] : [];
  });
  out.state = "ready";
  const covered = new Set<string>();
  while (out.choices.length < 3) {
    const eligible = candidates.filter(c=>c.signals.some(s=>!covered.has(s)) &&
      out.questionCount+c.questions<=PODIUM_QUESTION_CAP &&
      !out.choices.some(p=>p.match.scale.id===c.match.scale.id || sameClinicalConstruct(p.match,c.match)));
    const gain = (c: Choice) => c.signals.filter(s=>!covered.has(s)).length;
    eligible.sort((a,b)=>gain(b)-gain(a) ||
      calculateEvidenceQuality(b.match.scale)-calculateEvidenceQuality(a.match.scale) ||
      b.match.relevanceScore-a.match.relevanceScore ||
      (a.match.scale.ageMax-a.match.scale.ageMin)-(b.match.scale.ageMax-b.match.scale.ageMin) ||
      a.questions-b.questions || (a.match.scale.id < b.match.scale.id ? -1 : a.match.scale.id > b.match.scale.id ? 1 : 0));
    const winner = eligible[0];
    if (!winner) break;
    out.choices.push(winner);
    out.questionCount += winner.questions;
    winner.signals.forEach(s=>covered.add(s));
  }
  out.uncovered = signals.filter(s=>!covered.has(s));
  return out;
}
