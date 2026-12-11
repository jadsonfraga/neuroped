// Amanda — jornada E2E dedicada por faixa etária (17 faixas, 0–239 meses).
// Complementa tests/e2e/amanda.mjs (cenários profundos em idades selecionadas):
// aqui cada faixa é iniciada, percorrida etapa a etapa, pausada/retomada,
// revisada e descartada, só com dados sintéticos. Sem escore, norma ou
// diagnóstico: verifica-se roteiro, preservação temporária e ausência de
// gravação clínica, nunca desempenho.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS } from "../../scripts/lib/synthetic-clinical-api.mjs";

// Uma idade representativa por faixa; os limites de faixa já são cobertos em amanda.mjs.
const BANDS = [
  { months: 0, neonatal: "early", band: "Nascimento a 27 dias" },
  { months: 1, band: "28 dias a 2 meses" },
  { months: 4, band: "3 a 5 meses" },
  { months: 7, band: "6 a 8 meses" },
  { months: 10, band: "9 a 11 meses" },
  { months: 13, band: "12 a 14 meses" },
  { months: 16, band: "15 a 17 meses" },
  { months: 20, band: "18 a 23 meses" },
  { months: 30, band: "2 anos" },
  { months: 42, band: "3 anos" },
  { months: 54, band: "4 anos" },
  { months: 66, band: "5 anos" },
  { months: 90, band: "6 a 8 anos" },
  { months: 126, band: "9 a 11 anos" },
  { months: 162, band: "12 a 14 anos" },
  { months: 198, band: "15 a 17 anos" },
  { months: 228, band: "18 a 19 anos" },
];
assert.equal(BANDS.length, 17, "as 17 faixas da Amanda");

