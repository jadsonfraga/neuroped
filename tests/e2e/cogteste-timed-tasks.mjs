/**
 * Cogteste · tarefas cronometradas (onda 1) na bancada sintética do
 * Cognitive Lab. Somente dados sintéticos; nenhuma API real.
 *
 * Prova no navegador: a lista aparece dentro do Cogteste, as quatro tarefas
 * abrem dentro da própria aba (sem a rota legada /cognitive-lab), voltam à
 * lista e nada do Cognitive Lab é gravado no armazenamento do navegador.
 *
 * Pré-requisito: `npm run build:client` e
 * `node --import tsx tests/helpers/build-cognitive-lab-preview.mts`.
 */
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";

const PORT = Number(process.env.PORT || 4321);
const server = await startStaticServer(resolve("dist/cognitive-preview"), {
  port: PORT,
  // Nenhuma API real: leituras clínicas respondem 404 e a tela segue.
  apiHandler: async () => false,
});
const baseUrl = server.origin;
const browser = await chromium.launch(auditBrowserLaunchOptions());
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1024, height: 900 } });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${baseUrl}/index.html`, { waitUntil: "domcontentloaded" });

  const entry = page.getByTestId("timed-tasks-entry");
  await entry.waitFor({ state: "visible", timeout: 20_000 });
  await assert.doesNotReject(entry.getByText("Sem norma validada", { exact: false }).first().waitFor());

  // Bancada sintética: nascimento 12/04/2017, 9 anos. Fora da faixa: provas
  // do pré-escolar ficam desabilitadas.
  for (const id of ["separa-cor-forma", "coracao-flor"]) {
    assert.equal(await page.getByTestId(`timed-task-${id}`).isEnabled(), false, `${id} fora da faixa aos 9 anos`);
  }

  for (const id of ["go-no-go", "cpt-np", "digit-span", "corsi-block", "qual-e-maior", "corrida-nomes", "segura-tempo", "semaforo"]) {
    const button = page.getByTestId(`timed-task-${id}`);
    assert.equal(await button.isEnabled(), true, `${id} habilitada para 9 anos`);
    await button.click();
    const runner = page.locator(`[data-testid="timed-task-runner"][data-task="${id}"]`);
    await runner.waitFor({ state: "visible", timeout: 10_000 });
    assert.equal(await runner.locator('a[href="/cognitive-lab"]').count(), 0, `${id} sem link para a rota legada`);
    await runner.getByRole("button", { name: "Voltar às tarefas cronometradas" }).click();
    await entry.waitFor({ state: "visible", timeout: 10_000 });
  }

  const stored = await page.evaluate(() => [
    ...Object.keys(window.localStorage),
    ...Object.keys(window.sessionStorage),
  ].filter((key) => /cognitive-lab/i.test(key)));
  assert.deepEqual(stored, [], "nenhuma chave do Cognitive Lab no navegador");
  assert.deepEqual(errors, [], "sem erro de página");
  console.log("Cogteste · tarefas cronometradas: 8 tarefas da faixa abrem e voltam dentro da aba, 2 fora da faixa desabilitadas, sem gravação local");
} finally {
  await browser.close();
  await server.close();
}
