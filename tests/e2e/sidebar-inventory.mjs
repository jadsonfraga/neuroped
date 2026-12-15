import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { featuredNavigation, isMenuVisible, navSections } from "../../client/src/data/navigation.ts";
import { canRenderNavigationItem } from "../../client/src/security/routeGuardPolicy.ts";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const mode = process.argv[2] === "before" ? "before" : "after";
const out = process.argv[3] || "/tmp/sidebar-proof";
await mkdir(out,{recursive:true});
const server = await startStaticServer("dist/public",{port:0,apiHandler:createSyntheticClinicalApi({patients:"empty",appOwner:true})});
const browser = await chromium.launch(auditBrowserLaunchOptions());
const entries = [...featuredNavigation,...navSections.flatMap(s=>s.items)];
const eligible = (href) => canRenderNavigationItem({path:href,accessMode:"remote",isAuthenticated:true,isLoading:false,userRole:"admin",userIsAppOwner:true,localPinConfigured:false,localPinUnlocked:false});
const expected=[...new Set(entries.filter(i=>isMenuVisible(i)&&eligible(i.href)).map(i=>i.href)), "/configuracoes","https://drjadsoneye.lovable.app"].sort();
const reports=[];
try {
  for (const [kind,width,height] of [["desktop",1440,900],["mobile",390,844],["mobile-320",320,640],["janela-baixa",974,521]]) {
    if (mode==="before" && !["desktop","mobile"].includes(kind)) continue;
    const context = await browser.newContext({viewport:{width,height},reducedMotion:"reduce",serviceWorkers:"block", colorScheme:"light"});
    await context.addInitScript(v => { for(const [k,value] of Object.entries(v))localStorage.setItem(k,value); localStorage.setItem("neuroped:sidebar-collapsed","0"); },ACCEPTED_FIRST_VISIT_STORAGE);
    await context.route("**/*",r=>r.request().url().startsWith(server.origin+"/")?r.continue():r.abort());
    const page = await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.goto(server.origin+"/?next=%2Fajuda#/login");
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator("button[type=submit]").click();
    await page.getByTestId("link-session-settings").waitFor({state:"attached"});
    const trigger=page.getByTestId("button-mobile-menu");
    if(width<1024) await trigger.click();
    const side=page.locator(".np-app-sidebar");
    const nav=side.locator("#sidebar-nav");
    await nav.getByRole("button",{name:"REFERÊNCIA",exact:true}).waitFor();
    await side.locator(".np-sidebar-scroll").evaluate(e=>e.scrollTo(0,0));
    await side.screenshot({path:out+"/"+mode+"-"+kind+".png",animations:"disabled"});
    const groups=await nav.locator("button[aria-expanded]").all();
    for(const group of groups) if(await group.getAttribute("aria-expanded")==="false") await group.click();
    await page.waitForFunction(()=>Array.from(document.querySelectorAll("#sidebar-nav button[aria-expanded]")).every(b=>b.getAttribute("aria-expanded")==="true"));
    const report=await side.evaluate(root=>{
      const scroller=root.querySelector(".np-sidebar-scroll");
      const links=[...root.querySelectorAll("a[href]")].filter(a=>a.getClientRects().length);
      const href=a=>a.getAttribute("href").replace(/^#/,"");
      const group=a=>a.closest("#sidebar-nav > div")?.querySelector(":scope > button")?.textContent.trim()
        ?? (a.querySelector(".np-side-connection") ? "Conexões" : a.closest('nav[aria-label="Atalhos do menu lateral"]') ? "Atalhos clínicos"
          : a.closest("#sidebar-nav") ? "Início" : a.closest(".np-side-footer") ? "Rodapé" : "Externo");
      const rows=links.map(a=>[href(a),a.innerText.trim().replace(/\s+/g," ")||a.getAttribute("aria-label")||"",group(a)]);
      const clipped=[];
      for (const link of links.filter(a=>scroller.contains(a))) {
        link.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
        const r=link.getBoundingClientRect(), b=scroller.getBoundingClientRect();
        if(r.top<b.top-2||r.bottom>b.bottom+2||r.left<b.left-2||r.right>b.right+2)clipped.push(href(link));
      }
      return {rows,clipped,overflow:document.documentElement.scrollWidth>innerWidth, active:links.filter(a=>a.getAttribute("aria-current")==="page").map(href),drawerBackgroundInert:document.querySelector("#main-content")?.hasAttribute("inert")};
    });
    reports.push({kind,...report});
    if(mode==="after"){
      const hrefs=report.rows.map(row=>row[0]);
      assert.equal(new Set(hrefs).size,hrefs.length,kind+": uma entrada por destino");
      assert.deepEqual([...hrefs].sort(),expected,kind+": nenhum destino anterior se perde");
      assert.deepEqual(report.clipped,[],kind+": todos os links cabem ao rolar");
      assert.equal(report.overflow,false,kind+": sem rolagem horizontal");
      assert.deepEqual(report.active,["/ajuda"],kind+": um estado ativo");
      for(const href of ["/amanda","/direct5"]) {
        assert.equal(await side.locator(`a[href="${href}"] > .np-side-tile:visible`).count(),1,kind+": atalho clínico existente preservado");
      }
      assert.deepEqual(errors,[]);
      if(kind==="desktop"){
        await side.locator('a[href="/pacientes"], a[href="#/pacientes"]').click();
        await page.waitForFunction(()=>location.hash==="#/pacientes");
        await side.getByTestId("button-command-palette").click();
        const search=page.getByPlaceholder("Buscar paciente, escala ou página…");
        const terms=["Escuta Clínica","Estruturar anamnese por áudio","estruturar anamnese por audio"];
        for(const term of terms) {
          await search.fill(term);
          const option=page.locator('[role="option"]').filter({hasText:"Escuta Clínica"});
          await option.waitFor({state:"visible",timeout:6000}).catch(async e=>{ console.error(term,await page.getByRole("dialog").innerText()); throw e; });
          assert.equal(await option.count(),1);
        }
        await page.keyboard.press("Escape");
      }
      if(width<1024){
        assert.equal(report.drawerBackgroundInert,true,"fundo não interativo com menu aberto");
        await side.locator('a[href="/acessibilidade"], a[href="#/acessibilidade"]').click();
        await page.waitForFunction(()=>location.hash==="#/acessibilidade");
        assert.equal(await trigger.getAttribute("aria-expanded"),"false","navegação fecha o menu");
        await page.waitForFunction(()=>!document.querySelector("#main-content")?.hasAttribute("inert"));
      }
    }
    if (mode==="after" && ["desktop","mobile"].includes(kind)) {
      if (width<1024) await trigger.click();
      const documents=nav.getByRole("button",{name:"DOCUMENTOS",exact:true});
      await documents.evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
      await side.screenshot({path:out+"/"+mode+"-"+kind+"-grupos.png",animations:"disabled"});
    }
    await context.close();
  }
  await writeFile(out+"/"+mode+".json",JSON.stringify(reports,null,2)+"\n");
  console.log(mode,reports.map(r=>({viewport:r.kind,links:r.rows.length,unique:new Set(r.rows.map(x=>x[0])).size,clipped:r.clipped.length})));
} finally {
  await browser.close();
  await server.close();
}
