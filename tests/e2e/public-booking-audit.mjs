import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE,auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";
const base = new URL(process.env.LIVE_DISCOVERY_URL);
assert.equal(base.hostname,"127.0.0.1");
const lose=process.env.LOSE_RESPONSE==="1";
const browser=await chromium.launch(auditBrowserLaunchOptions());
try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:"block"});
  await ctx.addInitScript(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),ACCEPTED_FIRST_VISIT_STORAGE);
  await ctx.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
  const page=await ctx.newPage();
  page.setDefaultTimeout(12000);
  const q=new URLSearchParams({provider:process.env.AUDIT_SLUG,clinic:process.env.AUDIT_CLINIC});
  await page.goto(new URL("/#/agendar?"+q,base).href);
  await page.locator("#public-date").fill(process.env.AUDIT_DAY);
  await page.getByRole("button",{name:"Consultar horários",exact:true}).click();
  await page.getByRole("button",{name:"09:00",exact:true}).click();
  await page.locator("input[maxlength='120']").nth(0).fill("Criança fictícia de auditoria");
  await page.locator("input[maxlength='120']").nth(1).fill("Responsável fictício");
  await page.locator("input[type=email]").fill("responsavel@example.test");
  await page.locator("input[type='checkbox']").check();
  const submit=page.getByRole("button",{name:"Solicitar este horário",exact:true});
  await submit.click();
  const result=page.getByText("Código da reserva",{exact:true});
  if(lose){
    await page.getByText(/Não foi possível (solicitar o horário|confirmar a solicitação)/).first().waitFor();
    // The gateway asserts D1 already committed and truncates only the HTTP 201 body.
    await page.reload();
    await page.locator("#public-date").waitFor();
    const recover=page.getByRole("button",{name:"Recuperar código da reserva",exact:true});
    assert.equal(await recover.count(),1,"a tentativa gravada com resposta perdida deve oferecer recuperação após recarga");
    assert.equal(await submit.isEnabled(),false,"a tentativa pendente bloqueia nova reserva");
    const anonymous = await browser.newContext({serviceWorkers:"block"});
    await anonymous.addInitScript(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),ACCEPTED_FIRST_VISIT_STORAGE);
    await anonymous.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    try {
      const another = await anonymous.newPage();
      await another.goto(new URL("/#/agendar?"+q,base).href);
      await another.locator("#public-date").waitFor();
      assert.equal(await another.getByRole("button",{name:"Recuperar código da reserva",exact:true}).count(),0);
    } finally { await anonymous.close(); }
    const pending=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/public-booking"&&r.request().postDataJSON()?.action==="recover_booking");
    await recover.click();
    assert.equal((await pending).status(),200);
    await result.waitFor();
    assert.ok(await page.evaluate(()=>sessionStorage.getItem("neuroped:booking-token")));
    console.log("Chromium: recuperação manual do código depois de recarregar; sem reenviar a reserva.");
  } else {
    await result.waitFor();
    const token=await page.evaluate(()=>sessionStorage.getItem("neuroped:booking-token"));
    assert.ok(token);
    await page.reload();
    await result.waitFor();
    assert.equal(await page.evaluate(()=>sessionStorage.getItem("neuroped:booking-token")),token);
    console.log("Chromium: controle positivo; código exibido e preservado após recarga.");
  }
  if (process.env.NOTIFICATION_AMBIGUITY === "1") {
    const staff = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:"block"});
    await staff.addInitScript(s=>Object.entries(s).forEach(([k,v])=>localStorage.setItem(k,v)),ACCEPTED_FIRST_VISIT_STORAGE);
    await staff.route("**/*",r=>new URL(r.request().url()).origin===base.origin?r.continue():r.abort());
    const agenda=await staff.newPage();
    agenda.setDefaultTimeout(12_000);
    await agenda.goto(new URL("/?next=%2Fagenda#/login",base).href);
    await agenda.locator("#login-email").fill(process.env.LIVE_DISCOVERY_EMAIL);
    await agenda.locator("#login-password").fill(process.env.LIVE_DISCOVERY_PASSWORD);
    const login=agenda.waitForResponse(r=>new URL(r.url()).pathname==="/api/auth/login" && r.request().method()==="POST");
    await agenda.getByTestId("login-form").locator('button[type="submit"]').click();
    assert.equal((await login).status(),200);
    await agenda.waitForURL(u=>u.hash==="#/agenda");
    async function checkPending() {
      await agenda.getByRole("tab",{name:"Comunicação",exact:true}).click();
      const item=agenda.getByTestId("notification-item").filter({hasText:"Envio a conferir"});
      await item.getByText(/O provedor pode ter aceitado o e-mail/).waitFor();
      assert.equal(await item.count(),1);
      assert.equal(await item.getByRole("button",{name:/enviar|novamente|marcar enviada|copiar/i}).count(),0);
    }
    await checkPending();
    await agenda.reload();
    await checkPending();
    console.log("Chromium: sessão autenticada e recarga mostram envio a conferir, sem opções de duplicação.");
  }
}finally{await browser.close();}
