// @ts-check
/**
 * Missão Visual V2 — capturas determinísticas (base e âncoras).
 * Uso: node scripts/visual-v2-capture.mjs <rotulo> [buildDir]
 * Grava PNGs (viewport) + metricas.json em artifacts/visual-v2/<rotulo>/.
 * Fixtures 100% sintéticas: mesmo storage aceito das auditorias do repo.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "./lib/browser-audit-runtime.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, "..");
const label = process.argv[2] || "base";
const outDir = resolve(repoRoot, "artifacts/visual-v2", label);
mkdirSync(outDir, { recursive: true });

const CASES = [
  // Âncoras (matriz crítica: 320/360/768/1440/1920 onde marcado)
  { id: "anc-familia-320", route: "/#/portal-familia", width: 320, height: 800, theme: "light", anchor: "familia" },
  { id: "anc-familia-360", route: "/#/portal-familia", width: 360, height: 800, theme: "light", anchor: "familia" },
  { id: "anc-familia-1440", route: "/#/portal-familia", width: 1440, height: 1000, theme: "light", anchor: "familia" },
  { id: "anc-familia-1440-dark", route: "/#/portal-familia", width: 1440, height: 1000, theme: "dark", anchor: "familia" },
  { id: "anc-filtro-320", route: "/#/filtro", width: 320, height: 800, theme: "light", anchor: "profissional" },
  { id: "anc-filtro-360", route: "/#/filtro", width: 360, height: 800, theme: "light", anchor: "profissional" },
  { id: "anc-filtro-1440", route: "/#/filtro", width: 1440, height: 1000, theme: "light", anchor: "profissional" },
  { id: "anc-filtro-1920", route: "/#/filtro", width: 1920, height: 1080, theme: "light", anchor: "profissional" },
  // Representativas da medição-base (360 + 1440, light)
  { id: "home-360", route: "/", width: 360, height: 800, theme: "light" },
  { id: "home-1440", route: "/", width: 1440, height: 1000, theme: "light" },
  { id: "sobre-360", route: "/#/sobre", width: 360, height: 800, theme: "light", verifyOnly: "selo-sobre" },
  { id: "sobre-1440-dark", route: "/#/sobre", width: 1440, height: 1000, theme: "dark" },
  { id: "planos-360", route: "/#/planos", width: 360, height: 800, theme: "light", verifyOnly: "palavra-planos" },
  { id: "novidades-360", route: "/#/novidades-neuropediatria", width: 360, height: 800, theme: "light", verifyOnly: "botao-ajuda-novidades" },
  { id: "novidades-1440", route: "/#/novidades-neuropediatria", width: 1440, height: 1000, theme: "light" },
  { id: "qualidade-360", route: "/#/qualidade", width: 360, height: 800, theme: "light" },
  { id: "login-360", route: "/#/login", width: 360, height: 800, theme: "light" },
  { id: "login-1440", route: "/#/login", width: 1440, height: 1000, theme: "light" },
  { id: "area-familia-360", route: "/#/area-familia", width: 360, height: 800, theme: "light" },
  { id: "familia-360", route: "/#/familia", width: 360, height: 800, theme: "light" },
  { id: "familia-1440", route: "/#/familia", width: 1440, height: 1000, theme: "light" },
  { id: "brincamente-sem-sessao-360", route: "/#/portal-familia/brincamente", width: 360, height: 800, theme: "light" },
  { id: "brincando-360", route: "/#/brincando-e-aprendendo", width: 360, height: 800, theme: "light" },
  { id: "missao-saude-360", route: "/#/missao-saude", width: 360, height: 800, theme: "light" },
  { id: "sessao-expirada-360", route: "/#/sessao-expirada", width: 360, height: 800, theme: "light" },
  { id: "nao-encontrada-360", route: "/#/rota-inexistente-v2", width: 360, height: 800, theme: "light" },
  { id: "prontuario-360", route: "/#/prontuario", width: 360, height: 800, theme: "light" },
  { id: "snap-360", route: "/#/snap", width: 360, height: 800, theme: "light" },
];

const server = await startStaticServer(ensureClientBuild(repoRoot));
const browser = await chromium.launch(auditBrowserLaunchOptions());
const metrics = [];

try {
  for (const c of CASES) {
    const context = await browser.newContext({
      viewport: { width: c.width, height: c.height },
      colorScheme: c.theme,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
      isMobile: c.width < 768,
      hasTouch: c.width < 1024,
    });
    await context.addInitScript(({ storage, theme }) => {
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      localStorage.setItem("neuroped:theme", theme);
    }, { storage: ACCEPTED_FIRST_VISIT_STORAGE, theme: c.theme });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${server.origin}${c.route}`, { waitUntil: "networkidle" }).catch(() => {});
    await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => {
      const vw = window.innerWidth;
      const docW = document.documentElement.scrollWidth;
      const h1 = document.querySelector("h1");
      const visible = (el) => {
        const s = getComputedStyle(el); const b = el.getBoundingClientRect();
        return s.display !== "none" && s.visibility !== "hidden" && b.width > 0 && b.height > 0;
      };
      const smallTargets = [];
      document.querySelectorAll("button, a[href], [role='button']").forEach((el) => {
        if (!visible(el)) return;
        const b = el.getBoundingClientRect();
        if (b.bottom < 0 || b.top > window.innerHeight) return;
        if (b.width < 44 || b.height < 44) {
          const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40);
          smallTargets.push({ label, w: Math.round(b.width), h: Math.round(b.height) });
        }
      });
      return {
        h1: h1 ? h1.textContent.trim().slice(0, 80) : null,
        overflowX: docW - vw,
        scrollWidth: docW, innerWidth: vw,
        smallTargets: smallTargets.slice(0, 12),
        title: document.title,
      };
    });
    await page.screenshot({ path: resolve(outDir, `${c.id}.png`) });
    metrics.push({ ...c, ...m, runtimeErrors: errors });
    console.log(`${c.id}: h1=${JSON.stringify(m.h1)} overflowX=${m.overflowX} small=${m.smallTargets.length} errors=${errors.length}`);
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
writeFileSync(resolve(outDir, "metricas.json"), JSON.stringify(metrics, null, 2));
console.log(`OK -> ${outDir}`);
