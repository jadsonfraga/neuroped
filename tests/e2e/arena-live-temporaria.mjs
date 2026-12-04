import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"),{
  port:0,apiHandler:createSyntheticClinicalApi({patients:"empty", userRole:"operator", primaryRole:"assistant"}),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({serviceWorkers:"block",acceptDownloads:true});
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(data=>{for (const [k,v] of Object.entries(data)) localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(server.origin+"/?next=%2Fneuropad-arena#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  const root=page.getByTestId("neuropad-arena");
  await root.waitFor();
  await root.getByText(/rodada fica apenas nesta tela/i).waitFor({timeout:3500});
  await root.getByTestId("faixa-9-11").click();
  await root.getByTestId("comecar-missao").click();
  await page.waitForFunction(()=>document.querySelector('[data-testid="arena-lobby"]')===null);
  const beforeReload=page.waitForEvent("dialog").then(async dialog=>{
    assert.equal(dialog.type(),"beforeunload"); await dialog.dismiss();
  });
  const reload=page.evaluate(()=>{window.location.reload();});
  await beforeReload; await reload;
  const canceled=page.waitForEvent("dialog").then(async dialog=>{
    assert.match(dialog.message(),/rodada temporária/); await dialog.dismiss();
  });
  const attempt=page.evaluate(()=>{window.location.hash="#/numeros";});
  await canceled; await attempt;
  await page.waitForURL(url=>url.hash==="#/neuropad-arena");
  await root.getByTestId("tab-leitura").click();
  const download=page.waitForEvent("download");
  await root.getByTestId("leitura-json").click();
  assert.equal((await download).suggestedFilename(),"arena-rodada.json");
  assert.equal(await page.evaluate(()=>localStorage.getItem("neuroped.arena.ficha.v1")),null);
  const confirm=page.waitForEvent("dialog").then(dialog=>dialog.accept());
  const leave=page.evaluate(()=>{window.location.hash="#/numeros";});
  await confirm; await leave;
  await page.getByRole("heading",{name:"Números",exact:true}).waitFor();
  await page.goto(server.origin+"/#/neuropad-arena");
  await root.getByTestId("faixa-5-6").waitFor();
  assert.equal(await root.getByTestId("faixa-5-6").getAttribute("aria-pressed"),"true");
  assert.equal(await page.evaluate(()=>localStorage.getItem("neuroped.arena.ficha.v1")),null);
  console.log("Arena LIVE: aviso inicial, voltar/cancelar com rodada preservada, exportar e sair sem armazenar no navegador.");
} finally {await browser?.close(); await server.close();}
