import { consumeTodayVisitHandoff, stageTodayVisitHandoff } from "../../client/src/lib/todayVisitHandoff";
import test from "node:test";
import assert from "node:assert/strict";
import { canOpenTodayVisit, resolveTodayVisit } from "../../client/src/lib/todayVisit";
import type { Appointment, OperationsDashboard } from "../../shared/operations";
const visit = {id:"visit-1",patientId:"patient-1",providerUserId:"doctor-1",status:"confirmed"} as Appointment;
const scope = {clinicId:"clinic-1",userId:"doctor-1"};
const board = {appointments:[visit],access:{clinicId:"clinic-1",actorUserId:"doctor-1",providerUserId:"doctor-1",delegated:false}} as OperationsDashboard;
test("vínculo vem da agenda, nunca do paciente indicado na URL",()=>{
  assert.equal(resolveTodayVisit(board,visit.id,scope,null),visit);
  assert.equal(resolveTodayVisit(board,visit.id,scope,"patient-2"),null);
  assert.equal(resolveTodayVisit(board,"inexistente",scope,null),null);
});
test("recusa outra conta, outra clínica, agenda delegada e vínculo duplicado",()=>{
  assert.equal(resolveTodayVisit(board,visit.id,{...scope,clinicId:"clinic-2"},null),null);
  assert.equal(resolveTodayVisit(board,visit.id,{...scope,userId:"doctor-2"},null),null);
  assert.equal(resolveTodayVisit({...board, access:{...board.access,delegated:true}},visit.id,scope,null),null);
  assert.equal(resolveTodayVisit({...board, appointments:[visit,visit]},visit.id,scope,null),null);
});
test("não abre prontuário sem vínculo ou em estado incompatível",()=>{
  assert.equal(canOpenTodayVisit({...visit,patientId:null}),false);
  for(const status of ["requested","cancelled","no_show"] as const) assert.equal(canOpenTodayVisit({...visit,status}),false);
});


test("rascunho temporário exige a mesma sessão, clínica, pessoa e consulta", () => {
  const scope = {userId:"u", clinicId:"c", patientId:"p", appointmentId:"a", sessionEpoch:1};
  const note = "Observação sintética, sem alteração";
  for (const other of [{userId:"u2"}, {clinicId:"c2"}, {patientId:"p2"}, {appointmentId:"a2"}, {sessionEpoch:2}]) {
    assert.equal(stageTodayVisitHandoff(scope,note), true);
    assert.equal(consumeTodayVisitHandoff({...scope,...other}), null);
    assert.equal(consumeTodayVisitHandoff(scope), null);
  }
  assert.equal(stageTodayVisitHandoff(scope,note), true);
  assert.equal(consumeTodayVisitHandoff(scope), note);
  assert.equal(consumeTodayVisitHandoff(scope), null);
});
