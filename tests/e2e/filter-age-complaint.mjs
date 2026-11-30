import assert from "node:assert/strict";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
    try {
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.addInitScript(storage => {
        for(const [key,value] of Object.entries(storage)) localStorage.setItem(key,value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      await page.goto(`${server.origin}/#/filtro`, {waitUntil:"domcontentloaded"});
      await page.getByTestId("filter-age-years").waitFor({state:"visible",timeout:30000});
      const years = page.getByTestId("filter-age-years"), months = page.getByTestId("filter-age-months");
      const complaintSearch = page.getByTestId("filter-complaint-search");
      const options = page.getByTestId("filter-complaint-options");
      const status = page.getByTestId("filter-age-status");
      const cards = page.getByTestId("filter-result-card");
      const clear = () => page.getByRole("button",{name:"Limpar sintomas selecionados",exact:true}).click();
      async function assertAge(age) {
        await page.waitForFunction(age => {
          const nodes = [...document.querySelectorAll('[data-testid="filter-result-card"]')];
          return nodes.length > 0 && nodes.every(node => Number(node.getAttribute("data-age-min")) <= age && Number(node.getAttribute("data-age-max")) >= age);
        }, age, {timeout:15000});
        assert.ok(await cards.count() > 0, "não aprovar conjunto vazio");
      }
      await complaintSearch.fill("cefal");
      assert.equal(await options.getByRole("button").count(),1);
      await options.getByRole("button",{name:/Dor \/ Cefaleia/}).click();
      await complaintSearch.fill("sono");
      assert.equal(await options.getByRole("button",{name:/Dor \/ Cefaleia/}).getAttribute("aria-pressed"),"true","queixa marcada não desaparece");
      await options.getByRole("button",{name:/Sono/}).click();
      assert.equal(await options.locator('[aria-pressed="true"]').count(),2,"múltiplas queixas mantidas");
      assert.equal(await page.getByTestId("input-search").inputValue(),"","busca de queixas não altera busca de instrumentos");
      await years.fill("5"); await months.fill("6");
      await page.waitForFunction(()=>document.getElementById("filter-age-status")?.textContent?.includes("5 anos e 6 meses"));
      await assertAge(66);
      await page.waitForFunction(()=>JSON.parse(sessionStorage.getItem("np_filtro_session_v1")||"{}").exactAge?.months === "6");
      await page.reload({waitUntil:"domcontentloaded"});
      await years.waitFor({state:"visible",timeout:30000});
      assert.equal(await years.inputValue(),"5"); assert.equal(await months.inputValue(),"6");
      await assertAge(66);
      await months.fill("12");
      await page.waitForFunction(()=>document.getElementById("filter-age-months")?.getAttribute("aria-invalid")==="true" && document.querySelectorAll('[data-testid="filter-result-card"]').length===0);
      assert.equal(await page.getByTestId("direct-tests-recommendations").count(),0);
      assert.equal(await page.getByTestId("parent-tests-recommendations").count(),0);
      await page.reload({waitUntil:"domcontentloaded"});
      await months.waitFor({state:"visible",timeout:30000});
      assert.equal(await months.inputValue(),"12","erro persiste sem ampliar catálogo");
      assert.equal(await cards.count(),0);
      await clear();
      assert.equal(await years.inputValue(),""); assert.equal(await months.inputValue(),"");
      assert.equal(await options.locator('[aria-pressed="true"]').count(),0);
      for (const range of ["5 a 6 meses, sono", "dos 5 aos 12 meses, sono", "dos 5 aos 6 anos, sono"]) {
        await page.getByTestId("input-search").fill(range);
        await page.waitForFunction(()=>document.getElementById("filter-age-years")?.getAttribute("aria-invalid")==="true" && document.querySelectorAll('[data-testid="filter-result-card"]').length===0);
        assert.match(await status.innerText(),/faixa ou idade ambígua/);
        assert.equal(await page.getByTestId("direct-tests-recommendations").count(),0);
        assert.equal(await page.getByTestId("parent-tests-recommendations").count(),0);
      }
      await page.getByTestId("input-search").fill("5 anos e 6 meses, sono");
      await assertAge(66);
      assert.match(await status.innerText(),/5 anos e 6 meses/);
      await page.getByRole("button",{name:"Faixa etária 2–4 anos",exact:true}).click();
      await page.waitForFunction(()=>document.querySelectorAll('[data-testid="filter-result-card"]').length===0);
      assert.match(await status.innerText(),/não pertence/);
      await years.fill("5"); await months.fill("6");
      await assertAge(66);
      assert.equal(await page.getByRole("button",{name:"Faixa etária 2–4 anos",exact:true}).getAttribute("aria-pressed"),"false");
      // A triagem do desenvolvimento não pode ser apresentada como escala de
      // primeira linha para a queixa em um perfil sem instrumento específico.
      await clear();
      await complaintSearch.fill("TDAH");
      await options.getByRole("button",{name:/TDAH/}).click();
      await years.fill("0"); await months.fill("6");
      await assertAge(6);
      const broad = cards.filter({has:page.getByTestId("medal-role")}).first();
      assert.match(await broad.getByTestId("medal-role").innerText(),/Triagem ampla · não específica para a queixa/);
      assert.doesNotMatch(await broad.innerText(),/1ª linha clínica|Melhor instrumento para idade, queixa/);
      const plan = page.getByTestId("assessment-plan");
      assert.match(await plan.innerText(),/Triagem ampla, sem escala específica/);
      assert.doesNotMatch(await plan.innerText(),/melhor cruzamento de idade, queixa/);
      // New age-domain boundaries retain the exact age on refresh and never turn
      // results beyond an instrument's original age ceiling into recommendations.
      await clear();
      await complaintSearch.fill("sono");
      await options.getByRole("button",{name:/Sono/}).click();
      await page.getByRole("button",{name:"Respondente: pais ou cuidador",exact:true}).click();
      const bears = cards.and(page.locator('[data-scale-id="bears"]'));
      const noSafeOffer = page.getByText("Nenhuma escala segura encontrada para este perfil. Revise idade, queixa ou respondente.",{exact:true});
      const olderBand = page.getByRole("button", { name: "Faixa etária 18–19 anos", exact: true });
      await olderBand.click();
      await page.waitForFunction(() => location.hash.includes("faixa=18-19a"));
      assert.match(await status.innerText(), /Confirme a idade exata antes de aplicar/);
      await page.reload({ waitUntil: "domcontentloaded" });
      await status.getByText("18–19 anos", { exact: true }).waitFor();
      assert.equal(await olderBand.getAttribute("aria-pressed"), "true");
      assert.equal(await years.inputValue(), "");
      assert.equal(await months.inputValue(), "");
      for (const [age,y,m,label] of [[12,"1","0","1 ano"], [216,"18","0","18 anos"],
        [217,"18","1","18 anos e 1 mês"], [228,"19","0","19 anos"], [239,"19","11","19 anos e 11 meses"]]) {
        await years.fill(y); await months.fill(m);
        await page.waitForFunction(({expectedLabel, urlAge}) => {
          const status = document.querySelector("#filter-age-status strong");
          return status?.textContent === expectedLabel && location.hash.includes(`idade=${urlAge}`);
        }, {expectedLabel:label,urlAge:`${y}a${m}m`});
        if (age === 12 || age === 216) await assertAge(age);
        if (age === 216) await bears.waitFor({state:"visible"});
        if (age > 216) {
          await noSafeOffer.waitFor({state:"visible"});
          assert.equal(await bears.count(),0);
          assert.equal(await cards.count(),0);
          assert.equal(await page.getByText("Pódio clínico para este perfil",{exact:true}).count(),0);
          assert.equal(await page.getByTestId("assessment-plan").count(),0);
        }
        if (age === 217) {
          await page.reload({waitUntil:"domcontentloaded"});
          await status.getByText(label,{exact:true}).waitFor({state:"visible",timeout:30000});
          assert.equal(await years.inputValue(),y);
          assert.equal(await months.inputValue(),m);
        }
        for (const card of await cards.all()) {
          assert.ok(Number(await card.getAttribute("data-age-min")) <= age);
          assert.ok(Number(await card.getAttribute("data-age-max")) >= age);
        }
      }
      const deepLinkContext = await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce"});
      try {
        const linkPage = await deepLinkContext.newPage();
        await linkPage.addInitScript(storage => {
          for(const [key,value] of Object.entries(storage)) localStorage.setItem(key,value);
          const frames = [];
          window.__filterAgeFrameTrace = frames;
          const sampleFrame = () => {
            const age = document.querySelector("#filter-age-status strong")?.textContent;
            const cards = document.querySelectorAll('[data-testid="filter-result-card"]').length;
            const previous = frames[frames.length - 1];
            if (age && (previous?.age !== age || previous?.cards !== cards)) frames.push({ age, cards });
            requestAnimationFrame(sampleFrame);
          };
          requestAnimationFrame(sampleFrame);
        }, ACCEPTED_FIRST_VISIT_STORAGE);
        await linkPage.goto(`${server.origin}/#/filtro?idade=239m&queixas=sono&resp=pais`, {waitUntil:"domcontentloaded"});
        await linkPage.getByTestId("filter-age-status").getByText("19 anos e 11 meses",{exact:true}).waitFor({state:"visible",timeout:30000});
        assert.equal(await linkPage.getByTestId("filter-age-years").inputValue(),"19");
        assert.equal(await linkPage.getByTestId("filter-age-months").inputValue(),"11");
        await linkPage.getByText("Nenhuma escala segura encontrada para este perfil. Revise idade, queixa ou respondente.",{exact:true}).waitFor({state:"visible"});
        for (const [href, label, y, m] of [
          ["/?caso=meses-legados&idade=18m#/filtro","1 ano e 6 meses","1","6"],
          ["/?caso=idade-legada#/filtro?idade=5a6m","5 anos e 6 meses","5","6"],
          ["/?caso=faixa-legada#/filtro?faixa=12-18a","12–18 anos","",""],
        ]) {
          await linkPage.goto(server.origin + href,{waitUntil:"domcontentloaded"});
          await linkPage.getByTestId("filter-age-status").getByText(label,{exact:true}).waitFor({state:"visible",timeout:30000});
          assert.equal(await linkPage.getByTestId("filter-age-years").inputValue(),y);
          assert.equal(await linkPage.getByTestId("filter-age-months").inputValue(),m);
          if (!y) {
            const legacyBand = linkPage.getByRole("button",{name:"Faixa etária 12–18 anos",exact:true});
            assert.equal(await legacyBand.getAttribute("aria-pressed"),"true");
            await linkPage.reload({waitUntil:"domcontentloaded"});
            await linkPage.waitForFunction(() => document.querySelector('button[aria-label="Faixa etária 12–18 anos"]')?.getAttribute("aria-pressed") === "true");
          }
        }
        // Navegação com query real distinta força nova montagem na mesma aba,
        // preservando a sessão como numa URL colada e carregada pelo navegador.
        for (const [caseId, urlFilters, hasExplicitInvalidAge] of [
          ["ausente", "", false],
          ["fora-do-teto", "?idade=240m", true],
          ["fora-do-teto-com-queixa", "?idade=240m&queixas=sono&resp=pais", true],
        ]) {
          const linkStatus = linkPage.getByTestId("filter-age-status");
          const linkBears = linkPage.getByTestId("filter-result-card").and(linkPage.locator('[data-scale-id="bears"]'));
          await linkPage.goto(`${server.origin}/?caso=origem-${caseId}#/filtro?idade=216m&queixas=sono&resp=pais`, {waitUntil:"domcontentloaded"});
          await linkBears.waitFor({state:"visible"});
          await linkPage.waitForFunction(() => {
            const saved = JSON.parse(sessionStorage.getItem("np_filtro_session_v1") || "{}");
            return saved.exactAge?.years === "18" && saved.exactAge?.months === "0";
          });
          await linkPage.goto(`${server.origin}/?caso=${caseId}#/filtro${urlFilters}`, {waitUntil:"domcontentloaded"});
          if (!hasExplicitInvalidAge) {
            await linkStatus.getByText("18 anos",{exact:true}).waitFor({state:"visible"});
            await linkBears.waitFor({state:"visible"});
          } else {
            await linkStatus.getByText("idade a conferir",{exact:true}).waitFor({state:"visible",timeout:10000});
            await linkPage.waitForFunction(() => location.hash.includes("idade=invalid"));
            assert.equal(await linkPage.getByTestId("filter-result-card").count(),0);
            assert.equal(await linkPage.getByTestId("assessment-plan").count(),0);
            await linkPage.waitForFunction(() => window.__filterAgeFrameTrace.some(({ age }) => age === "idade a conferir"));
            const firstPaint = await linkPage.evaluate(() => window.__filterAgeFrameTrace[0]);
            assert.deepEqual(firstPaint, { age:"idade a conferir", cards:0 }, "Nenhum frame pode exibir idade ou recomendação da sessão anterior");
          }
        }
      } finally { await deepLinkContext.close(); }
      await years.fill("20"); await months.fill("0");
      await page.waitForFunction(() => document.getElementById("filter-age-years")?.getAttribute("aria-invalid")==="true"
        && location.hash.includes("idade=invalid") && document.querySelectorAll('[data-testid="filter-result-card"]').length===0);
      assert.match(await status.innerText(),/19 anos e 11 meses/);
      await page.reload({waitUntil:"domcontentloaded"});
      await status.getByText("idade a conferir",{exact:true}).waitFor({state:"visible",timeout:30000});
      assert.equal(await years.inputValue(),"20");
      assert.equal(await cards.count(),0);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow,false,`${width}px: sem overflow horizontal`);
      assert.deepEqual(errors,[],"sem erros de execução no navegador");
      console.log(`[filter-age-complaint-browser] ${width}px: idade composta, duas queixas, sessão, erro fechado, conflito, limpeza e limites 12–239/240 meses aprovados.`);
    } finally { await context.close(); }
  }
} finally {
  await browser.close();
  await server.close();
}
