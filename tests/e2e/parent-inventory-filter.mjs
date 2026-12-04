import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({viewport:{width,height:900}, reducedMotion:"reduce", serviceWorkers:"block"});
    try {
      await context.addInitScript(storage => {
        for (const [key,value] of Object.entries(storage)) localStorage.setItem(key,value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      let mutations = 0;
      page.on("request", req => { if (/\/api\/live\//.test(req.url()) && !["GET","HEAD"].includes(req.method())) mutations++; });
      await page.goto(server.origin + "/#/filtro?idade=105m&queixas=sono&sinais=sono-despertares&resp=pais");
      const directChoice = page.getByTestId("filter-specific-choice");
      await directChoice.getByText("Escolha por sinais específicos",{exact:true}).click();
      await directChoice.getByTestId("filter-specific-gap").waitFor();
      const purpose = directChoice.getByRole("combobox", {name:"Finalidade da escolha por sinais"});
      const beforePurposeHash = await page.evaluate(() => location.hash);
      const generalLinks = () => page.locator("#filter-general-panel a").evaluateAll(links =>
        links.filter(a => !a.closest('[data-testid="filter-specific-choice"]')).map(a => a.getAttribute("href")));
      const beforePurposeLinks = await generalLinks();
      assert.deepEqual(await purpose.locator("option").evaluateAll(options => options.map(o => o.value)),
        ["","triagem","monitorizacao","seguimento"]);
      for (const value of ["triagem","monitorizacao","seguimento",""]) {
        await purpose.selectOption(value);
        assert.equal(await purpose.inputValue(),value);
        assert.equal(await page.evaluate(() => location.hash),beforePurposeHash);
        assert.deepEqual(await generalLinks(),beforePurposeLinks);
        await directChoice.getByTestId("filter-specific-gap").waitFor();
      }
      await page.goto(server.origin + "/#/filtro?idade=13m&queixas=alimentacao&resp=pais");
      const general = page.getByRole("tab", {name:"Filtro clínico geral"});
      await general.waitFor();
      const parent = page.getByRole("tab", {name:"Questionários para os pais"});
      assert.equal(await parent.count(), 1, "o banco parental deve aparecer como aba do filtro");
      await parent.click();
      const panel = page.getByTestId("parent-inventory-bank");
      await panel.getByText("Participação do bebê na mamada",{exact:true}).waitFor();
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("volta a sugar");
      await panel.getByTestId("parent-review-choice").getByText("Participação do bebê na mamada",{exact:true}).waitFor();
      assert.equal(await panel.getByTestId("parent-inventory-card").count(), 1);
      const previewButton = panel.getByRole("button",{name:"Prévia: Participação do bebê na mamada",exact:true});
      await previewButton.focus();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.textContent === "Participação do bebê na mamada" && document.activeElement?.tagName === "H3", null, {timeout:4000});
      const form = panel.getByTestId("parent-inventory-form");
      assert.equal(await form.getByRole("group").count(),3);
      const review = form.getByRole("button",{name:"Revisar respostas"});
      assert.equal(await review.isDisabled(),true);
      for (const group of await form.getByRole("group").all()) {
        await group.getByRole("radio",{name:"Não houve oportunidade de observar",exact:true}).check();
      }
      await review.click();
      assert.equal(await panel.getByTestId("parent-inventory-summary").getByText("Não houve oportunidade de observar",{exact:true}).count(),3);
      await panel.getByRole("button",{name:"Fechar prévia",exact:true}).click();
      assert.equal(await previewButton.evaluate(button => button === document.activeElement),true);
      await general.click();
      await page.getByTestId("filter-age-status").getByText("1 ano e 1 mês",{exact:true}).waitFor();
      assert.equal(await page.locator("#filter-general-panel").getByTestId("parent-inventory-card").count(),0);
      await parent.click();
      await panel.getByText("Participação do bebê na mamada",{exact:true}).waitFor();
      assert.equal(await panel.getByTestId("parent-inventory-summary").count(),0);
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=240m&queixas=sono&resp=pais"});
      await panel.getByText(/Confira a idade/).waitFor();
      assert.equal(await panel.getByTestId("parent-inventory-card").count(),0);
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=239m&queixas=autonomia&resp=pais"});
      await panel.getByText("Prontidão administrativa de saúde",{exact:true}).waitFor();
      await panel.getByRole("combobox",{name:"Sinal ou situação",exact:true}).selectOption({label:"organiza acesso e documentos para atendimento"});
      assert.equal(await panel.getByTestId("parent-inventory-card").count(),1);
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=80m&queixas=sono&resp=pais"});
      const picker = panel.getByRole("combobox",{name:"Sinal ou situação",exact:true});
      const selection = panel.getByTestId("parent-review-choice");
      await picker.selectOption("fam-sinal-145");
      await picker.selectOption("fam-sinal-120");
      await selection.getByText(/6 perguntas na seleção/).waitFor();
      await selection.getByText("Tempo para dormir depois de deitar",{exact:true}).waitFor();
      await selection.getByText("Despertar antes da hora combinada",{exact:true}).waitFor();
      assert.equal(await picker.locator('option[value="fam-sinal-052"]').count(),0);
      await panel.getByRole("button",{name:"Remover demora para pegar no sono depois de deitar"}).click();
      await selection.getByText(/3 perguntas na seleção/).waitFor();
      await panel.getByRole("button",{name:/^Remover /}).click();
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("não demora a dormir, mas acorda muito cedo");
      await selection.getByText("Despertar antes da hora combinada",{exact:true}).waitFor();
      assert.equal(await selection.getByText("Tempo para dormir depois de deitar",{exact:true}).count(),0);
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("acorda muito cedo");
      await panel.getByTestId("parent-review-choice").getByText("Despertar antes da hora combinada",{exact:true}).waitFor();
      const search = panel.getByRole("textbox", { name: "Buscar nas perguntas" });
      await picker.selectOption("fam-sinal-145");
      assert.equal(await search.inputValue(), "acorda muito cedo");
      await selection.getByText(/6 perguntas na seleção/).waitFor();
      await search.fill("não demora a dormir, mas acorda muito cedo");
      await selection.getByText(/Confirme os sinais com informações contraditórias/).waitFor();
      await selection.getByText(/3 perguntas na seleção/).waitFor();
      assert.equal(await selection.getByText("Tempo para dormir depois de deitar", { exact: true }).count(), 0);
      await panel.getByRole("button", { name: /^Remover / }).click();
      assert.equal(await selection.getByText(/Confirme os sinais com informações contraditórias/).count(), 0);
      await panel.getByRole("combobox",{name:"Contexto observado"}).selectOption("escola");
      await panel.getByText("Nenhum questionário adequado a este recorte.",{exact:true}).waitFor();
      assert.equal(await panel.getByTestId("parent-inventory-card").count(),0);
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=90m&queixas=sono&resp=pais"});
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("chamou um adulto depois de acordar de madrugada");
      await panel.getByTestId("parent-review-choice").getByText("Noite com despertares",{exact:true}).waitFor();
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=90m&queixas=funcionalidade&resp=pais"});
      await panel.getByRole("combobox",{name:"Contexto observado"}).selectOption("casa");
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("tenta mas não consegue fazer");
      await panel.getByTestId("parent-review-choice").getByText("Conclusão do primeiro passo sem ajuda",{exact:true}).waitFor();
      await panel.getByRole("button",{name:"Prévia: Conclusão do primeiro passo sem ajuda",exact:true}).click();
      await form.getByRole("group",{name:/tentou fazer sem ajuda.*conseguiu concluí-lo/}).waitFor();
      await page.evaluate(() => { location.hash = "#/filtro?autoral=parentais&idade=90m&queixas=aprendizagem&resp=pais"; });
      const twoLearningSignals = "entende instrução curta escrita e mostra com exemplo o que entendeu de uma regra falada";
      await panel.getByRole("combobox", { name: "Contexto observado" }).selectOption("");
      await search.fill("");
      await search.pressSequentially(twoLearningSignals);
      assert.equal(await search.inputValue(), twoLearningSignals);
      await selection.getByText(/6 perguntas na seleção/).waitFor();
      await page.evaluate(()=>{location.hash="#/filtro?autoral=parentais&idade=13m&queixas=sensorial&resp=pais"});
      await panel.getByRole("textbox",{name:"Buscar nas perguntas"}).fill("");
      await panel.getByText(/200 questionários autorais para revisão/).waitFor();
      await panel.getByRole("combobox",{name:"Sinal ou situação",exact:true}).selectOption("fam-sinal-153");
      await panel.getByRole("button",{name:"Prévia: Ajuste ao brilho durante a brincadeira no chão",exact:true}).click();
      await form.getByRole("group",{name:/continuou a brincadeira na área de sombra/}).waitFor();
      assert.equal(await form.getByRole("group").count(),3);
      assert.equal(mutations,0);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
      console.log(`[parent-inventory-filter] ${width}px: idade e queixa, sinal, resposta direta, retorno sem persistência e validade etária.`);
    } finally { await context.close(); }
  }
} finally { await browser.close(); await server.close(); }
