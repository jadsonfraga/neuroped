/**
 * Piloto da Oficina de Descobertas 2–6: preparar, mostrar à criança e registrar.
 * Usa só dados sintéticos, sem rede (todas as requisições são abortadas) e sem prontuário.
 * Cobre treino, primeira missão, pausa e retorno, registro, resumo, cópia manual,
 * limpeza, saída protegida por toque e teclado, ausência de fala e telas pequenas.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";
import { withChildExitGuard } from "../../client/src/features/superpowers/frameProtocol.ts";

const html = await readFile(new URL("../../shared/superpowers/content/Oficina-de-Descobertas-2-a-6.html", import.meta.url), "utf8");
const browser = await chromium.launch(auditBrowserLaunchOptions());

async function openPage({ width = 390, height = 844, speech = true, clipboard = "reject", reducedMotion = "no-preference" } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion });
  const requests = [];
  await context.route("**/*", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  if (!speech) {
    await context.addInitScript(() => {
      Object.defineProperty(window, "speechSynthesis", { value: undefined, configurable: true });
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: undefined, configurable: true });
    });
  }
  await context.addInitScript((mode) => {
    const writeText = mode === "resolve"
      ? () => Promise.resolve()
      : () => Promise.reject(new Error("permissão sintética negada"));
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  }, clipboard);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  // Como no app, a saída da tela da criança recebe a proteção de toque e teclado.
  await page.setContent(withChildExitGuard(html));
  return { context, page, requests, pageErrors };
}

const text = (page, sel) => page.locator(sel).textContent();
const value = (page, sel) => page.locator(sel).inputValue();
const dialogOpen = async (page) => (await page.locator("#child").getAttribute("open")) !== null;
async function chooseMissionOne(page) {
  await page.locator("#map button").nth(0).click();
}
async function fillDraft(page, { support = "Convite ou gesto neutro", actor = "Toque ou apontar da criança", result = "Resolveu como proposto", note = "Observação sintética" } = {}) {
  await page.locator("#support").selectOption({ label: support });
  if (actor) await page.locator("#actor").selectOption({ label: actor });
  await page.locator("#result").selectOption({ label: result });
  await page.locator("#note").fill(note);
}

async function holdAdult(page, selector) {
  await page.locator(selector).scrollIntoViewIfNeeded();
  const box = await page.locator(selector).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1100);
  await page.mouse.up();
}

async function exitAdult(page) {
  await holdAdult(page, "#returnAdult");
  await page.locator("#child").waitFor({ state: "hidden" });
}

const scenarios = [];
const scenario = (name, fn) => scenarios.push({ name, fn });

scenario("primeira missão sem explicação: abrir, treinar e voltar à aplicadora", async () => {
  const { context, page, requests, pageErrors } = await openPage();
  try {
    assert.equal(await page.locator("#age").inputValue(), "", "idade vazia não bloqueia a sessão");
    assert.equal(await page.isEnabled("#open"), true);
    await page.click("#practice");
    assert.equal(await dialogOpen(page), true);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "childTitle", "o foco inicial não é o botão de saída");
    assert.match(await text(page, "#route"), /Treino · nada é registrado/);
    await page.locator("#choices button").first().click();
    assert.equal(await page.locator("#choices button").first().getAttribute("aria-pressed"), "true");
    await page.locator("#returnAdult").focus();
    await page.keyboard.press("Enter");
    await page.locator("#child").waitFor({ state: "hidden" });
    assert.equal(await value(page, "#report").then((r) => r.includes("Tentativa")), false, "treino não grava tentativa");
    assert.equal(pageErrors.length, 0, pageErrors.join("; "));
    assert.equal(requests.length, 0, "a oficina não faz requisições");
  } finally {
    await context.close();
  }
});

scenario("saída por toque exige segurar; teclado sai direto", async () => {
  const { context, page } = await openPage();
  try {
    await page.click("#open");
    const exit = page.locator("#returnAdult");
    const box = await exit.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(250);
    await page.mouse.up();
    assert.equal(await dialogOpen(page), true, "toque curto não pode sair da tela da criança");
    assert.match(await text(page, "#returnAdult-adult-hint"), /segure/i);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(1100);
    await page.mouse.up();
    await page.locator("#child").waitFor({ state: "hidden" });
  } finally {
    await context.close();
  }
});

scenario("idade: vazia, válida, limites e frações; inválida bloqueia sem trocar a faixa", async () => {
  const { context, page } = await openPage();
  try {
    await page.fill("#age", "83");
    assert.equal(await value(page, "#band"), "4");
    await page.fill("#age", "84");
    assert.equal(await page.isDisabled("#open"), true);
    assert.equal(await page.isDisabled("#add"), true);
    assert.equal(await value(page, "#band"), "4", "idade inválida não escolhe outra faixa");
    assert.match(await text(page, "#ageHint"), /Idade inválida/);
    assert.equal(await page.getAttribute("#age", "aria-invalid"), "true");
    await page.fill("#age", "23");
    assert.equal(await page.isDisabled("#open"), true);
    await page.fill("#age", "24.5");
    assert.equal(await page.isDisabled("#open"), true, "fração não é mês inteiro");
    await page.fill("#age", "24");
    assert.equal(await page.isEnabled("#open"), true);
    assert.equal(await value(page, "#band"), "0");
    await page.fill("#age", "60");
    assert.equal(await value(page, "#band"), "3");
    await page.selectOption("#band", "1");
    assert.match(await text(page, "#ageHint"), /não corresponde à idade informada/);
    assert.equal(await page.isEnabled("#open"), true, "escolha explícita da faixa não é bloqueada");
  } finally {
    await context.close();
  }
});

