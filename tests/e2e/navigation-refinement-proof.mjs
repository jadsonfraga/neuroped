// @ts-check
/**
 * Prova antes/depois do refinamento de abas e menus (sem mudar a navegação).
 *
 * Mesmo roteiro para qualquer SHA: o workflow roda este script no SHA-base e
 * no SHA da branch e publica as duas pastas lado a lado. Só dados sintéticos:
 * build "open", sem backend, sem paciente real.
 *
 * Mede, por viewport:
 * - cliques reais de Início até Agenda, Pré-consulta, Prontuário, Avaliações
 *   e Documentos (dock, link visível, menu, seção recolhida), conferindo o hash;
 * - rótulos cortados no menu lateral, nos atalhos e na barra inferior;
 * - contraste do texto do menu contra o fundo efetivo;
 * - foco visível ao navegar por teclado no menu;
 * - barra inferior cobrindo o último controle da página;
 * - barra inferior sobre controles de telas de aplicação (Sonda Dez, Amanda, Super NeuroPad).
 *
 * Uso: node tests/e2e/navigation-refinement-proof.mjs <rótulo> [saída]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
import {
  ACCEPTED_FIRST_VISIT_STORAGE,
  auditBrowserLaunchOptions,
  ensureClientBuild,
  startStaticServer,
} from "../../scripts/lib/browser-audit-runtime.mjs";

const label = process.argv[2] || "atual";
const outDir = resolve(process.argv[3] || `artifacts/nav-refinement/${label}`);
mkdirSync(outDir, { recursive: true });

const VIEWPORTS = [
  { id: "desktop-1440x900", width: 1440, height: 900 },
  { id: "zoom200-720x450", width: 720, height: 450 }, // 1440×900 a 200%
  { id: "janela-974x521", width: 974, height: 521 },
  { id: "tablet-820x1180", width: 820, height: 1180 },
  { id: "celular-390x844", width: 390, height: 844 },
  { id: "celular-320x640", width: 320, height: 640 },
];

const TASKS = [
  { id: "agenda", href: "/agenda" },
  { id: "pre-consulta", href: "/avaliacao-pre-consulta-faixa-etaria" },
  { id: "prontuario", href: "/pacientes" },
  { id: "avaliacoes", href: "/filtro" },
  { id: "documentos", href: "/laudo-neuroped" },
];

function hashPath(url) {
  const raw = new URL(url).hash.replace(/^#/, "") || "/";
  return raw.split("?")[0] || "/";
}

async function settle(page) {
  await page.getByTestId("splash-screen").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  await page.locator("#main-content").waitFor({ state: "visible", timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
}

/** Primeiro link visível do menu/atalhos que leva a `href`. */
async function visibleLinkTo(page, href) {
  const candidates = page.locator(`aside a[href$="#${href}"], aside a[href="${href}"], aside [data-nav-href="${href}"]`);
  const count = await candidates.count();
  for (let i = 0; i < count; i += 1) {
    const el = candidates.nth(i);
    if (await el.isVisible().catch(() => false)) return el;
  }
  return null;
}

async function clicksTo(page, origin, href) {
  await page.goto(`${origin}/#/`, { waitUntil: "domcontentloaded" });
  await settle(page);
  let clicks = 0;
  const path = [];
  const done = async () => {
    await page.waitForTimeout(250);
    return hashPath(page.url()) === href;
  };

  // 1) Barra inferior.
  const dock = page.getByTestId("mobile-primary-dock");
  if (await dock.isVisible().catch(() => false)) {
    const buttons = dock.locator("button");
    const n = await buttons.count();
    for (let i = 0; i < n; i += 1) {
      const text = (await buttons.nth(i).innerText()).trim();
      await buttons.nth(i).click();
      if (await done()) return { clicks: 1, path: [`barra inferior: ${text}`] };
      await page.goto(`${origin}/#/`, { waitUntil: "domcontentloaded" });
      await settle(page);
    }
  }

  // 2) Abrir o menu no celular/tablet.
  const menuButton = page.getByTestId("button-mobile-menu");
  if (await menuButton.isVisible().catch(() => false)) {
    await menuButton.click();
    clicks += 1;
    path.push("abrir menu");
    await page.waitForTimeout(400);
  }

  let link = await visibleLinkTo(page, href);
  if (!link) {
    // 3) Seção recolhida que contém o destino.
    const sectionButtons = page.locator('#sidebar-nav > div > button[aria-expanded="false"]');
    const n = await sectionButtons.count();
    for (let i = 0; i < n && !link; i += 1) {
      const btn = sectionButtons.nth(i);
      const controls = await btn.getAttribute("aria-controls");
      const text = (await btn.innerText()).trim();
      await btn.click();
      await page.waitForTimeout(450);
      link = await visibleLinkTo(page, href);
      if (link) {
        clicks += 1;
        path.push(`expandir ${text}`);
      } else {
        await btn.click();
        await page.waitForTimeout(350);
      }
      void controls;
    }
  }
  if (!link) return { clicks: null, path: [...path, "destino não encontrado no menu"] };
  const text = ((await link.innerText().catch(() => "")) || "").trim().split("\n")[0];
  await link.scrollIntoViewIfNeeded().catch(() => {});
  await link.click();
  clicks += 1;
  path.push(`menu: ${text}`);
  return { clicks: (await done()) ? clicks : null, path };
}

