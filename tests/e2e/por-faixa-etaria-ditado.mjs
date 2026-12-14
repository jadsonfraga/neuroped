// Ditado e leitura (Por Faixa Etária). Cenários independentes, fixtures 100% sintéticas:
//   LEI-01 · a vista infantil é neutra para todo desfecho; o gabarito e a classificação
//            ficam na revisão do aplicador, com retorno explícito à vista da criança.
//   LEI-02 · idade aplicada não muda sem confirmação; cancelar preserva item e respostas;
//            recarga, saída por navegação e reinício também avisam antes de descartar.
// Saída: uma linha por cenário e código 1 se algum falhar. Sem API real, sem rede externa.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";
import { itemsFor } from "../../client/src/features/cognitive-age/bank.ts";

ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(resolve(process.cwd(), "dist/public"), { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const PAGE_HASH = "#/por-faixa-etaria";
const FEEDBACK_ICONS = ["✅", "📝"];
const results = [];

async function newPage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const dialogs = [];
  const decision = { accept: false };
  page.on("dialog", async dialog => {
    dialogs.push(dialog.type());
    if (decision.accept) await dialog.accept();
    else await dialog.dismiss();
  });
  await page.route("**/*", route => (route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort()));
  return { context, page, dialogs, decision };
}

async function openPage(page) {
  await page.goto(server.origin + "/" + PAGE_HASH);
  const heading = page.getByRole("heading", { name: "Por Faixa Etária", exact: true });
  const login = page.locator("#login-email");
  await heading.or(login).first().waitFor();
  if (await login.isVisible().catch(() => false)) {
    await login.fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.getByTestId("login-form").locator("button[type=submit]").click();
    await heading.waitFor();
  }
}

const ageInput = page => page.locator("#idade-faixa");
const startButton = page => page.getByRole("button", { name: "Começar", exact: true });
const blockSection = page => page.locator('section[aria-labelledby="active-block-title"]');
const statusBox = page => blockSection(page).locator('[role="status"]').first();
const itemCounter = page => page.locator('ol[aria-label^="Item "]').getAttribute("aria-label");
const normalize = text => text.replace(/\s+/g, " ").trim();

async function startAge(page, age) {
  await ageInput(page).fill(String(age));
  await startButton(page).click();
}

async function answer(page, item, mode = "correct") {
  if (item.kind === "tap") {
    const option = mode === "correct" ? item.answer : item.options.find(o => o !== item.answer);
    await page.getByRole("group", { name: "Alternativas" }).getByRole("button", { name: option, exact: true }).click();
  } else if (item.kind === "build") {
    for (const letter of item.target) await page.locator(`button[aria-label="Letra ${letter}"]:not([disabled])`).first().click();
  } else {
    await page.getByRole("button", { name: "Registrar que a criança falou", exact: true }).click();
  }
}

const nextItem = page => page.getByRole("button", { name: "Próximo item", exact: true }).click();
const pause = ms => new Promise(resolveWait => setTimeout(resolveWait, ms));

async function scenario(name, body) {
  const started = Date.now();
  try {
    await body();
    results.push({ name, ok: true, ms: Date.now() - started });
  } catch (error) {
    results.push({ name, ok: false, message: String(error.message).split("\n")[0], ms: Date.now() - started });
  }
}

await scenario("A · idades 4 e 20 não iniciam; 5, 7 e 19 iniciam", async () => {
  const { page, context } = await newPage();
  try {
    await openPage(page);
    for (const age of ["4", "20"]) {
      await ageInput(page).fill(age);
      assert.equal(await startButton(page).isDisabled(), true, `${age} anos não deveria iniciar`);
    }
    for (const age of ["5", "7", "19"]) {
      await ageInput(page).fill(age);
      assert.equal(await startButton(page).isDisabled(), false, `${age} anos deveria iniciar`);
    }
  } finally {
    await context.close();
  }
});

await scenario("B · LEI-01 · toque certo e toque errado geram o mesmo retorno à criança", async () => {
  const { page, context } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    const items = itemsFor(5, "leitura");
    assert.equal(items[0].kind, "tap");
    assert.equal(items[1].kind, "tap");
    await answer(page, items[0], "correct");
    const afterCorrect = normalize(await statusBox(page).textContent());
    await nextItem(page);
    await answer(page, items[1], "wrong");
    const afterWrong = normalize(await statusBox(page).textContent());
    for (const icon of FEEDBACK_ICONS) {
      assert.equal(afterCorrect.includes(icon) || afterWrong.includes(icon), false, `${icon} aparece para a criança`);
    }
    assert.equal(afterWrong, afterCorrect, "o retorno infantil muda conforme o desfecho");
  } finally {
    await context.close();
  }
});

await scenario("C · LEI-01 · item de fala sem 'Respondeu certo/errado' e sem gabarito na vista infantil", async () => {
  const { page, context } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 7);
    const [item] = itemsFor(7, "leitura");
    assert.equal(item.kind, "say");
    const childText = await blockSection(page).innerText();
    assert.equal(/Respondeu (certo|errado)/.test(childText), false, "classificação aparece na vista infantil");
    assert.equal(/Resposta esperada/.test(childText), false, "gabarito aparece na vista infantil");
    assert.equal(childText.includes(item.expected), false, "a resposta esperada aparece na vista infantil");
  } finally {
    await context.close();
  }
});

