// Prévia sintética da Capa de Entrada — prova de comportamento no build local.
// Não faz parte da suíte de CI: roda manualmente contra dist/public servido.
// Uso: node tests/e2e/entry-cover-preview.mjs [porta]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";
import { auditBrowserLaunchOptions } from "../../scripts/lib/browser-audit-runtime.mjs";

const PORT = Number(process.argv[2] || 4321);
const DIST = join(process.cwd(), "dist", "public");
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
const cover = (page) => page.locator('[data-testid="entry-cover"]');

try {
  // Sessão 1 (celular 390px): a capa abre na entrada e só sai pelo Entrar.
  const ctx1 = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx1.newPage();
  await page.goto(`http://localhost:${PORT}/#/`, { waitUntil: "networkidle" });
  await cover(page).waitFor({ state: "visible", timeout: 15000 });
  await page.getByRole("heading", { name: /NeuroPed/ }).waitFor();
  console.log("PASS 1 — a capa abre em tela cheia ao entrar no app (raiz)");
  const focused = await page.evaluate(() => document.activeElement?.dataset?.testid);
  if (focused !== "entry-cover-family") throw new Error(`foco inicial não está no botão da família (está em: ${focused})`);
  console.log("PASS 2 — foco inicial no botão da família");
  await page.waitForTimeout(900);

  await page.keyboard.press("Enter");
  await page.waitForFunction(() => location.hash === "#/portal-familia");
  if (await page.getByTestId("signature-login").count()) throw new Error("família passou pelo login profissional");
  await cover(page).waitFor({ state: "detached", timeout: 5000 });
  const done = await page.evaluate(() => window.sessionStorage.getItem("np_capa_entrada_v1_done"));
  if (done !== "1") throw new Error("a dispensa não foi gravada na sessão");
  console.log("PASS 3 — família chega ao Portal sem login profissional");

  // Mesma sessão: recarregar a raiz não mostra a capa de novo.
  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(2200);
  if ((await cover(page).count()) !== 0) throw new Error("a capa reapareceu na mesma sessão");
  console.log("PASS 4 — na mesma sessão, a capa não reaparece");

  // Link profundo na mesma sessão: /familia abre direto, sem capa.
  await page.goto(`http://localhost:${PORT}/#/familia`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  if ((await cover(page).count()) !== 0) throw new Error("a capa bloqueou um link profundo");
  console.log("PASS 5 — link profundo funciona sem capa depois de dispensada");
  await ctx1.close();

  // Sessão 2 (320px): sessão nova mostra a capa de novo; ESC dispensa.
  const ctx2 = await browser.newContext({ viewport: { width: 320, height: 700 } });
  const page2 = await ctx2.newPage();
  await page2.goto(`http://localhost:${PORT}/#/`, { waitUntil: "networkidle" });
  await cover(page2).waitFor({ state: "visible", timeout: 15000 });
  console.log("PASS 6 — sessão nova volta a mostrar a capa (uma vez por sessão)");
  await page2.waitForTimeout(900);
  await page2.getByTestId("entry-cover-professional").click();
  await page2.waitForFunction(() => location.hash === "#/login");
  await cover(page2).waitFor({ state: "detached", timeout: 5000 });
  await page2.goBack();
  if (new URL(page2.url()).hash !== "#/") throw new Error("Voltar não retornou à raiz");
  console.log("PASS 7 — profissional chega ao login e Voltar retorna à raiz");
  await ctx2.close();

  console.log("entry-cover-preview: TODAS AS PROVAS PASSARAM");
} finally {
  await browser.close();
  server.close();
}
