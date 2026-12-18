// Published frontend bytes, synthetic API, and no clinical writes to production.
// Run with: EXPECTED_COMMIT=<main SHA> node --use-env-proxy tests/e2e/amanda-published.mjs
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const expected = process.env.EXPECTED_COMMIT?.trim();
assert.match(expected ?? "", /^[a-f0-9]{40}$/, "EXPECTED_COMMIT deve ser o SHA completo publicado");
const canonical = "https://neuroped.pages.dev";
const targets = [
  // Variante fixa por destino; nunca detectar pelo DOM. O piloto Amanda 60 foi
  // reativado em produção por ordem do Dr. Jadson em 14/12/2026: o build do
  // Cloudflare liga VITE_CIRCUITO_AMANDA_60=1 (deploy-cloudflare.yml) e o espelho
  // Vercel não liga a flag, então segue no modo clássico.
  { origin: canonical, mode: "circuito" },
  { origin: "https://superneuroped.vercel.app", mode: "classico" },
];

async function relayPublished(origin) {
  const server = createServer(async (request, response) => {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") {
        response.writeHead(405).end();
        return;
      }
      const path = new URL(request.url ?? "/", "http://localhost");
      if (path.pathname.startsWith("/api/")) { response.writeHead(403).end(); return; }
      const upstream = await fetch(origin + path.pathname + path.search, { method: request.method, redirect: "follow" });
      const body = Buffer.from(await upstream.arrayBuffer());
      response.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") ?? "application/octet-stream",
        "cache-control": "no-store",
      }).end(request.method === "HEAD" ? undefined : body);
    } catch (error) {
      response.writeHead(502, { "content-type": "text/plain" }).end(String(error));
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  return { origin: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(resolve => server.close(resolve)) };
}