const dist = ensureClientBuild(process.cwd(), "authenticated");
const browser = await chromium.launch(auditBrowserLaunchOptions());
let server, context;
try {
  server = await startStaticServer(dist, {
    port: 0,
    apiHandler: createSyntheticClinicalApi({ patients: "empty", userRole: "operator", multiTenant: true }),
  });
  context = await browser.newContext({
    viewport: { width: 1024, height: 768 }, hasTouch: true,
    reducedMotion: "reduce", serviceWorkers: "block",
  });
  await context.addInitScript(storage => {
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  await context.route("**/*", route =>
    new URL(route.request().url()).origin === server.origin ? route.continue() : route.abort());
  const page = await context.newPage();
  const writes = [], errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("dialog", dialog => dialog.accept());
  context.on("request", request => {
    if (/\/api\//.test(new URL(request.url()).pathname) &&
        !["GET", "HEAD", "OPTIONS"].includes(request.method()) &&
        !/\/api\/auth\//.test(new URL(request.url()).pathname)) writes.push(request.url());
  });

  await page.goto(server.origin + "/?next=%2Famanda#/login");
  await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
  await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
  await page.getByTestId("login-form").locator('button[type="submit"]').click();
  await page.waitForURL(url => url.hash === "#/amanda");
  await page.getByRole("heading", { name: "Amanda", exact: true }).waitFor();

  const panel = page.getByTestId("amanda-workspace");
  const current = page.getByTestId("amanda-step");
  const summary = page.getByTestId("amanda-review");
  const age = panel.getByLabel("Idade em meses completos");
  const button = name => panel.getByRole("button", { name, exact: true });

  // Neonatal "later" (28 dias ou mais, ainda sem um mês) cai na mesma faixa de 1–2 meses.
  await age.fill("0");
  await panel.getByLabel("Faixa nos primeiros dias").selectOption("later");
  await panel.getByRole("heading", { name: /^28 dias a 2 meses · até \d+ min$/ }).waitFor();
  await age.fill("");

  for (const { months, neonatal, band } of BANDS) {
    const marker = `MARCADOR_SINTETICO_FAIXA_${months}M`;
    await age.fill(String(months));
    if (neonatal) await panel.getByLabel("Faixa nos primeiros dias").selectOption(neonatal);

    const heading = panel.getByRole("heading", { level: 2 }).filter({ hasText: /· até \d+ min$/ });
    await heading.waitFor();
    const headingText = await heading.innerText();
    assert.ok(headingText.startsWith(`${band} · até `), `${months}m: faixa exibida (${headingText})`);
    const minutes = Number(headingText.match(/até (\d+) min/)[1]);
    assert.ok(minutes > 0 && minutes <= 45, `${months}m: tempo planejado ${minutes} min dentro do teto de 45`);
    if (months >= 72 && months < 216) {
      await panel.getByTestId("amanda-shared-band").getByText(/não é um teste por idade/).waitFor();
    }
    if (months < 24) {
      await panel.getByText("A tela é para a equipe, não para a criança", { exact: false }).waitFor();
    }
    // Troca de figura (prancha) só até o teto do código; acima dele não é oferecida.
    if (months > 71) {
      assert.equal(await panel.getByLabel(/Alternativa para/).filter({ hasText: "Prancha de figuras" }).count(), 0,
        `${months}m: prancha de figuras fora do teto não é oferecida`);
    }

    const sequence = panel.getByRole("list", { name: "Sequência do roteiro" }).getByRole("listitem");
    const titles = (await sequence.allInnerTexts()).map(text => text.split(/ · \d+ min · /)[0].trim());
    assert.ok(titles.length >= 3, `${months}m: roteiro com etapas (${titles.length})`);
    assert.equal(new Set(titles).size, titles.length, `${months}m: sem etapa duplicada na sequência`);

    await button("Iniciar roteiro").tap();
    await current.waitFor();
    let stimulusOpened = false;
    for (let index = 0; index < titles.length; index++) {
      await current.getByText(`Etapa ${index + 1} de ${titles.length}`, { exact: false }).first().waitFor();
      const stepTitle = await current.getByRole("heading", { level: 2 }).innerText();
      assert.equal(stepTitle, titles[index], `${months}m etapa ${index + 1}: título confere com a prévia`);
      assert.ok((await current.innerText()).trim().length > 40, `${months}m etapa ${index + 1}: sem tela vazia`);

      if (months < 24) {
        // Observação mediada: nenhum estímulo/tarefa digital apresentado ao bebê.
        assert.equal(await current.getByRole("button", { name: "Mostrar estímulo à criança" }).count(), 0,
          `${months}m etapa ${index + 1}: sem estímulo digital antes dos 24 meses`);
        assert.equal(await current.getByRole("button", { name: "Abrir tarefa DIRECT-5" }).count(), 0,
          `${months}m etapa ${index + 1}: sem tarefa DIRECT-5 antes dos 24 meses`);
      } else if (!stimulusOpened) {
        const show = current.getByRole("button", { name: "Mostrar estímulo à criança", exact: true });
        if (await show.count()) {
          await show.click();
          const child = page.getByRole("dialog", { name: "Tela da criança" });
          await child.waitFor();
          assert.ok((await child.innerText()).trim().length > 10,
            `${months}m etapa ${index + 1}: tela da criança não vazia`);
          assert.doesNotMatch(await child.innerText(), /prontuário|escore|percentil/i,
            `${months}m: sem registro clínico nem escore na tela da criança`);
          await child.getByRole("button", { name: "Voltar à aplicadora" }).press("Enter");
          await child.waitFor({ state: "hidden" });
          stimulusOpened = true;
        }
      }

      if (index === 0) {
        await current.getByLabel("Resposta observada e apoio").fill(`${marker}: observação sintética da faixa.`);
        // Pausa da equipe preserva etapa e anotação; retomar volta ao mesmo ponto.
        await button("Pausar roteiro").click();
        await current.waitFor({ state: "detached" });
        await button("Retomar roteiro").click();
        await current.waitFor();
        assert.equal(await current.getByRole("heading", { level: 2 }).innerText(), titles[0],
          `${months}m: pausa/retomada volta à mesma etapa`);
        assert.equal(await current.getByLabel("Resposta observada e apoio").inputValue(),
          `${marker}: observação sintética da faixa.`, `${months}m: anotação preservada na pausa`);
      }

      await button(index === titles.length - 1 ? "Revisar roteiro" : "Próxima etapa").click();
    }

    await summary.waitFor();
    assert.equal(await summary.locator(":scope > ul > li").count(), titles.length,
      `${months}m: revisão lista todas as etapas`);
    assert.ok((await summary.innerText()).includes(marker), `${months}m: anotação recuperada na revisão`);
    assert.match(await summary.innerText(), /Resumo temporário, não salvo\./);
    assert.equal(await page.evaluate(markerText =>
      JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]).includes(markerText),
      marker), false, `${months}m: nota temporária fora de localStorage/sessionStorage`);

    await button("Descartar e iniciar outro roteiro").click();
    await age.waitFor();
    assert.equal(await age.inputValue(), "", `${months}m: descarte limpa a idade para o próximo roteiro`);
  }

  // Tela estreita + axe numa faixa escolar (complementa o axe aos 48m de amanda.mjs).
  await page.setViewportSize({ width: 320, height: 640 });
  await age.fill("126");
  await button("Iniciar roteiro").tap();
  await current.waitFor();
  assert.equal(await panel.evaluate(node => node.scrollWidth <= node.clientWidth), true,
    "126m em 320px: sem rolagem horizontal do painel");
  const violations = (await new AxeBuilder({ page }).include('[data-testid="amanda-workspace"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze()).violations;
  assert.deepEqual(violations.map(v => [v.id, v.nodes.map(n => n.target)]), [],
    "126m em 320px: WCAG automatizado do painel");
  await button("Encerrar e revisar").click();
  await button("Descartar e iniciar outro roteiro").click();

  assert.deepEqual(writes, [], "nenhuma gravação clínica nas 17 faixas");
  assert.deepEqual(errors, [], "nenhum erro JS nas 17 faixas");
  console.log("Amanda faixas: 17 faixas (0–239 meses) iniciadas, percorridas etapa a etapa, pausadas/retomadas, revisadas e descartadas; <24m sem estímulo digital, tela da criança não vazia e sem escore/prontuário, nota temporária fora de storage, 320px/axe aos 126m, sem gravação clínica.");
} finally {
  if (context) await context.close();
  if (server) await server.close();
  await browser.close();
}
