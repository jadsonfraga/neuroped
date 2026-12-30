// Prévia sintética da Tour dos Pais — prova de funcionamento no build local.
// Não faz parte da suíte de CI: roda manualmente contra dist/public servido.
// Uso: node tests/e2e/parent-tour-preview.mjs [porta]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const PORT = Number(process.argv[2] || 4319);
const DIST = join(process.cwd(), "dist", "public");
const SHOTS = join(process.cwd(), "docs", "familia", "prints-tour-pais");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".json": "application/json", ".mp4": "video/mp4", ".woff2": "font/woff2" };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    let path = normalize(join(DIST, decodeURIComponent(url.pathname)));
    if (!path.startsWith(DIST)) throw new Error("fora da raiz");
    let body;
    try {
      body = await readFile(path);
    } catch {
      path = join(DIST, "index.html");
      body = await readFile(path);
    }
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(500); res.end("erro");
  }
});

await new Promise((r) => server.listen(PORT, r));
const browser = await chromium.launch(auditBrowserLaunchOptions());
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const base = `http://localhost:${PORT}/#/familia`;
const tour = page.locator('[data-testid="parent-tour"]');

try {
  // 1) Primeira visita: o aviso legal do app vem primeiro (fluxo já
  // existente); aceito ele, a tour NÃO abre sozinha (decisão de 30/12/2026):
  // a família abre pelo botão "Ver o tour do app".
  await page.goto(base, { waitUntil: "networkidle" });
  const aviso = page.getByTestId("button-aviso-aceitar");
  if (await aviso.count()) {
    await aviso.click();
    console.log("INFO — aviso legal da primeira visita aceito (fluxo pré-existente do app)");
  }
  const trigger = page.getByTestId("familia-rever-tour");
  await trigger.waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(1200);
  if (await tour.count()) throw new Error("a tour abriu sozinha na primeira visita");
  await trigger.click();
  await tour.waitFor({ state: "visible", timeout: 15000 });
  await page.getByRole("heading", { name: "Bem-vindo ao NeuroPed!" }).waitFor();
  console.log("PASS 1 — primeira visita não abre a tour sozinha; o botão abre no passo 1");
  await page.screenshot({ path: join(SHOTS, "01-passo-boas-vindas.png") });

  // 2) Avançar: passo 2.
  await page.getByRole("button", { name: "Ir para o próximo passo" }).click();
  await page.getByRole("heading", { name: "Cada idade, um olhar" }).waitFor();
  console.log("PASS 2 — Próximo avança para o passo 2");
  await page.screenshot({ path: join(SHOTS, "02-passo-faixas.png") });

  // 3) Até o fim: último passo fecha com "Começar a explorar" e marca como vista.
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Ir para o próximo passo" }).click();
    await page.waitForTimeout(200);
  }
  await page.getByRole("heading", { name: "Falar com a clínica é simples" }).waitFor();
  await page.screenshot({ path: join(SHOTS, "03-passo-recepcao.png") });
  await page.getByRole("button", { name: "Começar a explorar o Espaço das Famílias" }).click();
  await tour.waitFor({ state: "detached", timeout: 5000 });
  const seen = await page.evaluate(() => window.localStorage.getItem("np_tour_pais_v1_done"));
  if (seen !== "1") throw new Error("localStorage de 'já viu' não foi gravado");
  console.log("PASS 3 — concluir fecha a tour e grava 'já viu'");

  // 4) Recarregar: não abre de novo.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(1800);
  if ((await tour.count()) !== 0) throw new Error("a tour reabriu sozinha após já vista");
  console.log("PASS 4 — quem já viu não é incomodado de novo");

  // 5) Rever sob demanda e pular.
  await page.getByTestId("familia-rever-tour").click();
  await tour.waitFor({ state: "visible", timeout: 5000 });
  await page.getByRole("button", { name: "Pular o tour" }).click();
  await tour.waitFor({ state: "detached", timeout: 5000 });
  console.log("PASS 5 — botão 'Rever o tour' reabre e 'Pular' fecha");

  // 6) Escape em abertura pelo teclado devolve o foco ao botão de origem.
  const reopen = page.getByTestId("familia-rever-tour");
  await reopen.press("Enter");
  await tour.waitFor({ state: "visible" });
  await tour.getByRole("button", { name: "Fechar o tour" }).evaluate((button) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("foco inicial não entrou na tour")), 2000);
      const check = () => {
        if (document.activeElement === button) {
          clearTimeout(timer);
          resolve(true);
        } else if (button.isConnected) requestAnimationFrame(check);
      };
      check();
    }),
  );
  await page.keyboard.press("Escape");
  await tour.waitFor({ state: "detached" });
  if (!(await reopen.evaluate((button) => document.activeElement === button))) {
    throw new Error("Escape fechou a tour, mas não devolveu o foco ao botão de origem");
  }
  console.log("PASS 6 — Escape devolve o foco ao botão 'Rever o tour'");

  console.log("parent-tour-preview: TODAS AS PROVAS PASSARAM");
} finally {
  await browser.close();
  server.close();
}
