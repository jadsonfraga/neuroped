import assert from "node:assert/strict";
import test from "node:test";
import { bandFor, compareContext, putReport, clinicalLines, type FioReport } from "../../client/src/features/fio-clinico/core";
const base: FioReport = {source:"responsável",visit:"inicial",date:"2026-12-08",context:"casa",situation:"mochila",priority:"Iniciar a rotina",example:"Preparou a mochila",support:"Dois lembretes e lista visual",state:"com ajuda"};
test("três experiências e limites sem arredondamento",()=>{
 assert.deepEqual([11,12,71,72,143,144,215,216,144.5].map(bandFor),[null,"primeiros","primeiros","escola","escola","adolescente","adolescente",null,null]);
});
test("retomada substitui apenas a mesma resposta e PRÉ preserva divergência",()=>{
 let r=putReport([],base);
 r=putReport(r,{...base,example:"Novamente a mochila"});
 r=putReport(r,{...base,source:"adolescente",state:"não observei",example:""});
 assert.equal(r.length,2);
 assert.equal(clinicalLines(r,"inicial").length,2);
 assert.match(clinicalLines(r,"inicial")[1],/adolescente.*não observei/);
});
test("mudança de apoio é explicitada, não deduz melhora",()=>{
 const next={...base,visit:"retorno" as const,date:"2026-12-12",state:"sozinho" as const,support:"Lista visual"};
 assert.match(compareContext(base,next),/Apoio informado mudou/);
 for(const change of [{context:"escola"},{source:"adolescente" as const},{situation:"almoço"},{state:"prefiro não responder" as const},{example:""}]){
  assert.match(compareContext(base,{...next,...change}),/^Não comparável/);
 }
});
test("PRÉ não mistura estação da clínica com relatos domiciliares",()=>{
 const clinical: FioReport={...base,source:"observação da assistente",context:"clínica",situation:"amesa",state:"não demonstrou nesta oportunidade",example:"",support:""};
 assert.equal(clinicalLines([base, {...base,source:"adolescente"},clinical],"inicial").length,3);
 assert.match(compareContext(base, {...clinical,visit:"retorno",date:"2026-12-12"}),/^Não comparável/);
});