scenario("rascunho acompanha a missão e não migra com a troca de faixa", async () => {
  const { context, page } = await openPage();
  try {
    await chooseMissionOne(page);
    await fillDraft(page, { note: "Rascunho sintético da faixa 2" });
    assert.match(await text(page, "#draftState"), /Há rascunho/);
    assert.match(await value(page, "#report"), /Há rascunho não registrado/);
    await page.selectOption("#band", "1");
    assert.equal(await value(page, "#note"), "", "o rascunho não pode aparecer em outra faixa");
    assert.match(await text(page, "#draftState"), /Sem rascunho/);
    await page.selectOption("#band", "0");
    assert.equal(await value(page, "#note"), "Rascunho sintético da faixa 2", "volta ao rascunho original");
    assert.doesNotMatch(await value(page, "#report"), /Tentativa 1/);
  } finally {
    await context.close();
  }
});

scenario("campos faltantes aparecem numa leitura; recusa e sem oportunidade ficam separadas", async () => {
  const { context, page } = await openPage();
  try {
    await chooseMissionOne(page);
    await page.locator("#support").selectOption({ label: "Convite ou gesto neutro" });
    const missing = await text(page, "#missing");
    assert.match(missing, /O que ocorreu/);
    assert.match(missing, /Ação observada e condição/);
    await page.click("#add");
    assert.equal((await text(page, "#missing")).trim(), "", "ao tentar registrar, a lista sai da linha de estado");
    assert.match(await text(page, "#warn"), /O que ocorreu/, "a lista de faltantes fica em uma única leitura, em #warn");
    assert.match(await text(page, "#warn"), /Ação observada e condição/);
    await page.locator("#result").selectOption({ label: "Recusou ou pausou" });
    await page.locator("#note").fill("Pediu pausa após o convite.");
    await page.click("#add");
    assert.match(await text(page, "#counts"), /recusa ou pausa: 1/);
    assert.match(await value(page, "#report"), /Recusa ou pausa registrada/);
    await page.locator("#support").selectOption({ label: "Sem oportunidade" });
    await page.locator("#result").selectOption({ label: "Sem oportunidade" });
    await page.locator("#note").fill("");
    await page.click("#add");
    assert.match(await text(page, "#counts"), /sem oportunidade: 1/);
    assert.match(await value(page, "#report"), /Sem oportunidade de resposta: não é resposta incorreta/);
    await page.locator("#support").selectOption({ label: "Convite ou gesto neutro" });
    await page.locator("#result").selectOption({ label: "Resolveu como proposto" });
    await page.locator("#actor").selectOption({ label: "Adulto respondeu sem indicação clara" });
    await page.locator("#note").fill("Teste de indicação");
    await page.click("#add");
    assert.match(await text(page, "#warn"), /Não atribua uma resposta/);
    assert.equal((await value(page, "#report")).includes("Teste de indicação"), false, "resposta sem indicação não é registrada");
  } finally {
    await context.close();
  }
});

scenario("pausa mantém a etapa; retorno guarda a apresentação; recomeçar limpa só a missão", async () => {
  const { context, page } = await openPage();
  try {
    await page.locator("#map button").nth(2).click();
    await page.click("#open");
    assert.equal(await text(page, "#cue"), "Veja estes cartões.");
    await holdAdult(page, "#phase");
    assert.equal(await text(page, "#cue"), "Qual você viu?");
    await page.click("#pause");
    assert.equal(await page.isVisible("#paused"), true);
    assert.equal(await page.isHidden("#show"), true, "a pausa oculta a atividade");
    await page.click("#pause");
    assert.equal(await text(page, "#cue"), "Qual você viu?", "continuar retorna à mesma etapa");
    await exitAdult(page);
    assert.match(await text(page, "#presentState"), /etapa de escolha, modelo oculto/);
    await page.click("#open");
    assert.equal(await text(page, "#cue"), "Qual você viu?", "reabrir mantém a etapa");
    await exitAdult(page);
    page.once("dialog", (dialog) => dialog.accept());
    await page.click("#restart");
    assert.match(await text(page, "#presentState"), /Nenhuma apresentação em andamento/);
    await page.click("#open");
    assert.equal(await text(page, "#cue"), "Veja estes cartões.", "recomeçar volta à apresentação");
  } finally {
    await context.close();
  }
});

