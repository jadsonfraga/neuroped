import assert from "node:assert/strict";
import test from "node:test";
import { selectSpecificClinicalChoices } from "../../client/src/data/filterSpecificChoice";
import type { RefinedScaleMatch } from "../../client/src/data/advancedFilterLogic";

function row(id: string, tags: string[], overrides: Partial<RefinedScaleMatch["scale"]> = {}): RefinedScaleMatch {
  return {
    scale: { id, name:id, fullName:id, ageMin:84, ageMax:107, queixas:["sono"], respondente:["pais"], prioridade:"triagem",
      tempo:"5 min", description:"Instrumento fictício", verifiedItemCount:24, assessmentUse:"triagem", signalTags:tags,
      appRoute:"/generic-scale/"+id, ...overrides },
    relevanceScore:70, clinicalReason:"", warningFlags:[], tier:"gold", confidenceLevel:70,
    implementationStatus:"complete", implementationLabel:"", applicationMode:"questionario_pais", licenseRestricted:false
  };
}
const start = "demora para adormecer", wake = "despertares noturnos";
const primary = row("a-inicio", [start]);
const redundant = row("b-inicio", [start]);
const older = row("d-idade", [wake], {ageMin:108});
const school = row("e-informante", [wake], {respondente:["professor"]});
const purpose = row("f-finalidade", [wake], {assessmentUse:"monitorizacao"});
const pending = row("g-pendente", [wake], {pendente_validacao_clinica:true});
const large = row("h-carga", [wake], {verifiedItemCount:98});
const baseline = [primary, redundant, older, school, purpose, pending, large];
const ctx = {queixas:["sono"], ageMonths:107, respondente:"pais", assessmentUse:"triagem", selectedSignals:[start,wake]} as const;
const input = {...ctx, queixas:[...ctx.queixas], selectedSignals:[...ctx.selectedSignals]};

test("aplica elegibilidade antes da relevância e não força complemento",()=>{
  const out=selectSpecificClinicalChoices(baseline,input);
  assert.deepEqual(out.choices.map(c=>c.match.scale.id),["a-inicio"]);
  assert.deepEqual(out.uncovered,[wake]); assert.equal(out.questionCount,24);
  const add=row("c-despertares",[wake]);
  const withComplement=selectSpecificClinicalChoices([...baseline,add].reverse(),input);
  assert.deepEqual(withComplement.choices.map(c=>c.match.scale.id),["a-inicio","c-despertares"]);
  assert.deepEqual(withComplement.uncovered,[]); assert.equal(withComplement.questionCount,48);
});
test("exige idade exata e respondente, não interfere em fluxo agudo",()=>{
  assert.equal(selectSpecificClinicalChoices(baseline,{...input,ageMonths:null}).state,"needs_age");
  assert.equal(selectSpecificClinicalChoices(baseline,{...input,respondente:null}).state,"needs_respondent");
  assert.equal(selectSpecificClinicalChoices(baseline,{...input,queixas:["sono","suicidio"]}).state,"inactive");
});
