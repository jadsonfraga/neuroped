import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 0,
  apiHandler: createSyntheticClinicalApi({patients: "empty", userRole: "professional", primaryRole: "professional"}),
});
let browser;
try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({viewport:{width:390,height:844}, hasTouch:true, serviceWorkers:"block", acceptDownloads:true});
  await context.route("**/*", route => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript(data => {
    for (const [key,value] of Object.entries(data)) localStorage.setItem(key,value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.goto(server.origin + "/#/tde2");
  await page.waitForURL(url => url.hash.startsWith("#/login"));
  await page.goto(server.origin + "/?next=%2Ftde2#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.getByRole("heading",{name:"Ficha pedagógica autoral",exact:true}).waitFor();
  await page.getByTestId("input-child-age").fill("9");
  await page.getByTestId("age-group-8-9").click();
  await page.getByTestId("button-start").click();
  assert.ok(await page.getByTestId("button-submit").isDisabled());
  await page.getByTestId("card-item-0-0").getByText("Não observado",{exact:true}).click();
  await page.getByTestId("card-item-0-1").getByText("0 — Não consegue",{exact:true}).click();
  assert.ok(await page.getByTestId("button-submit").isDisabled(), "resposta pontuada sem origem não pode ser revisada");
  await page.getByTestId("origin-0-1").selectOption("observada");
  await page.getByTestId("button-submit").click();
  await page.getByText("Ficha pedagógica autoral",{exact:true}).waitFor();
  await page.getByText(/Ficha autoral, não padronizada, sem escore normativo/).first().waitFor();
  for (const answer of ["Não observado","Sem registro nesta aplicação"]){
    assert.ok(await page.getByText(answer,{exact:true}).count()>0,answer);
  }
  assert.ok(await page.getByText("Não consegue · origem: observada pelo profissional",{exact:true}).count()>0,"resposta pontuada sem origem gravada");
  assert.equal(await page.getByText("TDE-2 Adaptado",{exact:true}).count(),0);
  const download = page.waitForEvent("download");
  await page.getByTestId("button-print-report").click();
  const file=await download;
  assert.match(file.suggestedFilename(),/^ficha-pedag[oó]gica-autoral-resultado-premium\.pdf$/i);
  const path=await file.path();
  assert.ok(path);
  assert.equal((await readFile(path)).subarray(0,5).toString(),"%PDF-");
  if(process.env.PEDAGOGICAL_PDF_OUTPUT) await file.saveAs(process.env.PEDAGOGICAL_PDF_OUTPUT);
  console.log("Ficha autoral: aplicação parcial, três estados distintos e PDF baixado em Chromium.");
} finally { await browser?.close(); await server.close(); }