await scenario("D · LEI-02 · idade aplicada é travada; troca cancelada preserva item e idade", async () => {
  const { page, context, dialogs, decision } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    const items = itemsFor(5, "leitura");
    await answer(page, items[0], "correct");
    await nextItem(page);
    assert.equal(await itemCounter(page), "Item 2 de 4");
    assert.notEqual(await ageInput(page).getAttribute("readonly"), null, "idade aplicada continua editável sem confirmação");
    decision.accept = false;
    await page.getByRole("button", { name: "Trocar idade", exact: true }).click();
    assert.ok(dialogs.includes("confirm"), "a troca de idade não pediu confirmação");
    assert.equal(await itemCounter(page), "Item 2 de 4", "cancelar a troca perdeu o item");
    assert.equal(await ageInput(page).inputValue(), "5", "cancelar a troca alterou a idade");
  } finally {
    await context.close();
  }
});

await scenario("E · LEI-02 · reiniciar com progresso pede confirmação; cancelar mantém o item", async () => {
  const { page, context, dialogs, decision } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    await answer(page, itemsFor(5, "leitura")[0], "correct");
    await nextItem(page);
    decision.accept = false;
    await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
    assert.ok(dialogs.includes("confirm"), "reiniciar descartou o progresso sem confirmação");
    assert.equal(await itemCounter(page), "Item 2 de 4", "cancelar o reinício perdeu o item");
  } finally {
    await context.close();
  }
});

await scenario("F · LEI-02 · recarregar (Ctrl/⌘+R) com progresso avisa antes de descartar", async () => {
  const { page, context, dialogs } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    await answer(page, itemsFor(5, "leitura")[0], "correct");
    await nextItem(page);
    await page.reload({ timeout: 4000 }).catch(() => {});
    assert.ok(dialogs.includes("beforeunload"), "recarregar descartou o progresso sem aviso");
  } finally {
    await context.close();
  }
});

await scenario("G · LEI-02 · voltar pela navegação com progresso pede confirmação e mantém a rota", async () => {
  const { page, context, dialogs, decision } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    await answer(page, itemsFor(5, "leitura")[0], "correct");
    await nextItem(page);
    decision.accept = false;
    await page.evaluate(() => {
      window.location.hash = "#/";
    });
    await pause(400);
    assert.ok(dialogs.includes("confirm"), "a saída pela navegação não pediu confirmação");
    assert.match(page.url(), /#\/por-faixa-etaria/, "a rota mudou sem confirmação");
  } finally {
    await context.close();
  }
});

await scenario("H · revisão do aplicador: classificação, retorno explícito e registro sem ausências no denominador", async () => {
  const { page, context } = await newPage();
  try {
    await openPage(page);
    await startAge(page, 5);
    const items = itemsFor(5, "leitura");
    await answer(page, items[0], "correct");
    await nextItem(page);
    await answer(page, items[1], "wrong");
    await nextItem(page);
    await answer(page, items[2]);
    await nextItem(page);
    await answer(page, items[3], "correct");
    const childBeforeReview = normalize(await blockSection(page).innerText());
    assert.equal(/acertos|não acertos|Correspondente|Diferente/.test(childBeforeReview), false, "contagem visível antes da revisão");
    await page.getByRole("button", { name: "Abrir revisão do aplicador", exact: true }).click();
    const review = page.getByRole("region", { name: "Revisão do aplicador" });
    await review.waitFor();
    const classes = ["Correspondente", "Diferente", "Problema técnico ou de acesso", "Correspondente"];
    for (let index = 0; index < classes.length; index++) {
      await review.getByLabel(`Classificação do item ${index + 1}`).selectOption({ label: classes[index] });
    }
    await review.getByRole("button", { name: "Concluir revisão", exact: true }).click();
    const childAfterReview = normalize(await blockSection(page).innerText());
    assert.equal(/acertos|não acertos|Correspondente|Diferente|Problema técnico/.test(childAfterReview), false, "a vista infantil mostra o resultado após a revisão");
    await page.getByRole("button", { name: "Registro do aplicador", exact: true }).click();
    const registry = page.getByRole("region", { name: "Registro do aplicador" });
    await registry.waitFor();
    const registryText = normalize(await registry.innerText());
    assert.match(registryText, /Itens avaliados: 3/, registryText);
    assert.match(registryText, /Acertos: 2/, registryText);
    assert.match(registryText, /Não acertos: 1/, registryText);
    assert.match(registryText, /Ausências[^:]*: 1/, registryText);
    await page.getByRole("button", { name: "Voltar à vista infantil", exact: true }).click();
    assert.match(normalize(await blockSection(page).innerText()), /Leitura concluída/);
  } finally {
    await context.close();
  }
});

await browser.close();
await server.close();
for (const result of results) {
  console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}${result.ok ? "" : ` — ${result.message}`}`);
}
const failed = results.filter(result => !result.ok).length;
console.log(`${results.length - failed}/${results.length} cenários verdes`);
process.exitCode = failed ? 1 : 0;