const MEASURE = () => {
  const parseRgb = (value) => {
    const m = value.match(/rgba?\(([^)]+)\)/);
    if (!m) return null;
    const [r, g, b, a = "1"] = m[1].split(/[ ,/]+/).filter(Boolean);
    return [Number(r), Number(g), Number(b), Number(a)];
  };
  const lum = ([r, g, b]) => {
    const c = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const effectiveBg = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const bg = parseRgb(cs.backgroundColor);
      if (bg && bg[3] > 0.5) return bg;
      if (cs.backgroundImage && cs.backgroundImage !== "none") return null; // gradiente: não medir
      node = node.parentElement;
    }
    return parseRgb(getComputedStyle(document.body).backgroundColor);
  };
  const ratio = (el) => {
    const fg = parseRgb(getComputedStyle(el).color);
    const bg = effectiveBg(el);
    if (!fg || !bg) return null;
    const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    return Math.round(((l1 + 0.05) / (l2 + 0.05)) * 100) / 100;
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  const selectors = {
    menu: "#sidebar-nav .np-nav-item__label",
    secoes: "#sidebar-nav > div > button",
    atalhos: ".np-side-hero__label, .np-side-tile__label, .np-side-connection__label",
    barraInferior: '[data-testid="mobile-primary-dock"] button span',
  };
  const out = {};
  for (const [key, sel] of Object.entries(selectors)) {
    const els = [...document.querySelectorAll(sel)].filter(visible);
    const truncated = els
      .filter((el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2)
      .map((el) => el.textContent.trim());
    const ratios = els.map((el) => ({ t: el.textContent.trim().slice(0, 40), r: ratio(el), px: parseFloat(getComputedStyle(el).fontSize) }));
    const measured = ratios.filter((x) => x.r !== null);
    out[key] = {
      total: els.length,
      cortados: truncated,
      contrasteMin: measured.length ? Math.min(...measured.map((x) => x.r)) : null,
      abaixoDe45: measured.filter((x) => x.r < 4.5).map((x) => `${x.t} (${x.r}:1, ${x.px}px)`),
      fonteMinPx: els.length ? Math.min(...ratios.map((x) => x.px)) : null,
    };
  }
  const dock = document.querySelector('[data-testid="mobile-primary-dock"] nav');
  if (dock) {
    const active = dock.querySelector('[aria-current="page"]');
    out.barraInferiorAtiva = active ? { texto: active.textContent.trim(), contraste: ratio(active) } : null;
  }
  return out;
};

async function focusAudit(page) {
  // Tab a partir do topo até cair em 6 itens do menu; registra se o foco é visível.
  await page.keyboard.press("Tab");
  const seen = [];
  for (let i = 0; i < 60 && seen.length < 6; i += 1) {
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || !el.closest("aside")) return null;
      const target = el.querySelector?.(".np-nav-item, .np-side-hero, .np-side-tile, .np-side-connection") || el;
      const cs = getComputedStyle(el);
      const ts = getComputedStyle(target);
      const ring = (s) => (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || /0px 0px 0px [2-9]/.test(s.boxShadow);
      const r = el.getBoundingClientRect();
      return {
        texto: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
        visivel: ring(cs) || ring(ts),
        caixa: `${Math.round(r.width)}×${Math.round(r.height)}`,
      };
    });
    if (info) seen.push(info);
    await page.keyboard.press("Tab");
  }
  return seen;
}