scenario("encerrar mostra o fechamento e a próxima apresentação começa limpa", async () => {
  const { context, page } = await openPage();
  try {
    await chooseMissionOne(page);
    await page.click("#open");
    await page.locator("#choices button").first().click();
    await page.click("#finish");
    assert.equal(await page.isVisible("#closing"), false, "toque comum da criança não encerra a missão");
    assert.match(await text(page, "#finish-adult-hint"), /para encerrar/);
    await holdAdult(page, "#finish");
    assert.equal(await page.isVisible("#closing"), true);
    assert.equal(await page.isHidden("#show"), true);
    await exitAdult(page);
    assert.match(await text(page, "#presentState"), /Nenhuma apresentação em andamento/);
    await page.click("#open");
    assert.equal(await page.isHidden("#closing"), true);
    const slots = await page.locator("#assembly button").allTextContents();
    assert.ok(slots.length >= 1);
    await exitAdult(page);
  } finally {
    await context.close();
  }
});

scenario("cópia manual: sem permissão só seleciona; alterar o resumo cancela o aviso", async () => {
  const { context, page } = await openPage({ clipboard: "reject" });
  try {
    await chooseMissionOne(page);
    await fillDraft(page, { note: "Registro sintético para cópia" });
    await page.click("#add");
    await page.click("#copy");
    const status = await text(page, "#copyStatus");
    assert.match(status, /Resumo selecionado/);
    assert.doesNotMatch(status, /copiado/i, "não pode dizer copiado sem cópia");
    await page.fill("#nextStep", "Próxima oportunidade sintética");
    assert.equal(await text(page, "#copyStatus"), "", "o aviso anterior não vale para resumo editado");
  } finally {
    await context.close();
  }
  const ok = await openPage({ clipboard: "resolve" });
  try {
    await chooseMissionOne(ok.page);
    await fillDraft(ok.page, { note: "Registro sintético" });
    await ok.page.click("#add");
    await ok.page.click("#copy");
    assert.equal(await text(ok.page, "#copyStatus"), "Registro copiado.");
  } finally {
    await ok.context.close();
  }
});

scenario("limpeza: cancelar preserva o registro; confirmar devolve o estado inicial", async () => {
  const { context, page } = await openPage();
  try {
    await chooseMissionOne(page);
    await fillDraft(page, { note: "Registro sintético de limpeza" });
    await page.click("#add");
    const saved = await value(page, "#report");
    page.once("dialog", (dialog) => dialog.dismiss());
    await page.click("#reset");
    assert.equal(await value(page, "#report"), saved, "cancelar não perde registros");
    page.once("dialog", (dialog) => dialog.accept());
    await page.click("#reset");
    assert.match(await value(page, "#report"), /Nenhuma tentativa registrada/);
  } finally {
    await context.close();
  }
});

scenario("sem fala: o botão de ouvir some e o texto da instrução continua", async () => {
  const silent = await openPage({ speech: false });
  try {
    await silent.page.click("#open");
    assert.equal(await silent.page.isHidden("#listen"), true);
    assert.ok((await text(silent.page, "#cue")).length > 0);
  } finally {
    await silent.context.close();
  }
  const spoken = await openPage({ speech: true });
  try {
    await spoken.page.click("#open");
    assert.equal(await spoken.page.isVisible("#listen"), true);
  } finally {
    await spoken.context.close();
  }
});

for (const viewport of [
  { name: "telefone 390", width: 390, height: 844 },
  { name: "tablet 768", width: 768, height: 1024 },
  { name: "320 px", width: 320, height: 640 },
]) {
  scenario(`${viewport.name}: sem rolagem horizontal na preparação e na tela da criança`, async () => {
    const { context, page } = await openPage({ width: viewport.width, height: viewport.height, reducedMotion: "reduce" });
    try {
      const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert.ok((await overflow()) <= 1, `${viewport.name}: a página rola na horizontal`);
      await page.click("#open");
      const box = await page.locator("#child").boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= viewport.width + 1, `${viewport.name}: a tela da criança cabe na largura`);
      assert.ok((await page.evaluate(() => document.querySelector("#child").scrollWidth - document.querySelector("#child").clientWidth)) <= 1);
      await exitAdult(page);
    } finally {
      await context.close();
    }
  });
}

scenario("a tela da criança não mostra notas, histórico nem ação de registro", async () => {
  const { context, page } = await openPage();
  try {
    await page.click("#open");
    const child = await page.locator("#child").innerText();
    assert.doesNotMatch(child, /Registrar tentativa|Remover tentativa|Tentativa \d|Resumo|rascunho|Parabéns|Correto|Acertou|Muito bem/i);
    await exitAdult(page);
  } finally {
    await context.close();
  }
});

let failures = 0;
try {
  for (const { name, fn } of scenarios) {
    try {
      await fn();
      console.log(`ok · ${name}`);
    } catch (error) {
      failures += 1;
      console.error(`FALHOU · ${name}\n${error.stack ?? error}`);
    }
  }
} finally {
  await browser.close();
}
if (failures) {
  console.error(`superpowers-oficina-piloto: ${failures} cenário(s) falharam`);
  process.exit(1);
}
console.log(`[superpowers-oficina-piloto] ${scenarios.length} cenários sintéticos passaram`);
