import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dist=ensureClientBuild(process.cwd(),"authenticated");
const clinician=await startStaticServer(dist,{port:0,apiHandler:createSyntheticClinicalApi({patients:"empty",userRole:"professional",primaryRole:"professional"})});
const operator=await startStaticServer(dist,{port:0,apiHandler:createSyntheticClinicalApi({patients:"empty",userRole:"operator",primaryRole:"assistant"})});
let browser;
try {
  browser=await chromium.launch(auditBrowserLaunchOptions());
  async function login(server){
    const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:"block"});
    await ctx.route("**/*",route=>new URL(route.request().url()).origin===server.origin?route.continue():route.abort());
    await ctx.addInitScript(o=>{for(const [k,v] of Object.entries(o)) localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
    const p=await ctx.newPage();p.setDefaultTimeout(12000);
    await p.goto(server.origin+"/#/avaliar-direto");
    await p.waitForURL(u=>u.hash.startsWith("#/login"));
    await p.goto(server.origin+"/?next=%2Favaliar-direto#/login");
    await p.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await p.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await p.getByTestId("login-form").locator('button[type="submit"]').click();
    await p.getByTestId("avaliar-direto").waitFor();
    return p;
  }
  async function run(p, age, goal, mode){
    const root=p.getByTestId("avaliar-direto");
    await root.getByLabel("Idade em meses completos").fill(String(age));
    await root.getByLabel("O que observar").selectOption(goal);
    await root.getByLabel("Como a criança pode responder").selectOption(mode);
    await root.getByRole("button",{name:"Encontrar atividade"}).click();
  }
  const p=await login(clinician);
  const mutations=[];p.on("request",r=>{if(/^(POST|PATCH|PUT|DELETE)$/.test(r.method())&&new URL(r.url()).pathname.startsWith("/api/"))mutations.push(new URL(r.url()).pathname);});
  await run(p,48,"pragmatica","toque");
  const card=p.getByRole("region",{name:"Atividade compatível"});
  await p.getByText(/não demonstram por si só que a criança compreendeu/).waitFor();
  await card.getByText(/Destino do registro/).waitFor();
  await card.getByRole("link",{name:"Abrir Pragmática"}).click();
  await p.waitForURL(u=>u.hash==="#/pragmatica?months=48");
  const age=p.getByTestId("social-mind").getByLabel("Idade cronológica em meses");
  await age.waitFor();
  assert.equal(await age.inputValue(),"48");
  assert.ok(!(new URL(p.url()).hash.includes("patientId")));
  await p.goBack();
  const root=p.getByTestId("avaliar-direto");await root.waitFor();
  assert.equal(await root.getByLabel("Idade em meses completos").inputValue(),"48");
  assert.equal(await root.getByLabel("Como a criança pode responder").inputValue(),"toque");
  await card.getByRole("link",{name:"Abrir Pragmática"}).waitFor();
  await run(p,215,"pragmatica","toque");
  await card.getByRole("link",{name:"Abrir Pragmática"}).click();
  await age.waitFor();
  assert.equal(await age.inputValue(),"215");
  await p.goBack();await root.waitFor();
  await run(p,216,"pragmatica","toque");
  await root.getByText(/24 a 215 meses/).waitFor();
  assert.equal(await root.getByRole("link",{name:"Abrir Pragmática"}).count(),0);
  await run(p,84,"quantidade","toque");
  await root.getByText(/não testa quantidade/).waitFor();
  assert.equal(await root.getByRole("link",{name:"Abrir Números"}).count(),0);
  assert.deepEqual(mutations,[]);
  const q=await login(operator);
  await run(q,48,"pragmatica","toque");
  await q.getByText(/Nenhuma atividade compatível/).waitFor();
  await run(q,48,"interacao","toque");
  await q.getByRole("link",{name:"Abrir EON Digital"}).waitFor();
  console.log("Avaliar direto: papéis preservados, 48/215/216 meses, retorno, quantidade sem falsa equivalência e zero mutações.");
} finally { await browser?.close();await clinician.close();await operator.close(); }
