// @ts-check
/** Missão Visual V2 — sondas A2 (foco visível + h1 único) e A4 (zoom 200% proxy). */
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
const ROUTES = [
  { id: "portal-familia", route: "/#/portal-familia" },
  { id: "filtro", route: "/#/filtro" },
  { id: "area-familia", route: "/#/area-familia" },
  { id: "login", route: "/#/login" },
  { id: "home", route: "/" },
];
const server = await startStaticServer(ensureClientBuild(repoRoot));
const browser = await chromium.launch(auditBrowserLaunchOptions());
try {
  for (const r of ROUTES) {
    const context = await browser.newContext({ viewport: { width: 360, height: 800 }, colorScheme: "light", reducedMotion: "reduce", isMobile: true, hasTouch: true });
    await context.addInitScript((storage) => {
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      localStorage.setItem("neuroped:theme", "light");
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    await page.goto(`${server.origin}${r.route}`, { waitUntil: "networkidle" }).catch(() => {});
    await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready).catch(() => {});
    const h1Count = await page.evaluate(() => document.querySelectorAll("h1").length);
    const focusTrail = [];
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        const ring = s.outlineStyle !== "none" && s.outlineWidth !== "0px" ? `outline ${s.outlineWidth} ${s.outlineStyle}` : (s.boxShadow !== "none" ? "box-shadow" : "NONE");
        return { tag: el.tagName, label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), ring };
      });
      if (info) focusTrail.push(info);
    }
    // Zoom 200% proxy: viewport CSS de 180px de largura a 360 físicos é extremo;
    // usa-se 720px físicos com dsf=2 => 360 CSS * 2 = zoom 200% sobre 360.
    const zc = await browser.newContext({ viewport: { width: 360, height: 800 }, deviceScaleFactor: 2, colorScheme: "light", reducedMotion: "reduce", isMobile: true, hasTouch: true });
    await zc.addInitScript((storage) => { for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v); localStorage.setItem("neuroped:theme", "light"); }, ACCEPTED_FIRST_VISIT_STORAGE);
    const zp = await zc.newPage();
    await zp.goto(`${server.origin}${r.route}`, { waitUntil: "networkidle" }).catch(() => {});
    await zp.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
    const zoom = await zp.evaluate(() => ({ overflowX: document.documentElement.scrollWidth - window.innerWidth, h1: document.querySelector("h1")?.textContent?.trim().slice(0, 40) ?? null }));
    console.log(`\n== ${r.id}: h1=${h1Count} zoom200 overflowX=${zoom.overflowX}`);
    for (const f of focusTrail) console.log(`   foco: ${f.tag} "${f.label}" -> ${f.ring}`);
    await zc.close();
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
