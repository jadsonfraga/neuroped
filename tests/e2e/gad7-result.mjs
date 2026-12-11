import assert from "node:assert/strict";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const server = await startStaticServer(ensureClientBuild(process.cwd()), { port: 0 });
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  const page = await browser.newPage();
  await page.addInitScript(values => {
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await page.goto(server.origin + "/#/gad7");
  await page.getByRole("heading", { name: "GAD-7 Pediátrico" }).waitFor();
  const groups = page.getByRole("radiogroup");
  assert.equal(await groups.count(), 7);
  for (let index = 0; index < 7; index++) await groups.nth(index).locator('label[for$="-o1"]').click();
  await page.getByTestId("button-submit-sticky").click();
  const result = page.getByTestId("scale-calculated-result");
  await result.waitFor();
  assert.match(await result.innerText(), /Pontuação Total GAD-7 \(máx\. 21\): 7/);
  assert.match(await result.innerText(), /Ansiedade Leve/);
  assert.equal(await page.getByText("Sentir-se nervoso(a), ansioso(a) ou no limite", { exact: true }).count(), 1,
    "a pergunta aparece uma vez no resultado visível");
  console.log("GAD-7: regra existente exibida, sete respostas sem duplicação visual.");
} finally {
  await browser.close();
  await server.close();
}
