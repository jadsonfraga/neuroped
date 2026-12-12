import assert from "node:assert/strict";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import {
  createSyntheticClinicalApi,
  SYNTHETIC_CREDENTIALS,
  SYNTHETIC_PATIENTS,
} from "../../scripts/lib/synthetic-clinical-api.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const dist = process.env.SOCIAL_MIND_NAVIGATION_TEST_DIST || ensureClientBuild(repoRoot, "authenticated");
const server = await startStaticServer(dist, { port: 0, apiHandler: createSyntheticClinicalApi() });
let browser;

try {
  browser = await chromium.launch(auditBrowserLaunchOptions());
  const context = await browser.newContext({ viewport: { width: 1024, height: 800 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await context.route("**/*", (route) => new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  const page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.setDefaultTimeout(12_000);

  const navigate = (path) => page.goto(`${server.origin}/#${path}`);
  const entry = page.getByTestId("social-mind-entry");
  const age = page.getByTestId("social-mind").getByLabel("Idade cronológica em meses");

  await navigate("/testes-cognitivos");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await entry.waitFor();
  await page.getByLabel("Idade da criança (anos)").fill("1");
  await page.getByLabel("Meses adicionais", { exact: true }).fill("11");
  await entry.click();
  assert.equal(await age.inputValue(), "23", "a idade exata acompanha a observação precoce");

  await page.goto(`${server.origin}/?socialMind=1&patientId=old-synthetic&months=192#/testes-diretos`);
  await page.getByRole("navigation", { name: "Modalidade de observação" }).getByRole("link", { name: "NeuroPed Social Mind" }).click();
  await age.waitFor();
  assert.equal(await age.inputValue(), "", "uma entrada genérica não herda idade de outra ficha");
  assert.equal(new URL(page.url()).searchParams.get("patientId"), null, "uma entrada genérica não herda paciente de outra ficha");

  await navigate("/tea");
  await page.getByRole("heading", { name: "Checklists TEA" }).waitFor();
  await entry.getByText("Em desenvolvimento · sem validação psicométrica").waitFor();

  await navigate("/filtro");
  const search = page.getByTestId("input-search");
  await search.fill("ironia 17 anos e 11 meses");
  await entry.waitFor();
  assert.match(await entry.getAttribute("href"), /months=215(?:$|&)/);
  await search.fill("ironia 18 anos");
  await entry.waitFor({ state: "detached" });
  await search.fill("teoria da mente 2 anos");
  await entry.click();
  assert.equal(await age.inputValue(), "24", "a busca clínica repassa meses completos, sem usar a média da faixa");

  const { id: patientId } = SYNTHETIC_PATIENTS.first;
  await navigate(`/paciente/${patientId}`);
  await page.getByRole("tab", { name: "Cogteste", exact: true }).click();
  await page.getByTestId("functional-lab").getByLabel("Idade cronológica em meses").fill("96");
  await entry.click();
  assert.equal(await age.inputValue(), "96");
  const url = new URL(page.url());
  const query = new URLSearchParams(url.hash.includes("?") ? url.hash.split("?")[1] : url.search);
  assert.equal(query.get("patientId"), null, "o identificador do paciente não fica na URL");
  assert.equal(await page.evaluate(() => history.state?.npRouteParams?.patientId), patientId, "Cogteste preserva o contexto do prontuário sintético");

  assert.deepEqual(pageErrors, []);
  console.log("[social-mind] acesso testado por faixa etária, catálogo direto, TEA, filtro e Cogteste.");
} finally {
  await browser?.close();
  await server.close();
}