const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const { origin, mode } of targets) {
    const sentinelResponse = await fetch(origin + "/deploy-check.json");
    assert.equal(sentinelResponse.status, 200, `${origin}: sentinela pública`);
    const sentinel = await sentinelResponse.json();
    assert.match(sentinel.commit ?? "", /^[a-f0-9]{7,40}$/, `${origin}: SHA inválido`);
    assert.ok(expected.startsWith(sentinel.commit), `${origin}: SHA publicado ${sentinel.commit}`);
    const api = await startStaticServer("client/public", { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }) });
    const published = await relayPublished(origin);
    const context = await browser.newContext({ viewport: { width: 1024, height: 768 }, hasTouch: true, serviceWorkers: "block" });
    const pageErrors = [];
    const realApiRequests = [];
    const synthetic = [];
    try {
      await context.addInitScript(storage => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      await context.route("**/*", route => {
        const url = new URL(route.request().url());
        if (url.origin === published.origin) return route.continue();
        realApiRequests.push(`${route.request().method()} ${url.origin}${url.pathname}`);
        return route.abort();
      });
      await context.route(/\/api\//, async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (url.origin !== published.origin && url.origin !== canonical) {
          realApiRequests.push(`${request.method()} ${url.origin}${url.pathname}`);
          return route.abort();
        }
        const cors = {"access-control-allow-origin":published.origin,"access-control-allow-credentials":"true","access-control-allow-methods":"GET, POST, HEAD, OPTIONS","access-control-allow-headers":request.headers()["access-control-request-headers"] || "content-type, authorization"};
        if (request.method() === "OPTIONS") return route.fulfill({status:204,headers:cors});
        const headers = { ...request.headers() };
        delete headers.host;
        const response = await fetch(api.origin + url.pathname + url.search, {
          method: request.method(), headers,
          body: request.postDataBuffer() ?? undefined,
        });
        if (/auth|clinic/i.test(url.pathname)) synthetic.push([request.method(), url.origin === published.origin ? "relay" : "canonical-intercepted", url.pathname, response.status]);
        await route.fulfill({ status: response.status, headers:cors, contentType: response.headers.get("content-type") ?? "application/json", body: Buffer.from(await response.arrayBuffer()) });
      });
      const page = await context.newPage();
      page.on("pageerror", error => pageErrors.push(error.message));
      page.on("dialog", dialog => dialog.accept());
      await page.goto(published.origin + "/?next=%2Famanda#/login");
      await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
      await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
      await page.getByTestId("login-form").locator('button[type="submit"]').click();
      await page.waitForURL(url => url.hash === "#/amanda");
      const classic = page.getByTestId("amanda-workspace");
      const circuit = page.getByTestId("circuito60");
      const expectedPanel = mode === "classico" ? classic : circuit;
      const otherPanel = mode === "classico" ? circuit : classic;
      try {
        await expectedPanel.waitFor({ state: "visible", timeout: 15000 });
      } catch (error) {
        const screen = {
          origin, mode, hash: new URL(page.url()).hash,
          headings: await page.locator("h1").allTextContents(),
          classic: await classic.count(), circuit: await circuit.count(), synthetic, pageErrors,
        };
        throw new Error(`Tela publicada incompatível: ${JSON.stringify(screen)}`, { cause: error });
      }
      assert.equal(await otherPanel.count(), 0, `${origin}: apenas a variante esperada`);
      assert.ok(synthetic.some(([method, , path, status]) =>
        method === "POST" && path === "/api/auth/login" && status === 200), `${origin}: login sintético confirmado`);
      if (mode === "classico") {
        const panel = page.getByTestId("amanda-workspace");
        const step = page.getByTestId("amanda-step");
        const button = name => panel.getByRole("button", { name, exact: true });
        await panel.getByLabel("Idade em meses completos").fill("48");
        await button("Iniciar roteiro").click();
        await step.waitFor();
        const outcomes = step.getByRole("radiogroup", { name: "O que aconteceu", exact: true });
        await outcomes.getByRole("radio", { name: "Observado após convite", exact: true }).check();
        await step.getByLabel("Apoio oferecido").selectOption("Demonstração");
        await step.getByLabel("Resposta observada e apoio").fill("Resposta sintética somente após demonstração.");
        await step.getByTestId("amanda-record-issues").getByText(/momento da resposta/i).waitFor();
        await button("Encerrar e revisar").click();
        const findings = panel.getByTestId("amanda-findings");
        assert.equal(await findings.getByRole("checkbox").count(), 0, `${origin}: desfecho incompatível não entra`);
        await button("Voltar ao roteiro sem descartar").click();
        await button("Retomar roteiro").click();
        await outcomes.getByRole("radio", { name: "Não demonstrou nesta oportunidade", exact: true }).check();
        await step.getByLabel("Apoio oferecido").selectOption("Sem apoio adicional");
        await step.getByLabel("Resposta observada e apoio").fill("Sem resposta na primeira tentativa sintética.");
        await step.getByTestId("amanda-retry").locator("summary").click();
        await step.getByLabel("Desfecho da reapresentação").selectOption("Observado com apoio");
        await step.getByLabel("Apoio usado na reapresentação").selectOption("Demonstração");
        await step.getByLabel("O que ocorreu na reapresentação").fill("Apontou na reapresentação sintética.");
        await button("Encerrar e revisar").click();
        assert.equal(await findings.getByRole("checkbox").count(), 1, `${origin}: reapresentação distinta elegível`);
        await findings.getByRole("checkbox").check();
        const preview = findings.getByTestId("amanda-findings-text");
        await preview.fill("Edição sintética publicada da revisão.");
        await button("Voltar ao roteiro sem descartar").click();
        await button("Retomar roteiro").click();
        await button("Encerrar e revisar").click();
        assert.equal(await preview.inputValue(), "Edição sintética publicada da revisão.", `${origin}: edição preservada`);
        await button("Voltar ao roteiro sem descartar").click();
        await button("Retomar roteiro").click();
        await step.getByLabel("O que ocorreu na reapresentação").fill("");
        await button("Encerrar e revisar").click();
        assert.equal(await findings.getByRole("checkbox").count(), 0, `${origin}: reapresentação incompleta perde elegibilidade`);
        assert.equal(await preview.inputValue(), "", `${origin}: texto antigo não aparece como atual`);
        assert.equal(await preview.evaluate(node => node.readOnly), true, `${origin}: edição desatualizada exige decisão`);
        await findings.getByText("Consultar edição anterior", { exact: true }).click();
        assert.equal(await findings.getByLabel("Edição anterior da prévia").inputValue(), "Edição sintética publicada da revisão.");
        await findings.getByRole("button", { name: "Revisar edição anterior", exact: true }).click();
        assert.equal(await preview.inputValue(), "Edição sintética publicada da revisão.", `${origin}: revisão explícita recupera o texto`);
        assert.match(await findings.getByRole("status").innerText(), /achados que deixaram de ser elegíveis/i);
        await button("Voltar ao roteiro sem descartar").click();
        await button("Retomar roteiro").click();
        await outcomes.getByRole("radio", { name: "Interrompido antes de concluir", exact: true }).check();
        await step.getByLabel("Resposta observada e apoio").fill("Apontou antes da interrupção sintética.");
        await button("Encerrar e revisar").click();
        const review = panel.getByTestId("amanda-review");
        assert.match(await review.innerText(), /Interrompido antes de concluir/);
        assert.match(await review.innerText(), /Apontou antes da interrupção sintética/);
        assert.doesNotMatch(await review.innerText(), /Nada observável nesta vez/);
        await page.getByTestId("button-session-exit").filter({ visible: true }).click();
        await page.getByTestId("login-form").waitFor();
        await page.goto(published.origin + "/?next=%2Famanda#/login");
        await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
        await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
        await page.getByTestId("login-form").locator('button[type="submit"]').click();
        await page.waitForURL(url => url.hash === "#/amanda");
        assert.equal(await panel.getByLabel("Idade em meses completos").inputValue(), "", `${origin}: logout descartou o roteiro`);
        assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("Edição sintética publicada da revisão.")), false);
        assert.deepEqual(pageErrors, [], `${origin}: erros JS`);
        assert.deepEqual(realApiRequests, [], `${origin}: nenhuma chamada externa fora do relay`);
        console.log(`✓ ${origin}: SHA ${sentinel.commit}, conciliação, reapresentação, edição, observação parcial e novo login`);
        continue;
      }
      const panel = circuit;
      const age = panel.getByLabel("Idade em meses completos");
      const button = name => panel.getByRole("button", { name, exact: true });
      await age.fill("48");
      await button("Iniciar circuito").click();
      await panel.getByRole("article", { name: "Painel da assistente" }).waitFor();
      await panel.getByLabel("Nota curta opcional (sem identificador)").fill("Marcador sintético CI, sem paciente.");
      const observation = button("Demonstrou com apoio verbal");
      await observation.click();
      assert.equal(await observation.getAttribute("aria-pressed"), "true");
      await button("Pausar").click();
      await button("Retomar").click();
      await button("Encerrar e revisar").click();
      const review = panel.getByTestId("circuito60-review");
      await review.waitFor();
      assert.equal(await review.getByLabel("Desfecho").first().inputValue(), "demonstrou-com-apoio-verbal", "desfecho preservado na revisão");
      assert.match(await review.innerText(), /Mapa descritivo por domínio/, "mapa presente");
      await review.getByTestId("circuito60-protocol-version").locator("summary").click();
      assert.match(await review.getByTestId("circuito60-protocol-version").locator("code").innerText(), /^[a-f0-9]{64}$/);
      await button("Descartar e iniciar outro").click();
      await page.getByRole("alertdialog").getByRole("button", {name:"Descartar", exact:true}).click();
      await age.waitFor();
      assert.equal(await review.count(), 0);
      assert.equal(await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes("Marcador sintético CI")), false);
      assert.deepEqual(pageErrors, []);
      assert.deepEqual(realApiRequests, []);
      console.log(`PASSOU ${origin}: ${sentinel.commit}, Circuito 48m, registro, pausa, revisão, protocolo e descarte; API sintética`);
    } finally {
      await context.close();
      await published.close();
      await api.close();
    }
  }
} finally {
  await browser.close();
}
