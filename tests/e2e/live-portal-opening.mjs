// Chromium → Pages Worker → D1 descartável; prontuário, laudo e link sintéticos.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";
const base=new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname,"127.0.0.1");
assert.ok(process.env.LIVE_DISCOVERY_EMAIL.endsWith("@example.test"));
const scenario=process.env.PORTAL_OPENING_SCENARIO??"concurrent";
const maxViews=scenario==="remaining"?2:1;
const patientId="audit-patient-155";
const browser=await chromium.launch(auditBrowserLaunchOptions());
try {
 const context=await browser.newContext({serviceWorkers:"block"});
 await context.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
 await context.addInitScript(items=>{for(const [k,v] of Object.entries(items))localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
 const page=await context.newPage();
 const matches=(r,p,m)=>new URL(r.url()).pathname===p&&r.request().method()===m;
 await page.goto(new URL("/?next="+encodeURIComponent("/paciente/"+patientId)+"#/login",base).href);
 await page.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
 await page.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
 const login=page.waitForResponse(r=>matches(r,"/api/auth/login","POST"));
 await page.getByTestId("login-form").locator('button[type="submit"]').click();
 const reply=await login;
 assert.equal(reply.status(),200);
 const {accessToken}=await reply.json();
 await page.waitForURL(u=>u.hash==="#/paciente/"+patientId);
 const portal=page.getByTestId("family-portal-panel");
 const generate=portal.getByTestId("portal-gerar");
 const picker = portal.getByTestId("portal-documentos");
 const old = picker.getByTestId("portal-doc-audit-portal-doc-0");
 await old.waitFor();
 assert.equal(await picker.getByRole("checkbox").count(), 1);
 await old.check();
 await portal.getByTestId("portal-aberturas").fill(String(maxViews));
 assert.equal(await generate.isDisabled(),true);
 await portal.getByTestId("portal-revisado").check();
 const creation=page.waitForResponse(r=>matches(r,"/api/live/family-portal","POST"));
 await generate.click();
 const share = await creation;
 assert.equal(share.status(),201);
 const payload = share.request().postDataJSON();
 assert.deepEqual(payload.documentVersions, [{ id: "audit-portal-doc-0", versionId: "audit-portal-doc-0-v1" }]);
 const displayed=portal.getByTestId("portal-mensagem");
 await displayed.waitFor();
 const link=(await displayed.inputValue()).match(/https?:\/\/[^\s]+\/portal\.html#token=[A-Za-z0-9_.%-]+/)?.[0];
 assert.ok(link&&new URL(link).origin===base.origin,"o link fica no ambiente local");

 const fA=await browser.newContext({serviceWorkers:"block"});
 const fB=await browser.newContext({serviceWorkers:"block"});
 const api="/api/public-family-portal";
 const a=await fA.newPage(), b=await fB.newPage();
 for (const p of [a,b]) {
   await p.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
   const ready=p.waitForResponse(r=>matches(r,api,"GET"));
   await p.goto(link);
   const meta=await ready;
   assert.equal((await meta.json()).remainingViews,maxViews);
   await p.locator("#consent-card:not(.hidden)").waitFor();
   await p.locator("#consent").check();
 }
 const rendered = p=>p.locator("#content").getByText("Amostra fictícia liberada", {exact:true});
 if(scenario!=="concurrent"){
   const checks=[];
   a.on("request",r=>{if(new URL(r.url()).pathname===api) checks.push(r.method());});
   const stateCheck=a.waitForResponse(r=>matches(r,api,"GET"),{timeout:8000});
   await a.locator("#open-button").click();
   const expected={exhausted:429,remaining:200,unknown:503}[scenario];
   assert.equal((await stateCheck).status(),expected,"esperava conferência somente de metadados");
   assert.equal(await rendered(a).isVisible(),false);
   if (scenario==="remaining") {
     await a.getByText(/Para tentar de novo, confirme a autorização/).waitFor();
     assert.match(await a.locator("#views-info").innerText(),/mais 1 vez/);
     assert.equal(await a.locator("#consent").isChecked(),false);
     await a.locator("#open-button").click();
     await a.getByText(/Marque a autorização/).waitFor();
     assert.deepEqual(checks,["POST","GET"]);
     await a.locator("#consent").check();
     await a.locator("#open-button").click();
     await rendered(a).waitFor();
     assert.deepEqual(checks,["POST","GET","POST"]);
   } else {
     await a.locator("#error:not(.hidden)").waitFor();
     const message=await a.locator("#error-message").innerText();
     if (scenario==="exhausted") {
       assert.match(message,/sem mostrar o conteúdo/i);
       assert.match(message,/novo link/i);
     } else {
       assert.match(message,/Não deu para confirmar/i);
     }
     assert.deepEqual(checks,["POST","GET"]);
   }
   console.log(JSON.stringify({scenario,methods:checks}));
 } else {
   const responses=await Promise.all([a,b].map(async p=>{
     const r=p.waitForResponse(x=>matches(x,api,"POST"));
     await p.locator("#open-button").click();
     return (await r).status();
   }));
   assert.deepEqual([...responses].sort(),[200,429]);
   const ok=responses[0]===200?a:b, denied=ok===a?b:a;
   await rendered(ok).waitFor();
   await denied.locator("#error:not(.hidden)").waitFor();
   assert.equal(await rendered(denied).isVisible(),false);
   console.log(JSON.stringify({scenario:"concurrent-control",viewsRendered:1,statuses:[...responses].sort()}));
 }
} finally {await browser.close();}
