import assert from "node:assert/strict";
import { test } from "node:test";
import { socialMindRouteParam, leavesSocialMindRoute } from "../../client/src/features/social-mind/routeParams";

test("Pragmática recebe somente idade do link, não herda o paciente e protege troca de idade", () => {
  assert.equal(socialMindRouteParam("months", "#/pragmatica?months=48", ""), "48");
  assert.equal(socialMindRouteParam("months", "#/pragmatica?months=215", ""), "215");
  assert.equal(socialMindRouteParam("months", "#/pragmatica?months=216", ""), "");
  assert.equal(socialMindRouteParam("patientId", "#/pragmatica?months=48&patientId=synthetic", ""), "");
  assert.equal(socialMindRouteParam("months", "#/pragmatica", "?socialMind=1&months=48"), "");
  assert.equal(leavesSocialMindRoute("https://example.test/#/pragmatica?months=49","https://example.test/#/pragmatica?months=48",false),true);
  assert.equal(leavesSocialMindRoute("https://example.test/#/pragmatica?months=48","https://example.test/#/pragmatica?months=48",false),false);
});

test("seletor não inventa elegibilidade e mantém modalidade distinta de compreensão", async () => {
  const target="../../client/src/data/avaliarDireto";
  const {parseDirectAge, chooseDirectTool}=await import(target);
  assert.equal(parseDirectAge("0"),0);
  assert.equal(parseDirectAge("48.5"),null);
  assert.equal(parseDirectAge("251"),251);
  assert.equal(parseDirectAge("252"),null);
  const available=()=>true;
  assert.equal(chooseDirectTool({age:48,goal:"pragmatica",mode:"toque",allowed:available})?.href,"/pragmatica?months=48");
  assert.equal(chooseDirectTool({age:215,goal:"pragmatica",mode:"toque",allowed:available})?.href,"/pragmatica?months=215");
  assert.equal(chooseDirectTool({age:216,goal:"pragmatica",mode:"toque",allowed:available}),null);
  assert.equal(chooseDirectTool({age:48,goal:"pragmatica",mode:"toque",allowed:()=>false}),null);
  assert.equal(chooseDirectTool({age:23,goal:"interacao",mode:"observacao",allowed:available})?.href,"/so-tablet");
  assert.equal(chooseDirectTool({age:24,goal:"interacao",mode:"toque",allowed:available})?.href,"/eon-digital");
  assert.equal(chooseDirectTool({age:71,goal:"interacao",mode:"toque",allowed:available})?.href,"/eon-digital");
  assert.equal(chooseDirectTool({age:72,goal:"interacao",mode:"toque",allowed:available})?.href,"/social-mind?socialMind=1&months=72");
  assert.equal(chooseDirectTool({age:239,goal:"reconhecimento",mode:"toque",allowed:available})?.href,"/testes-reconhecimento");
  assert.equal(chooseDirectTool({age:240,goal:"reconhecimento",mode:"toque",allowed:available}),null);
  assert.equal(chooseDirectTool({age:84,goal:"quantidade",mode:"toque",allowed:available}),null);
  assert.equal(chooseDirectTool({age:18,goal:"letras",mode:"toque",allowed:available}),null);
});
