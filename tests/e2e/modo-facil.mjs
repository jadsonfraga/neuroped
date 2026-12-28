// Modo Fácil (joguinho) nas quatro aplicações diretas. Sonda 10 e OBS-10 usam
// itens objetivos: a criança toca e Próximo libera o estímulo seguinte; Reconhecimento
// Visual mantém o fluxo por toque e os demais modos preservam seus contratos.
// Cada tela também prova que o modo guiado continua sendo o padrão.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const dir = process.env.MODO_FACIL_ARTIFACT_DIR || "/tmp/modo-facil";
await mkdir(dir, { recursive: true });
const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const context = await browser.newContext({ viewport: { width: 1280, height: 960 }, reducedMotion: "reduce" });
await context.addInitScript((storage) => { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); }, ACCEPTED_FIRST_VISIT_STORAGE);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
const acceptDialog = (dialog) => dialog.accept();
page.on("dialog", acceptDialog);
const button = (name) => page.getByRole("button", { name, exact: true });
// Cadência humana: o motor ignora um segundo toque em menos de 300 ms (toque duplo,
// do adulto ou da criança) e o primeiro toque na tela da criança só conta 300 ms
// depois de ela abrir. Cada toque deliberado do teste respeita esse intervalo.
// Não mascara corrida: modela o contrato.
const MANUAL_TAP_GAP_MS = 320;
const pace = () => page.waitForTimeout(MANUAL_TAP_GAP_MS);
const manualTap = async (testId) => { await pace(); await page.getByTestId(testId).click(); };
const tab = (name) => page.getByRole("tab", { name: new RegExp(name) });
async function screen(name, scope) {
  const axe = await new AxeBuilder({ page }).include(scope).analyze();
  await writeFile(`${dir}/${name}-axe.json`, JSON.stringify(axe.violations, null, 2));
  assert.deepEqual(axe.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })), [], name);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}
async function open(route, testId) {
  await page.goto(`${server.origin}/#/${route}`);
  await page.waitForLoadState("networkidle");
  const login = page.locator("#login-email");
  if (await login.count()) {
    await login.fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
  }
  await page.getByTestId(testId).waitFor({ timeout: 20000 });
}
/** Joga o motor até o fim alternando os três botões; retorna as contagens do resultado. */
async function playEasy(prefix, { maxSteps = 60 } = {}) {
  const outcomes = ["acertou", "nao", "pular"];
  let i = 0;
  while (await page.getByTestId(`${prefix}-step`).count()) {
    assert.ok(i < maxSteps, "o jogo termina");
    const show = page.getByTestId(`${prefix}-show`);
    if (await show.count()) {
      await pace();
      await show.click();
      await page.getByTestId(`${prefix}-child`).waitFor({ state: "attached" });
      // Tela da criança: fecha pelo botão de voltar do próprio estímulo.
      const back = page.getByRole("button", { name: /Voltar ao aplicador|Concluir observação|Voltar ao registro|Concluir e voltar|Pausar e voltar/ }).first();
      await pace();
      await back.click();
      await page.getByTestId(`${prefix}-child`).waitFor({ state: "detached" });
    }
    await manualTap(`${prefix}-${outcomes[i % 3]}`);
    i += 1;
  }
  await page.getByTestId(`${prefix}-results`).waitFor();
  const n = async (k) => Number(await page.getByTestId(`${prefix}-count-${k}`).innerText());
  return { steps: i, acertou: await n("acertou"), nao: await n("nao"), pulou: await n("pulou") };
}

/**
 * Entrega ao adulto: um toque rápido (como o da criança) mantém a tela neutra;
 * o resultado abre só com o botão segurado ou por teclado.
 */
async function openResultsAsAdult(prefix) {
  const open = page.getByTestId(`${prefix}-results-open`);
  await open.waitFor();
  await pace();
  await open.click();
  await page.waitForTimeout(1200);
  assert.equal(await page.getByTestId(`${prefix}-results`).count(), 0, "toque rápido não abre o resultado");
  assert.match(await page.getByTestId(`${prefix}-handover`).innerText(), /segure o botão por 1 segundo|Segure o botão/i, "instrução de segurar visível");
  await open.focus();
  await page.keyboard.press("Enter");
  await page.getByTestId(`${prefix}-results`).waitFor();
}

