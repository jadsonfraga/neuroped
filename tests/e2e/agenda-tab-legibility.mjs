import assert from "node:assert/strict";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

const clinicalApi = createSyntheticClinicalApi();
let receptionReads = 0;
let operationsWrites = 0;
const server = await startStaticServer(ensureClientBuild(process.cwd(), "authenticated"), {
  port: 4668,
  apiHandler(request, response, pathname, query) {
    if (pathname === "/api/operations" && request.method !== "GET") operationsWrites++;
    if (pathname === "/api/operations" && query.get("resource") === "day") {
      receptionReads++;
      const date = query.get("date");
      response.writeHead(200, { "content-type": "application/json" });
      // Simula o dashboard devolvido por engano e, na releitura, o contrato correto.
      response.end(JSON.stringify(receptionReads === 1 ? { profile: {}, services: [] } : {
        date, timezone: "America/Recife", nowLocal: `${date}T09:00`, providerName: "Equipe sintética",
        appointments: [], truncated: false,
      }));
      return true;
    }
    if (pathname === "/api/operations" && query.get("resource") === "financial_report") {
      // O GET de relatório não retorna a mesma estrutura do dashboard.
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({
        period: { from: query.get("from"), to: query.get("to"), basis: "appointment_date" },
        summary: {
          appointments: 0, attended: 0, completed: 0, cancelled: 0, noShow: 0,
          expectedCents: 0, paidCents: 0, pendingCents: 0, refundedCents: 0, waivedCount: 0, noAmountCount: 0,
        },
        byPaymentMethod: [], byService: [], rows: [], truncated: false,
      }));
      return true;
    }
    return clinicalApi(request, response, pathname, query);
  },
});
let browser;
try {
  const response = await fetch(`${server.origin}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(SYNTHETIC_CREDENTIALS),
  });
  assert.equal(response.status, 200);
  const session = await response.json();
  browser = await chromium.launch(auditBrowserLaunchOptions());
  for (const width of [360, 390, 820, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 850 }, hasTouch: width < 1024, reducedMotion: "reduce" });
    try {
      await context.addInitScript(({ storage, session }) => {
        for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
        sessionStorage.setItem("neuroped:access", session.accessToken);
        sessionStorage.setItem("neuroped:refresh", session.refreshToken);
        sessionStorage.setItem("neuroped:user", JSON.stringify(session.user));
      }, { storage: ACCEPTED_FIRST_VISIT_STORAGE, session });
      const page = await context.newPage();
      const pageErrors = [];
      page.on("pageerror", (error) => pageErrors.push(error.message));
      await page.goto(`${server.origin}/#/agenda`);
      const shell = page.getByTestId("agenda-shell");
      const list = shell.getByRole("tablist");
      await list.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const cramped = await list.getByRole("tab").evaluateAll(nodes => nodes
        .map(tab => {
          const rect = tab.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(tab);
          const text = range.getBoundingClientRect();
          return { label: tab.innerText, textWidth: text.width, buttonWidth: rect.width };
        }).filter(tab => (tab.buttonWidth + 1) < tab.textWidth));
      assert.deepEqual(cramped, [], `rótulos devem caber em suas abas a ${width}px`);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      const first = list.getByRole("tab", { name: "Agenda", exact: true });
      const last = list.getByRole("tab").last();
      await first.focus();
      await page.keyboard.press("End");
      await last.and(list.getByRole("tab", { selected: true })).waitFor({ timeout: 4000 });
      await page.getByTestId("financial-summary").waitFor({ timeout: 4000 });
      await page.waitForFunction(() => {
        const tab = document.activeElement;
        const bar = tab?.closest('[role="tablist"]');
        if (!tab || !bar) return false;
        const a = tab.getBoundingClientRect(), b = bar.getBoundingClientRect();
        return a.left >= b.left - 1 && a.right <= b.right + 1;
      });
      await page.keyboard.press("Home");
      await first.and(list.getByRole("tab", { selected: true })).waitFor({ timeout: 4000 });
      if (width === 390) {
        await list.getByRole("tab", { name: "Recepção do dia", exact: true }).click();
        const reception = shell.getByTestId("reception-day");
        const alert = reception.getByRole("alert");
        try {
          await alert.getByText(/não foi possível carregar/i).waitFor({ timeout: 4000 });
        } catch {
          assert.fail(`Falha deveria permanecer na aba (leituras=${receptionReads}; erro de página=${pageErrors.join("; ") || "não registrado"}; abas visíveis=${await list.isVisible()})`);
        }
        assert.equal(await list.isVisible(), true, "a resposta inválida não desmonta as abas");
        assert.equal(await reception.getByTestId("reception-empty").isVisible(), false, "falha não significa dia vazio");
        assert.equal(await reception.getByTestId("reception-print").isDisabled(), true, "sem dados válidos não imprime folha enganosa");
        await alert.getByRole("button", { name: "Tentar novamente" }).click();
        await reception.getByTestId("reception-empty").waitFor();
        assert.equal(receptionReads, 2, "uma leitura inválida e uma releitura bem-sucedida");
        // Plano de queda: a lista do dia sai em janela própria, sem assinatura.
        const [sheet] = await Promise.all([
          context.waitForEvent("page"),
          reception.getByTestId("reception-print").click(),
        ]);
        await sheet.locator("#report").getByText(/Nenhuma consulta marcada neste dia\./).waitFor({ timeout: 4000 });
        const sheetText = await sheet.locator("#report").textContent();
        assert.match(sheetText, /^Agenda do dia \d{2}\/\d{2}\/\d{4}/);
        assert.match(sheetText, /dados pessoais/);
        assert.equal(await sheet.locator("img").count(), 0, "folha da recepção não leva fac-símile de assinatura");
        await sheet.close();
        assert.equal(await reception.getByTestId("reception-print-blocked").count(), 0);
        assert.equal(operationsWrites, 0, "a recuperação não executa mutações");
        assert.deepEqual(pageErrors, [], "a aba não pode lançar erro fora de sua superfície");
        await first.click();
        await first.and(list.getByRole("tab", { selected: true })).waitFor({ timeout: 4000 });
        console.log("✓ Recepção: resposta incompatível isolada à aba; releitura sem escrita");
      }
      if (process.env.NEUROPED_AGENDA_SCREENSHOT && width === 390) {
        await page.screenshot({ path: process.env.NEUROPED_AGENDA_SCREENSHOT, animations: "disabled" });
      }
      console.log(`✓ Agenda ${width}px: rótulos legíveis, sem overflow e teclado alcança as abas`);
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
