import assert from "node:assert/strict";
import test from "node:test";
import { createPatientCheck, createHistory, createWorkbook, listZip } from "../../client/public/historico-boaconsulta/history-core.js";

test("só confirma identificador exato e único no cadastro", () => {
  const status=(rows,target)=>{const c=createPatientCheck(target);for(const row of rows)c.add(row,0);return c.status();};
  assert.equal(status([["001"],["1"]], "001"), "unique");
  assert.equal(status([["1"]], "001"), "missing");
  assert.equal(status([["001"],["001"]], "001"), "duplicate");
  assert.equal(status([["paciente abc"]], "Paciente ABC"), "missing");
});
test("agrupa linhas apenas pelo ID explícito da receita; agenda futura nunca vira consulta", () => {
  const h=createHistory("001","2026-12-02");
  const rx={kind:"prescription",patient:0,date:1,id:2,status:-1};
  const agenda={kind:"agenda",patient:0,date:1,id:-1,status:2};
  for(const row of [["001","02/11/2026","R1"],["001","02/11/2026","R1"],["001","02/11/2026",""],["001","02/11/2026",""],["1","02/11/2026","R1"],["001","31/11/2026","R2"]]) h.add(rx,row);
  h.add(agenda,["001","03/12/2026","Confirmado"]);
  h.add(agenda,["001","01/12/2026","Cancelado"]);
  const r=h.result();
  assert.equal(r.invalidDates,1);
  assert.equal(r.unlinkedPrescriptions,2);
  assert.equal(r.prescriptionRows,4);
  assert.equal(r.confirmedPrescriptionGroups,1);
  assert.equal(r.futureAgenda,1);
  assert.deepEqual(r.events.map(x=>[x.date,x.rows,x.status]),[["2026-12-03",1,"Confirmado"],["2026-12-01",1,"Cancelado"],["2026-11-02",1,""],["2026-11-02",1,""],["2026-11-02",2,""]]);
  assert.equal(r.events.filter(x=>x.prescriptionLine===true).length,2);
});
test("não agrupa IDs de receita com datas incompatíveis",()=>{
  const h=createHistory("A","2026-12-02"); const map={kind:"prescription",patient:0,date:1,id:2,status:-1};
  h.add(map,["A","2026-01-01","R1"]); h.add(map,["A","2026-01-02","R1"]);
  assert.equal(h.result().confirmedPrescriptionGroups,0);
  assert.equal(h.result().conflictingPrescriptionRows,2);
});
test("rejeita segundos inválidos em datas ISO e brasileiras",()=>{
  const history=createHistory("A","2026-12-02");
  const mapping={kind:"prescription",patient:0,date:1,id:2};
  history.add(mapping,["A","2026-12-01T09:10:60","R1"]);
  history.add(mapping,["A","01/12/2026 09:10:99","R2"]);
  history.add(mapping,["A","01/12/2026 09:10:59","R3"]);
  const report=history.result();
  assert.equal(report.invalidDates,2);
  assert.deepEqual(report.events.map(event=>event.code),["R3"]);
});
test("preserva segundos e milissegundos ao conciliar horários equivalentes em texto e XLSX",()=>{
  const history=createHistory("A","2026-12-02");
  const mapping={kind:"prescription",patient:0,date:1,id:2};
  for(const row of [
    ["A","2026-12-01T09:10:10","R1"], ["A","01/12/2026 09:10:55","R1"],
    ["A","2026-12-01T09:10:10.123","R2"], ["A",46357.382061620374,"R2"],
    ["A","2026-12-01T09:10:10.123","R3"], ["A",46357.3820616088,"R3"],
    ["A","2026-12-01T09:10","R4"], ["A","01/12/2026 09:10:00","R4"],
  ])history.add(mapping,row);
  const report=history.result();
  assert.equal(report.conflictingPrescriptionRows,4);
  assert.deepEqual(report.events.map(({code,rows})=>[code,rows]),[["R3",2],["R4",2]]);
});
test("ZIP inválido não é listado como exportação vazia",async()=>{
  await assert.rejects(listZip(new Blob(["not a zip"])));
  await assert.rejects(createWorkbook(new Blob(["not an xlsx"])));
});