/** Modo objetivo: toca na primeira opção e aperta Próximo; pula o 2º item pelo adulto. */
async function playObjective(prefix, { maxSteps = 20, descriptive = false } = {}) {
  let i = 0;
  while (await page.getByTestId(`${prefix}-step`).count()) {
    assert.ok(i < maxSteps, "o jogo termina");
    if (i === 1) {
      await manualTap(`${prefix}-pular`);
      await page.getByTestId(`${prefix}-next`).waitFor();
      await manualTap(`${prefix}-next`);
    } else {
      const options = page.getByTestId(`${prefix}-option`);
      assert.ok((await options.count()) >= 2, "ao menos duas opções na tela");
      await pace();
      await options.first().click();
      // No último item não há Próximo: o motor abre a entrega neutra ao adulto.
      await page.locator(`[data-testid="${prefix}-next"], [data-testid="${prefix}-handover"]`).first().waitFor();
      assert.equal(await page.getByTestId(`${prefix}-option`).count(), 0, "toque duplo não responde o item seguinte");
      if (!(await page.getByTestId(`${prefix}-step`).count())) {
        // Último toque foi da criança: entrega neutra, sem contagem, antes do resultado.
        assert.equal(await page.getByTestId(`${prefix}-results`).count(), 0, "resultado não aparece sob o dedo da criança");
        assert.doesNotMatch(await page.getByTestId(`${prefix}-handover`).innerText(), /Certo|Errado|Acertou|Não acertou|\d+ de \d+/, "tela de entrega sem contagem");
        await openResultsAsAdult(prefix);
      } else {
        await manualTap(`${prefix}-next`);
      }
    }
    i += 1;
  }
  await page.getByTestId(`${prefix}-results`).waitFor();
  const n = async (k) => Number(await page.getByTestId(`${prefix}-count-${k}`).innerText());
  if (descriptive) {
    // Registro descritivo: sem contagem de certo/errado na tela.
    assert.equal(await page.getByTestId(`${prefix}-count-acertou`).count(), 0, "descritivo sem contagem de certo");
    assert.equal(await page.getByTestId(`${prefix}-count-nao`).count(), 0, "descritivo sem contagem de errado");
    return { steps: i, respondidos: await n("respondidos"), pulou: await n("pulou") };
  }
  return { steps: i, certo: await n("acertou"), errado: await n("nao"), pulou: await n("pulou") };
}

/** Versão para os pais: mesmo jogo objetivo, resultado sem certo/errado nem gabarito. */
async function playFamily(prefix, { maxSteps = 20 } = {}) {
  let i = 0;
  while (await page.getByTestId(`${prefix}-step`).count()) {
    assert.ok(i < maxSteps, "o jogo termina");
    if (i === 1) {
      await manualTap(`${prefix}-pular`);
      await page.getByTestId(`${prefix}-next`).waitFor();
      await manualTap(`${prefix}-next`);
    } else {
      await pace();
      await page.getByTestId(`${prefix}-option`).first().click();
      await page.locator(`[data-testid="${prefix}-next"], [data-testid="${prefix}-handover"]`).first().waitFor();
      if (!(await page.getByTestId(`${prefix}-step`).count())) await openResultsAsAdult(prefix);
      else await manualTap(`${prefix}-next`);
    }
    i += 1;
  }
  await page.getByTestId(`${prefix}-results`).waitFor();
  return i;
}