async function dockOverlap(page) {
  return page.evaluate(() => {
    const dock = document.querySelector('[data-testid="mobile-primary-dock"]');
    if (!dock) return null;
    for (const s of [document.scrollingElement, document.querySelector("#main-content")]) if (s) s.scrollTop = s.scrollHeight;
    window.scrollTo(0, document.documentElement.scrollHeight);
    const top = dock.getBoundingClientRect().top;
    let worst = 0;
    let who = "";
    for (const el of document.querySelectorAll("#main-content a[href], #main-content button, #main-content input, #main-content select")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const overlap = Math.min(r.bottom, window.innerHeight) - top;
      if (r.bottom > top && r.top < window.innerHeight && overlap > worst) {
        worst = overlap;
        who = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 50);
      }
    }
    return { sobreposicaoPx: Math.round(worst), controle: who };
  });
}

const server = await startStaticServer(ensureClientBuild(process.cwd()), 0);
const browser = await chromium.launch(auditBrowserLaunchOptions());
const report = { label, viewports: {} };
try {
  for (const vp of VIEWPORTS) {
    const compact = vp.width < 1024;
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      reducedMotion: "reduce",
      colorScheme: "light",
      isMobile: vp.width < 768,
      hasTouch: compact,
    });
    await context.addInitScript((storage) => {
      for (const [k, v] of Object.entries(storage)) localStorage.setItem(k, v);
      localStorage.setItem("neuroped:theme", "light");
    }, ACCEPTED_FIRST_VISIT_STORAGE);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const entry = { tarefas: {} };

    for (const route of ["/", "/agenda", "/filtro"]) {
      await page.goto(`${server.origin}/#${route}`, { waitUntil: "domcontentloaded" });
      await settle(page);
      const name = route === "/" ? "inicio" : route.slice(1);
      await page.screenshot({ path: `${outDir}/${vp.id}__${name}.png` });
      if (route === "/") {
        entry.medidasInicio = await page.evaluate(MEASURE);
        entry.barraCobre = await dockOverlap(page);
      }
    }

    // Menu aberto (celular/tablet) ou menu lateral rolado (desktop), na Agenda.
    await page.goto(`${server.origin}/#/agenda`, { waitUntil: "domcontentloaded" });
    await settle(page);
    const menuButton = page.getByTestId("button-mobile-menu");
    if (await menuButton.isVisible().catch(() => false)) {
      await menuButton.click();
      await page.waitForTimeout(450);
    }
    entry.medidasMenu = await page.evaluate(MEASURE);
    await page.screenshot({ path: `${outDir}/${vp.id}__menu.png` });
    await page.locator(".np-sidebar-scroll").evaluate((el) => { el.scrollTop = el.scrollHeight * 0.45; }).catch(() => {});
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${outDir}/${vp.id}__menu-meio.png` });

    if (!compact) {
      await page.goto(`${server.origin}/#/`, { waitUntil: "domcontentloaded" });
      await settle(page);
      entry.focoTeclado = await focusAudit(page);
      await page.screenshot({ path: `${outDir}/${vp.id}__foco.png` });
    }

    // Telas de aplicação: a barra não pode cobrir controles de resposta.
    entry.telasDeAplicacao = {};
    for (const route of ["/testes-diretos", "/amanda", "/super-neuropad-game"]) {
      await page.goto(`${server.origin}/#${route}`, { waitUntil: "domcontentloaded" });
      await settle(page);
      entry.telasDeAplicacao[route] = {
        barraVisivel: await page.getByTestId("mobile-primary-dock").isVisible().catch(() => false),
        cobre: await dockOverlap(page),
      };
    }

    for (const task of TASKS) entry.tarefas[task.id] = await clicksTo(page, server.origin, task.href);
    entry.errosDeExecucao = errors.slice(0, 5);
    report.viewports[vp.id] = entry;
    await context.close();
    console.log(`[nav-proof:${label}] ${vp.id} ok`);
  }
} finally {
  await browser.close();
  await server.close?.();
}

writeFileSync(`${outDir}/relatorio.json`, `${JSON.stringify(report, null, 2)}\n`);
console.log(`[nav-proof:${label}] relatório em ${outDir}/relatorio.json`);
