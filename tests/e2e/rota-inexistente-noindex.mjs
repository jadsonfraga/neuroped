// E2E: rota inexistente mostra a tela "Página não encontrada" marcada como
// noindex, sem afetar rotas válidas nem o link por caminho /agendar, que
// depende do fallback do Cloudflare Pages. Caminhos aninhados (/c/<clínica>/agendar)
// ficam fora: com base "./" o index.html servido ali busca os assets no
// diretório aninhado, então essa rota não carrega o app neste emulador.
// O fallback é emulado por rota (index.html com HTTP 200, como em produção).
// API sintética; nenhum dado real, nenhuma rede externa.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi } from "../../scripts/lib/synthetic-clinical-api.mjs";

const server = await startStaticServer("dist/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const pageErrors = [];
const robots = (page) => page.evaluate(() =>
  [...document.querySelectorAll('meta[name="robots"]')].map((m) => m.getAttribute("content")).join(","));

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: "block" });
  await context.addInitScript((storage) => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Fallback de SPA do Cloudflare Pages: caminho sem arquivo recebe o index.html.
  await context.route(/\/(rota-inexistente-teste|agendar)(\?.*)?$/, (route) =>
    route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", path: "dist/public/index.html" }));
  const page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(String(error)));

  // 1) Rota inexistente por hash: tela de 404 com noindex e título próprio.
  await page.goto(`${server.origin}/#/rota-inexistente-teste`);
  await page.getByTestId("not-found-page").waitFor();
  await page.getByRole("heading", { name: "Página não encontrada" }).waitFor();
  assert.equal(await robots(page), "noindex");
  assert.equal(await page.title(), "Página não encontrada · NeuroPed");
  console.log("Rota inexistente por hash: 404 na tela, noindex");

  // 2) Saindo da tela de 404, a marcação sai junto.
  await page.getByTestId("not-found-home").click();
  await page.waitForFunction(() => !document.querySelector('[data-testid="not-found-page"]'));
  assert.equal(await robots(page), "");
  assert.notEqual(await page.title(), "Página não encontrada · NeuroPed");
  console.log("Saída da 404: noindex removido");

  // 3) Rota inexistente por caminho: vira hash e cai na mesma 404 com noindex.
  await page.goto(`${server.origin}/rota-inexistente-teste`);
  await page.waitForURL((url) => url.hash === "#/rota-inexistente-teste");
  await page.getByTestId("not-found-page").waitFor();
  assert.equal(await robots(page), "noindex");
  console.log("Rota inexistente por caminho: 404 na tela, noindex");

  // 4) Link por caminho válido continua abrindo, sem 404 e sem noindex.
  for (const [path, hash] of [
    ["/agendar", /^#\/agendar$/],
  ]) {
    await page.goto(`${server.origin}${path}`);
    await page.waitForURL((url) => hash.test(url.hash));
    await page.waitForLoadState("networkidle");
    assert.equal(await page.getByTestId("not-found-page").count(), 0, `${path} não pode cair na 404`);
    assert.equal(await robots(page), "", `${path} não pode ficar noindex`);
    console.log(`Link por caminho ${path}: abre a rota, sem noindex`);
  }

  // 5) Rota pública válida por hash: sem 404 e sem noindex.
  await page.goto(`${server.origin}/#/sobre`);
  await page.waitForLoadState("networkidle");
  assert.equal(await page.getByTestId("not-found-page").count(), 0);
  assert.equal(await robots(page), "");
  console.log("Rota válida #/sobre: sem noindex");

  assert.deepEqual(pageErrors, [], `erros de página: ${pageErrors.join(" | ")}`);
  await context.close();
  console.log("Rota inexistente E2E: ok");
} finally {
  await browser.close();
  await server.close();
}
