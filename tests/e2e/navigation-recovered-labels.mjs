import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const api = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"),{port:0,apiHandler:createSyntheticClinicalApi({patients:"empty",userRole:"admin",multiTenant:true})});
const browser = await chromium.launch(auditBrowserLaunchOptions());
try{
  for(const width of [1440,974,320]){
    const c=await browser.newContext({viewport:{width,height:width===974?521:800},serviceWorkers:"block"});
    try{
      c.setDefaultTimeout(7500);
      await c.addInitScript(s=>{for(const[k,v] of Object.entries(s))localStorage.setItem(k,v)},ACCEPTED_FIRST_VISIT_STORAGE);
      await c.route("**/*",r=>new URL(r.request().url()).origin===api.origin?r.continue():r.abort());
      const page=await c.newPage();
      await page.goto(api.origin+"/?next=%2F#/login");
      await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
      await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
      await page.getByTestId("login-form").locator('button[type="submit"]').click();
      await page.waitForURL(url=>url.hash==="#/"||url.hash==="");
      async function showNav(group){
        const nav=page.locator('#sidebar-nav');
        await nav.waitFor();
        if(width<1024){
          const button=page.getByTestId("button-mobile-menu");
          await button.waitFor();
          if(await button.getAttribute('aria-expanded')!=="true") await button.click();
          await page.getByRole("dialog",{name:"Menu de navegação",exact:true}).waitFor();
        }
        const section=nav.getByRole("button",{name:group,exact:true});
        if(await section.getAttribute("aria-expanded")==="false")await section.click();
        return nav;
      }
      await showNav("ATENDIMENTO");
      const amanda=page.locator(".np-app-sidebar").getByRole("link",{name:"Amanda · Observação por idade",exact:true});
      assert.equal(await amanda.count(),1);
      await amanda.click();
      await page.waitForURL(url=>url.hash.startsWith("#/amanda"),{timeout:10000});
      const nextNav=await showNav("TRIAGEM E FERRAMENTAS");
      const triage=nextNav.getByRole("link",{name:/Triar sem cadastrar/}).first();
      await triage.click();
      await page.waitForURL(url=>url.hash.startsWith("#/filtro-escalas"),{timeout:10000});
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
      console.log(width,"px: menu Amanda e triagem sem cadastro abrem os destinos corretos.");
    }finally{await c.close();}
  }
}finally{await browser.close();await api.close();}