try {
  // Sonda 10: Modo Fácil objetivo, 3 anos (quatro opções por item)
  await open("testes-diretos", "sonda-track-tabs");
  assert.equal(await tab("^Guia de primeira aplicação").getAttribute("aria-selected"), "true", "guiado continua padrão");
  await page.getByTestId("sonda-easy-tab").click();
  await page.getByTestId("sonda-easy-start").waitFor();
  assert.equal(await page.getByTestId("sonda-easy-step").count(), 0, "sem idade não há item");
  await page.getByLabel("Idade em anos").fill("3");
  await page.getByLabel("Meses adicionais").fill("0");
  await page.getByTestId("sonda-easy-step").waitFor();
  assert.equal(await page.getByTestId("sonda-easy-tab").isDisabled(), false, "aba livre antes do primeiro item");
  assert.equal(await page.getByTestId("sonda-easy-acertou").count(), 0, "sem julgamento manual: só a criança responde");
  assert.equal(await page.getByTestId("sonda-easy-show").count(), 0, "a tela da criança já está aberta");
  assert.equal(await page.getByTestId("sonda-easy-option").count(), 4, "3 anos: quatro opções");
  await screen("sonda-facil-passo", '[data-testid="sonda-digital"]');
  await page.getByTestId("sonda-easy-option").first().click();
  await page.getByTestId("sonda-easy-next").waitFor();
  assert.equal(await page.getByTestId("sonda-easy-option").count(), 0, "depois do toque, nenhuma opção fica na tela");
  assert.match(await page.getByTestId("sonda-easy-step").innerText(), /Resposta registrada/, "interstício neutro visível");
  assert.doesNotMatch(await page.getByTestId("sonda-easy-step").innerText(), /Toque no círculo\./, "item seguinte não aparece antes de Próximo");
  assert.match(await page.getByTestId("sonda-easy-progress").innerText(), /^1 \//, "progresso não antecipa o próximo item");
  assert.equal(await page.getByTestId("sonda-easy-tab").isDisabled(), true, "aba trava depois do primeiro item");
  // Toque duplo em Próximo: o 1º abre o item 2, o 2º cai dentro da tela da criança e é descartado.
  await pace();
  await page.getByTestId("sonda-easy-next").dblclick();
  assert.match(await page.getByTestId("sonda-easy-progress").innerText(), /^2 \//, "toque duplo em Próximo não responde pelo item seguinte");
  assert.equal(await page.getByTestId("sonda-easy-option").count(), 4, "item 2 aberto e sem resposta");
  await pace();
  await page.getByRole("button", { name: "Voltar um passo" }).click();
  assert.match(await page.getByTestId("sonda-easy-progress").innerText(), /^1 \//, "voltar um item funciona");
  assert.equal(await page.getByTestId("sonda-easy-option").count(), 4, "item reaberto para a criança");
  const sonda = await playObjective("sonda-easy");
  assert.equal(sonda.steps, 10, "Sonda 10 tem dez itens");
  assert.equal(sonda.certo + sonda.errado + sonda.pulou, 10);
  assert.equal(sonda.pulou, 1);
  const sondaReport = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(sondaReport, /Sonda 10 · Modo Fácil/);
  assert.match(sondaReport, /NÃO É ESCORE, PERCENTIL NEM DIAGNÓSTICO/);
  assert.match(sondaReport, /Certo: \d+ · Errado: \d+ · Pulou: 1/);
  assert.match(sondaReport, /\(tocou: /, "o toque da criança fica declarado item a item");
  await screen("sonda-facil-resultado", '[data-testid="sonda-digital"]');

  // OBS-10: Modo Fácil objetivo. 1 ano tem duas opções; 12 anos joga com texto.
  await open("avaliacao-pre-consulta-faixa-etaria", "obs10-track-tabs");
  assert.equal(await tab("^🗺️ Fases").getAttribute("aria-selected"), "true", "Fases é o padrão do OBS-10");
  await page.getByTestId("obs10-easy-tab").click();
  await page.getByTestId("obs10-easy-start").waitFor();
  assert.equal(await page.getByTestId("obs10-first-time").count(), 0, "sem guia de primeira vez");
  assert.equal(await page.locator(".obs10-checklist").count(), 0, "sem checklist");
  assert.equal(await page.locator(".obs10-easy-picture").count(), 0, "sem tarefa com objeto");
  await page.getByLabel("Anos completos", { exact: true }).fill("1");
  await page.getByTestId("obs10-easy-step").waitFor();
  assert.equal(await page.getByTestId("obs10-easy-option").count(), 2, "1 ano: duas opções grandes");
  await screen("obs10-facil-1ano", ".obs10");
  await page.getByLabel("Anos completos", { exact: true }).fill("12");
  await page.getByTestId("obs10-easy-step").waitFor();
  assert.equal(await page.getByTestId("obs10-easy-option").count(), 4, "12 anos: quatro opções");
  assert.equal(await page.getByTestId("obs10-easy-acertou").count(), 0, "sem julgamento manual");
  await screen("obs10-facil-passo", ".obs10");
  assert.equal(await page.locator('[data-testid="obs10-easy"]').getByText("⭐").count(), 0, "OBS-10 descritivo sem estrela");
  const obs = await playObjective("obs10-easy", { descriptive: true });
  assert.equal(obs.steps, 10, "OBS-10 tem dez itens");
  assert.equal(obs.respondidos + obs.pulou, 10);
  assert.equal(obs.pulou, 1);
  const obsResults = await page.getByTestId("obs10-easy-results").innerText();
  assert.doesNotMatch(obsResults, /\bCerto\b|\bErrado\b|Acertou|Não acertou|Jogo concluído/, "resultado do OBS-10 sem veredito");
  assert.match(obsResults, /resposta do item: /, "toque e resposta prevista por item");
  const obsReport = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(obsReport, /OBS-10 · Modo Fácil \(registro descritivo\)/);
  assert.match(obsReport, /Modo Fácil: sem filmagem integrada/);
  assert.match(obsReport, /Itens previstos: 10 · Com resposta: 9 · Sem resposta: 1/);
  assert.doesNotMatch(obsReport, /Certo: |Errado: |certo: /, "TXT do OBS-10 sem certo/errado");
  assert.match(obsReport, /tocou: .+ · resposta do item: /);
  await screen("obs10-facil-resultado", ".obs10");

  // Reconhecimento Visual: a criança toca e o jogo passa sozinho
  await open("testes-reconhecimento", "rv-track-tabs");
  assert.equal(await tab("^Guia de primeira aplicação").getAttribute("aria-selected"), "true", "guiado continua padrão");
  await page.getByTestId("rv-easy-tab").click();
  await page.getByTestId("rv-easy-start").waitFor();
  assert.equal(await page.getByText("3. Prepare e comece").count(), 0, "sem conferências");
  await page.getByLabel("Anos completos", { exact: true }).fill("4");
  await page.getByLabel("Meses adicionais", { exact: true }).fill("0");
  await button("Começar o jogo").click();
  await page.getByTestId("rv-easy-step").waitFor({ timeout: 45000 });
  await screen("rv-facil-passo", ".rv-workspace");
  // Passo 1: toque na figura-alvo → auto "Acertou" e avança sem botão.
  await page.getByTestId("rv-easy-show").click();
  const dialog = page.getByRole("dialog", { name: "Apresentação de figuras", exact: true });
  await dialog.waitFor();
  assert.doesNotMatch(await dialog.innerText(), /Acertou|estrela|herói/i, "tela da criança permanece pura");
  const previewSvg = await page.locator(".rv-hero-pictures").count(); // presença do banner não interfere
  assert.ok(previewSvg >= 0);
  const choices = await dialog.getByRole("button", { name: /Selecionar figura/ }).all();
  assert.ok(choices.length >= 2);
  await pace();
  await choices[0].click();
  await dialog.waitFor({ state: "detached", timeout: 5000 });
  assert.equal(await page.getByTestId("rv-easy-show").count() + await page.getByTestId("rv-easy-acertou").count(), 0, "nada do item seguinte nasce sob o dedo da criança");
  await manualTap("rv-easy-next");
  assert.match(await page.getByTestId("rv-easy-progress").innerText(), /^2 \//, "toque da criança avançou sozinho");
  // Passo 2: mostrar e voltar sem toque → o adulto marca.
  await manualTap("rv-easy-show");
  await dialog.waitFor();
  await pace();
  await dialog.getByRole("button", { name: "← Voltar ao aplicador", exact: true }).click();
  await dialog.waitFor({ state: "detached" });
  await manualTap("rv-easy-pular");
  assert.match(await page.getByTestId("rv-easy-progress").innerText(), /^3 \//);
  // Restante: toques na primeira figura até o fim.
  while (await page.getByTestId("rv-easy-step").count()) {
    await manualTap("rv-easy-show");
    await dialog.waitFor();
    await pace();
    await dialog.getByRole("button", { name: /Selecionar figura/ }).first().click();
    await dialog.waitFor({ state: "detached", timeout: 5000 });
    if (await page.getByTestId("rv-easy-step").count()) await manualTap("rv-easy-next");
  }
  // Último toque foi da criança: entrega neutra antes do resultado com contagem.
  assert.equal(await page.getByTestId("rv-easy-results").count(), 0, "resultado não aparece sob o dedo da criança");
  await page.getByTestId("rv-easy-handover").waitFor();
  await openResultsAsAdult("rv-easy");
  await page.getByTestId("rv-easy-results").waitFor();
  const rvReport = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(rvReport, /Reconhecimento Visual · Modo Fácil/);
  assert.match(rvReport, /\(tocou: /, "reconhecimento preserva a escolha automática no resultado");
  assert.match(rvReport, /Pulou: 1/);
  await screen("rv-facil-resultado", ".rv-workspace");

  // Testes Cognitivos: 16 passos lineares no motor compartilhado; toque e
  // montagem de letras decidem sozinhos, fala é marcada pelo adulto.
  await page.goto(`${server.origin}/#/testes-cognitivos`);
  await page.getByRole("heading", { name: "Testes Cognitivos por Faixa Etária" }).waitFor({ timeout: 20000 });
  assert.equal(await tab("^Guiado").getAttribute("aria-selected"), "true", "guiado continua padrão");
  await page.getByTestId("cognitive-easy-tab").click();
  const cognitiveAge = page.getByLabel("Idade da criança (anos)");
  const physicalGuide = page.getByRole("region", { name: "Exploração sensório-motora mediada" });
  await cognitiveAge.fill("1");
  assert.equal(await button("Começar o jogo").count(), 0, "até 23 meses não oferece jogo digital mesmo com Modo Fácil selecionado");
  const months = page.getByLabel("Meses adicionais");
  const beginPhysical = button("Iniciar observação sem tela");
  assert.equal(await beginPhysical.isDisabled(), true, "um ano sem mês adicional não basta");
  await months.fill("0");
  await beginPhysical.click();
  await physicalGuide.getByText("Idade registrada: 12 meses", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("cognitive-easy-step").count(), 0);
  assert.equal(await page.getByTestId("cognitive-easy-child").count(), 0);
  await physicalGuide.getByRole("button", { name: "Pular atividade", exact: true }).click();
  await physicalGuide.getByRole("button", { name: "Interromper aplicação", exact: true }).click();
  const physicalReview = physicalGuide.getByRole("region", { name: "Revisão descritiva" });
  await physicalReview.getByText("Pulado pelo adulto", { exact: true }).waitFor();
  await physicalReview.getByText("Interrompida pelo adulto", { exact: true }).waitFor();

  await button("Reiniciar observação").click();
  await months.fill("11");
  await beginPhysical.click();
  await physicalGuide.getByText("Idade registrada: 23 meses", { exact: true }).waitFor();
  assert.equal(await button("Começar o jogo").count(), 0);
  assert.equal(await page.getByTestId("cognitive-easy-child").count(), 0);
  assert.equal(await physicalReview.count(), 0, "reiniciar o guia descarta a revisão anterior");

  await cognitiveAge.fill("2"); // 24 meses: a transição volta ao motor digital.
  assert.equal(await physicalGuide.count(), 0);
  assert.equal(await months.count(), 0);
  assert.equal(await button("Começar o jogo").isEnabled(), true);
  await button("Começar o jogo").click();
  await page.getByTestId("cognitive-easy-step").waitFor();
  await manualTap("cognitive-easy-show");
  await page.getByTestId("cognitive-easy-child").waitFor();
  await pace(); // A mesma guarda antitoque duplo também protege a volta.
  await page.getByRole("button", { name: /Voltar ao aplicador|Concluir observação|Voltar ao registro|Concluir e voltar|Pausar e voltar/ }).first().click();
  await page.getByTestId("cognitive-easy-child").waitFor({ state: "detached" });
  await button("Reiniciar jogo").click();
  await cognitiveAge.fill("19");
  assert.equal(await button("Começar o jogo").isEnabled(), true, "limite de 19 anos ainda aceita o jogo");
  await cognitiveAge.fill("6");
  await button("Começar o jogo").click();
  await page.getByTestId("cognitive-easy-step").waitFor();
  assert.equal(await page.getByText("Escolha seu herói").count(), 0, "sem escolha de herói");
  assert.equal(await page.getByText("Para onde vamos agora?").count(), 0, "sem mapa");
  assert.equal(await page.getByTestId("cognitive-easy-tab").isDisabled(), true, "aba trava ao começar");
  await screen("cognitivo-facil-passo", "main");
  // Passo 1 (toque): a criança toca na alternativa esperada → "Acertou" sem botão do adulto.
  const expected1 = (await page.getByTestId("cognitive-easy-step").innerText()).match(/Esperado: (\S+)/)?.[1];
  assert.ok(expected1, "dica do adulto traz a resposta esperada");
  await page.getByTestId("cognitive-easy-show").click();
  const child = page.getByTestId("cognitive-easy-child");
  await child.waitFor();
  assert.doesNotMatch(await child.innerText(), /Acertou|Esperado|estrela|herói/i, "tela da criança pura");
  assert.doesNotMatch(await page.getByTestId("cognitive-easy-step").innerText(), /Esperado:|Na tela da criança/, "com a tela da criança aberta, o gabarito do aplicador some do mesmo viewport");
  // Toque duplo da criança na opção: o 2º toque não pode registrar o item seguinte.
  await pace();
  await child.getByRole("button", { name: expected1, exact: true }).dblclick();
  await child.waitFor({ state: "detached" });
  assert.equal(await page.getByTestId("cognitive-easy-acertou").count() + await page.getByTestId("cognitive-easy-show").count(), 0, "nada do item seguinte nasce sob o dedo da criança");
  await manualTap("cognitive-easy-next");
  assert.match(await page.getByTestId("cognitive-easy-progress").innerText(), /^2 \//, "toque da criança avançou sozinho, uma única vez");
  assert.equal(await page.getByTestId("cognitive-easy-show").count(), 1, "Próximo devolve o passo ao aplicador");
  // Toque duplo do adulto em Pular (dois toques em sequência imediata) registra um único passo.
  await pace();
  await page.getByTestId("cognitive-easy-pular").click();
  await page.getByTestId("cognitive-easy-pular").click();
  assert.match(await page.getByTestId("cognitive-easy-progress").innerText(), /^3 \//, "toque duplo do adulto não pula dois itens");
  await pace();
  await button("Voltar um passo").click();
  assert.match(await page.getByTestId("cognitive-easy-progress").innerText(), /^2 \//, "voltar um passo desfaz o Pular");
  // Restante: mostra, volta e alterna os três botões (cobre fala, montagem e toque sem resposta).
  const cog = await playEasy("cognitive-easy");
  assert.equal(cog.steps, 15, `15 passos restantes de 16 (${cog.steps})`);
  assert.equal(cog.acertou, 1 + Math.ceil(15 / 3), "1 acerto automático + os marcados");
  const cogReport = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(cogReport, /Testes Cognitivos por Faixa Etária · Modo Fácil/);
  assert.match(cogReport, /Itens previstos: 16 · Registrados: 16/);
  assert.match(cogReport, /NÃO É ESCORE, PERCENTIL, IDADE EQUIVALENTE NEM DIAGNÓSTICO/);
  assert.match(cogReport, /\(tocou: /, "cognitivo preserva a resposta automática no resultado");
  assert.match(cogReport, /Castelo da Escrita/);
  await screen("cognitivo-facil-resultado", "main");

  // Montagem de letras no motor: 8 anos, ditado ESCOLA, a última peça decide.
  await button("Começar nova aplicação").click();
  await page.getByTestId("cognitive-easy-step").waitFor();
  await button("Reiniciar jogo").click();
  await page.getByLabel("Idade da criança (anos)").fill("8");
  await button("Começar o jogo").click();
  while (!/palavra ditada: ESCOLA/.test(await page.getByTestId("cognitive-easy-step").innerText())) await manualTap("cognitive-easy-pular");
  await manualTap("cognitive-easy-show");
  await child.waitFor();
  // Ditado: com a tela da criança aberta, a palavra não está em nenhum texto visível.
  const visibleEscola = await page.getByTestId("cognitive-easy-step").evaluate((el) =>
    Array.from(el.querySelectorAll("*")).filter((n) => n.children.length === 0 && !n.closest(".sr-only") && (n.textContent || "").includes("ESCOLA")).length);
  assert.equal(visibleEscola, 0, "ditado: a criança não vê a palavra escrita");
  await pace();
  for (const letter of "ESCOLA") await child.getByRole("button", { name: `Letra ${letter}`, exact: true }).first().click();
  await child.waitFor({ state: "detached" });
  await manualTap("cognitive-easy-next");
  await playEasy("cognitive-easy");
  const report8 = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(report8, /Escreva a palavra ditada: ESCOLA — Acertou \(tocou: ESCOLA\)/, "montagem certa preserva a palavra montada");

  // Uma troca de idade é atômica: cancelar preserva idade e registro, aceitar confirma só uma vez.
  page.off("dialog", acceptDialog);
  let dialogs = 0;
  const rejectAgeChange = async (dialog) => { dialogs += 1; await dialog.dismiss(); };
  page.on("dialog", rejectAgeChange);
  await page.getByLabel("Idade da criança (anos)").fill("9");
  assert.equal(dialogs, 1);
  assert.equal(await page.getByLabel("Idade da criança (anos)").inputValue(), "8");
  assert.equal(await page.getByLabel("Resultado do jogo").inputValue(), report8);
  page.off("dialog", rejectAgeChange);
  dialogs = 0;
  const acceptAgeChange = async (dialog) => { dialogs += 1; await dialog.accept(); };
  page.on("dialog", acceptAgeChange);
  await page.getByLabel("Idade da criança (anos)").fill("9");
  assert.equal(dialogs, 1, "não pergunta duas vezes depois de já alterar a idade");
  assert.equal(await page.getByLabel("Idade da criança (anos)").inputValue(), "9");
  assert.equal(await page.getByTestId("cognitive-easy-results").count(), 0);
  assert.equal(await button("Começar o jogo").isEnabled(), true);
  page.off("dialog", acceptAgeChange);
  page.on("dialog", acceptDialog);
  // Versão para os pais (/jogos-familia): orientação, escolha, mesmo jogo objetivo e
  // resultado sem certo/errado, contagem de acertos nem resposta esperada.
  await open("jogos-familia", "jogos-familia");
  await page.getByTestId("jogos-familia-brief").waitFor();
  assert.equal(await page.getByTestId("jogos-familia-start").isDisabled(), true, "sem jogo e idade não começa");
  await page.getByTestId("jogos-familia-tool-sonda").check();
  await page.getByTestId("jogos-familia-years").fill("1");
  assert.equal(await page.getByTestId("jogos-familia-start").isDisabled(), true, "1 ano fica fora da versão para os pais");
  await page.getByTestId("jogos-familia-years").fill("6");
  await screen("familia-orientacao", '[data-testid="jogos-familia"]');
  await page.getByTestId("jogos-familia-start").click();
  await page.getByTestId("jogos-familia-game-step").waitFor();
  assert.equal(await page.getByTestId("jogos-familia-game-acertou").count(), 0, "sem julgamento manual");
  const familySteps = await playFamily("jogos-familia-game");
  const familyResults = await page.getByTestId("jogos-familia-game-results").innerText();
  assert.doesNotMatch(familyResults, /\bCerto\b|\bErrado\b|Acertou|Não acertou|certo:/, "resultado da família sem certo/errado nem gabarito");
  assert.equal(await page.getByTestId("jogos-familia-game-count-acertou").count(), 0);
  assert.equal(await page.getByTestId("jogos-familia-game-count-pulou").innerText(), "1");
  assert.equal(Number(await page.getByTestId("jogos-familia-game-count-respondidos").innerText()), familySteps - 1);
  const familyReport = await page.getByLabel("Resultado do jogo").inputValue();
  assert.match(familyReport, /Versão para os pais/);
  assert.match(familyReport, /tocou: /);
  assert.doesNotMatch(familyReport, /certo: |Certo: |Errado: /);
  await screen("familia-resultado", '[data-testid="jogos-familia-game-results"]');
  await button("Limpar a tela").click();
  await page.getByTestId("jogos-familia-brief").waitFor();
  assert.equal(await page.getByTestId("jogos-familia-game-results").count(), 0, "limpar volta à orientação");

  assert.deepEqual(errors, [], "sem erros de página");
  console.log(`Modo Fácil: guia físico 12/23m, transição digital aos 24m e quatro jogos verificados até o resultado (Sonda ${sonda.steps} passos, OBS-10 ${obs.steps} passos, Reconhecimento com toque automático, Cognitivo 16 passos com toque e montagem automáticos).`);
} finally {
  await browser.close();
  await server.close();
}
