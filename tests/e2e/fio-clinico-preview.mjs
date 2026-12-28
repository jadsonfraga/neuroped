import assert from "node:assert/strict";
import { createServer } from "vite";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

process.env.VITE_FIO_CLINICO_PREVIEW = "1";
const app = await createServer({server:{host:"127.0.0.1",port:0}});
await app.listen();
const origin = app.resolvedUrls.local[0].replace(/\/$/,"");
const api = await startStaticServer("client/public",{port:0,apiHandler:createSyntheticClinicalApi({patients:"empty",userRole:"operator",multiTenant:true})});
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for(const [width,band] of [[320,"primeiros"],[768,"escola"],[1024,"adolescente"]]){
    const ctx=await browser.newContext({viewport:{width,height:800},serviceWorkers:"block"});
    const writes=[];
    await ctx.addInitScript(s=>{for(const [k,v] of Object.entries(s)) localStorage.setItem(k,v);},ACCEPTED_FIRST_VISIT_STORAGE);
    await ctx.route("**/*",route=>{
      const r=route.request(), url=new URL(r.url());
      if(url.origin!==origin) return route.abort();
      if(!url.pathname.startsWith("/api/")) return route.continue();
      if(!url.pathname.startsWith("/api/auth/")&&!["GET","HEAD","OPTIONS"].includes(r.method())){
        writes.push(r.method()+" "+url.pathname);return route.abort();
      }
      return route.fetch({url:api.origin+url.pathname+url.search}).then(response=>route.fulfill({response}));
    });
    const page=await ctx.newPage();
    await page.goto(origin+"/?next=%2Fpre-consulta#/login");
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator('button[type="submit"]').click();
    await page.waitForURL(url=>url.hash==="#/pre-consulta");
    await page.goto(origin+"/#/pre-consulta?fioDemo=1");
    await page.getByRole("heading",{name:"Fio Clínico · prévia sintética"}).waitFor({timeout:20000});
    const field=(name)=>page.getByLabel(name,{exact:true});
    const button=(name)=>page.getByRole("button",{name,exact:true});
    await field("Experiência fictícia").selectOption(band);
    await field("O que quer conversar?").selectOption({index:1});
    await field("O que aconteceu?").selectOption("com ajuda");
    await field("Exemplo fictício").selectOption({index:1});
    await field("Apoio observado").selectOption({index:1});
    await button("Conferir e manter nesta simulação").click();
    await button("Conferir e manter nesta simulação").click();
    await page.getByRole("region",{name:"Cartão desta fonte"}).waitFor();
    if(band==="adolescente"){
      await button("adolescente").click();
      assert.equal(await page.getByRole("region",{name:"Cartão desta fonte"}).count(),0);
      await field("O que aconteceu?").selectOption("prefiro não responder");
      await button("Conferir e manter nesta simulação").click();
    }
    await button("observação da assistente").click();
    assert.equal(await button("Conferir e manter nesta simulação").isDisabled(),true);
    await field("Estação mediada disponível").selectOption({index:1});
    await field("O que aconteceu?").selectOption("com ajuda");
    await field("Exemplo fictício").selectOption({index:1});
    await field("Apoio observado").selectOption({index:1});
    await button("Conferir e manter nesta simulação").click();
    await button("PRÉ").click();
    const summary=page.getByRole("region",{name:"Resumo sintético para o médico"});
    assert.equal(await summary.locator("li").count(),band==="adolescente"?3:2);
    assert.match(await summary.innerText(),/observação da assistente · clínica/);
    await field("Momento da simulação").selectOption("retorno");
    await button("responsável").click();
    await field("O que aconteceu?").selectOption("sozinho");
    await field("Exemplo fictício").selectOption({index:1});
    await field("Apoio observado").selectOption("Sem lembrete adicional");
    await button("Conferir e manter nesta simulação").click();
    await button("PRÉ").click();
    assert.match(await summary.innerText(),/Apoio informado mudou/);
    assert.deepEqual(writes,[]);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    await page.reload();
    assert.equal(await page.getByRole("region",{name:"Cartão desta fonte"}).count(),0);
    await ctx.close();
    console.log(band,width,"px: primeira consulta, PRÉ, retorno, isolamento da simulação OK");
  }
} finally {await browser.close();await api.close();await app.close();}
