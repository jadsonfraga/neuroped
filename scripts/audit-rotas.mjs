/**
 * Auditoria de todas as telas (catraca de qualidade).
 *
 * Abre cada rota declarada em App.tsx e em navigation.ts, no celular (390×844)
 * e no computador (1440×900), com API sintética, e compara com a base em
 * scripts/guards/rotas-baseline.json. Nenhuma tela pode piorar; melhorar é livre.
 *
 *   npm run audit:rotas                 mede e compara com a base
 *   npm run audit:rotas -- --update     mede e grava nova base
 *   ROTAS_DIST=... ROTAS_OUT=...        outro pacote compilado / arquivo de saída
 *   ROTAS_ONLY=/eai,/caa                só algumas rotas (não aceita --update)
 *   ROTAS_SHOTS=pasta                   grava um print por tela
 *
 * Requer `VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false npm run build:client`.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE = join(ROOT, "scripts/guards/rotas-baseline.json");
const DIST = resolve(process.env.ROTAS_DIST || join(ROOT, "dist/public"));
const SHARDS = Number(process.env.ROTAS_SHARDS || 4);
const ONLY = (process.env.ROTAS_ONLY || "").split(",").filter(Boolean);
const VIEWPORTS = { celular: { width: 390, height: 844 }, computador: { width: 1440, height: 900 } };

// Defeitos contados: qualquer aumento reprova.
export const COUNT_METRICS = ["erros", "rolagemLateral", "imagensQuebradas", "semH1", "tituloGenerico", "principalAninhado", "encobertos", "axe", "alvosPequenos"];
// Medidas contínuas: variam alguns pontos com texto e fonte, então têm folga.
export const SOFT_METRICS = { altura: (base) => base * 1.15 + 200, primeiroControle: (base) => base + 160, textoMiudo: (base) => base + 3 };

export function compareRoutes(baseline, current) {
  const worse = [];
  for (const [key, now] of Object.entries(current)) {
    const before = baseline[key];
    if (!before) {
      // Tela nova nasce sem os defeitos que não dependem de comparação.
      for (const metric of ["erros", "rolagemLateral", "imagensQuebradas", "semH1", "principalAninhado"]) {
        if (now[metric] > 0) worse.push(`${key}: tela nova com ${metric} = ${now[metric]}`);
      }
      continue;
    }
    for (const metric of COUNT_METRICS) {
      if ((now[metric] ?? 0) > (before[metric] ?? 0)) worse.push(`${key}: ${metric} ${before[metric] ?? 0} → ${now[metric]}`);
    }
    for (const [metric, limit] of Object.entries(SOFT_METRICS)) {
      if (now[metric] > limit(before[metric] ?? 0)) worse.push(`${key}: ${metric} ${before[metric] ?? 0} → ${now[metric]}`);
    }
  }
  return worse;
}

async function listRoutes(patientId) {
  const app = readFileSync(join(ROOT, "client/src/App.tsx"), "utf8");
  const nav = readFileSync(join(ROOT, "client/src/data/navigation.ts"), "utf8");
  const declared = [...app.matchAll(/<Route\s+path="([^"]+)"/g), ...nav.matchAll(/href: "(\/[^"]*)"/g)].map((match) => match[1]);
  const routes = [...new Set(declared)].sort().flatMap((route) => {
    if (route === "/paciente/:id") return [`/paciente/${patientId}`];
    if (route === "/generic-scale/:id") return ["/generic-scale/mchat", "/generic-scale/ados2"];
    if (route === "/classificacao/:id") return ["/classificacao/macs"];
    return route.includes(":") ? [] : [route];
  });
  return ONLY.length ? routes.filter((route) => ONLY.includes(route)) : routes;
}

function measure() {
  const visible = (element) => {
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && Number(style.opacity) > 0;
  };
  const main = document.querySelector("main") || document.body;
  const controls = [...main.querySelectorAll("button,a[href],input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=radio]")].filter(visible);
  // Alvo real: o rótulo clicável conta junto com a caixinha que ele aciona.
  const target = (element) => {
    let box = element.getBoundingClientRect();
    const label = element.closest("label") || (element.id && document.querySelector(`label[for="${CSS.escape(element.id)}"]`));
    if (label) {
      const other = label.getBoundingClientRect();
      box = { width: Math.max(box.width, other.width), height: Math.max(box.height, other.height) };
    }
    return box;
  };
  const small = controls.filter((element) => {
    if (element.tagName === "A" && getComputedStyle(element).display === "inline") return false;
    const box = target(element);
    return box.height < 43.5 || box.width < 24;
  });
  let total = 0;
  let tiny = 0;
  for (const element of [...main.querySelectorAll("*")].slice(0, 6000)) {
    if (![...element.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()) || !visible(element)) continue;
    const length = element.textContent.trim().length;
    total += length;
    if (parseFloat(getComputedStyle(element).fontSize) < 11.95) tiny += length;
  }
  // Decoração fixa sobre um controle, no topo da página e sem rolar.
  const fixed = [...document.querySelectorAll("body *")].filter((element) => {
    if (getComputedStyle(element).position !== "fixed" || !visible(element)) return false;
    if (element.closest("header,aside.np-app-sidebar,[role=dialog]")) return false;
    // Área de avisos vazia é transparente e não encobre nada.
    if (!element.innerText?.trim() && !element.querySelector("img,svg,canvas")) return false;
    const box = element.getBoundingClientRect();
    return box.width < innerWidth * 0.6 && box.height < innerHeight * 0.6;
  });
  const covered = controls.filter((control) => {
    const a = control.getBoundingClientRect();
    if (a.top > innerHeight || a.bottom < 0) return false;
    return fixed.some((element) => {
      if (element.contains(control) || control.contains(element)) return false;
      const b = element.getBoundingClientRect();
      const width = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      return width > 6 && height > 6;
    });
  });
  return {
    rolagemLateral: document.documentElement.scrollWidth > innerWidth ? 1 : 0,
    imagensQuebradas: [...document.images].filter((image) => image.complete && !image.naturalWidth && image.src).length,
    semH1: [...document.querySelectorAll("h1")].some(visible) ? 0 : 1,
    tituloGenerico: document.title === window.__npTituloInicial ? 1 : 0,
    principalAninhado: document.querySelectorAll("main main").length,
    encobertos: covered.length,
    alvosPequenos: small.length,
    altura: document.documentElement.scrollHeight,
    primeiroControle: controls[0] ? Math.max(0, Math.round(controls[0].getBoundingClientRect().top)) : 0,
    textoMiudo: Math.round((100 * tiny) / (total || 1)),
    detalhe: {
      titulo: document.title,
      pequenos: small.slice(0, 5).map((element) => `${(element.getAttribute("aria-label") || element.innerText || element.type || "").trim().slice(0, 30)} ${Math.round(target(element).width)}×${Math.round(target(element).height)}`),
      encobertos: covered.slice(0, 5).map((element) => (element.getAttribute("aria-label") || element.innerText || element.id || element.tagName).trim().slice(0, 40)),
      fixos: covered.length ? [...new Set(fixed.map((element) => element.dataset.testid || String(element.className).slice(0, 40)))] : [],
    },
  };
}

async function worker(shard) {
  const { chromium } = await import("playwright");
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  const { startStaticServer, auditBrowserLaunchOptions, ACCEPTED_FIRST_VISIT_STORAGE } = await import("./lib/browser-audit-runtime.mjs");
  const { createSyntheticClinicalApi, SYNTHETIC_CREDENTIALS, SYNTHETIC_PATIENTS } = await import("./lib/synthetic-clinical-api.mjs");
  const jobs = (await listRoutes(SYNTHETIC_PATIENTS.first.id))
    .flatMap((route) => Object.keys(VIEWPORTS).map((viewport) => [route, viewport]))
    .filter((_, index) => index % SHARDS === shard);
  const server = await startStaticServer(DIST, { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "populated", userRole: "admin", appOwner: true }) });
  const browser = await chromium.launch(auditBrowserLaunchOptions());
  const pages = {};
  let errors = [];
  const login = async (page) => {
    if (!(await page.locator("#login-email").count())) return;
    await page.locator("#login-email").fill(SYNTHETIC_CREDENTIALS.email);
    await page.locator("#login-password").fill(SYNTHETIC_CREDENTIALS.password);
    await page.locator('[data-testid="login-form"] button[type="submit"]').click();
    await page.locator("#login-email").waitFor({ state: "detached", timeout: 15000 }).catch(() => {});
  };
  // Máquina lenta não pode parecer tela pior: mede só depois de título na tela
  // e altura, controles e animações parados por três leituras seguidas.
  const settle = async (page) => {
    let last = "";
    let same = 0;
    for (const start = Date.now(); Date.now() - start < 10000 && same < 3;) {
      await page.waitForTimeout(150);
      const now = await page.evaluate(() => {
        const main = document.querySelector("main") || document.body;
        const moving = document.getAnimations().filter((animation) => animation.playState === "running" && Number.isFinite(animation.effect?.getComputedTiming().endTime)).length;
        const faded = [...main.querySelectorAll("[style*=opacity]")].filter((element) => Number(getComputedStyle(element).opacity) < 0.99).length;
        return [Boolean(document.querySelector("h1")), document.documentElement.scrollHeight, main.querySelectorAll("button,a[href],input").length, moving, faded].join("|");
      }).catch(() => "");
      same = now && now === last && (now.startsWith("true") || Date.now() - start > 4000) ? same + 1 : 0;
      last = now;
    }
  };
  const out = {};
  try {
    for (const [name, viewport] of Object.entries(VIEWPORTS)) {
      const context = await browser.newContext({ viewport, reducedMotion: "reduce", locale: "pt-BR", timezoneId: "America/Recife", ...(name === "celular" ? { hasTouch: true, isMobile: true } : {}) });
      await context.addInitScript((storage) => {
        try { for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value); } catch { /* about:blank */ }
        document.addEventListener("DOMContentLoaded", () => { window.__npTituloInicial = document.title; });
      }, ACCEPTED_FIRST_VISIT_STORAGE);
      const page = await context.newPage();
      page.on("pageerror", (error) => errors.push(error.message.slice(0, 160)));
      page.on("dialog", (dialog) => dialog.accept().catch(() => {}));
      await page.goto(`${server.origin}/#/pacientes`);
      // Sem esperar o formulário, uma máquina lenta seguia sem login e a página
      // inicial era medida na versão pública.
      await page.locator("#login-email").waitFor({ timeout: 30000 });
      await login(page);
      await page.locator("#login-email").waitFor({ state: "detached", timeout: 30000 });
      pages[name] = page;
    }
    for (const [route, name] of jobs) {
      const page = pages[name];
      await page.goto("about:blank");
      errors = [];
      await page.goto(`${server.origin}/#${route}`, { waitUntil: "domcontentloaded" });
      await page.waitForLoadState("networkidle", { timeout: 2500 }).catch(() => {});
      await login(page);
      await settle(page);
      const row = await page.evaluate(measure);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      row.axe = axe.violations.reduce((sum, violation) => sum + violation.nodes.length, 0);
      row.erros = errors.length;
      row.detalhe.axe = axe.violations.map((violation) => `${violation.id}(${violation.nodes.length}) ${violation.nodes.slice(0, 2).map((node) => node.target.join(" ")).join(" | ")}`);
      row.detalhe.erros = [...errors];
      const key = `${route.replace(SYNTHETIC_PATIENTS.first.id, "sintetico")} · ${name}`;
      if (process.env.ROTAS_SHOTS) {
        mkdirSync(process.env.ROTAS_SHOTS, { recursive: true });
        await page.screenshot({ path: join(process.env.ROTAS_SHOTS, `${name}${key.split(" ")[0].replaceAll("/", "_")}.jpg`), type: "jpeg", quality: 60 });
      }
      out[key] = row;
    }
  } finally {
    await browser.close();
    await server.close();
  }
  process.stdout.write(`\n@@ROTAS@@${JSON.stringify(out)}\n`);
}

async function main() {
  if (!existsSync(join(DIST, "index.html"))) {
    console.error("Compile antes: VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false npm run build:client");
    process.exit(2);
  }
  const parts = await Promise.all(Array.from({ length: SHARDS }, (_, shard) => new Promise((done, fail) => {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "--shard", String(shard)], { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    child.stdout.on("data", (chunk) => { text += chunk; });
    child.on("close", (code) => {
      const line = text.split("@@ROTAS@@")[1];
      if (code !== 0 || !line) fail(new Error(`parte ${shard} terminou com código ${code}`));
      else done(JSON.parse(line));
    });
  })));
  const merged = Object.assign({}, ...parts);
  const current = Object.fromEntries(Object.keys(merged).sort().map((key) => [key, merged[key]]));
  if (process.env.ROTAS_OUT) writeFileSync(process.env.ROTAS_OUT, JSON.stringify(current, null, 1));
  const lean = Object.fromEntries(Object.entries(current).map(([key, { detalhe: _detalhe, ...row }]) => [key, row]));
  if (process.argv.includes("--update")) {
    if (ONLY.length) throw new Error("A base só é gravada com todas as rotas.");
    writeFileSync(BASELINE, `{\n${Object.entries(lean).map(([key, row]) => ` ${JSON.stringify(key)}: ${JSON.stringify(row)}`).join(",\n")}\n}\n`);
    console.log(`Base gravada: ${Object.keys(lean).length} telas.`);
    return;
  }
  const totals = Object.fromEntries(COUNT_METRICS.map((metric) => [metric, Object.values(lean).reduce((sum, row) => sum + row[metric], 0)]));
  console.log(`${Object.keys(lean).length} telas medidas.`, totals);
  if (process.argv.includes("--no-compare")) return;
  const worse = compareRoutes(JSON.parse(readFileSync(BASELINE, "utf8")), lean);
  if (worse.length) {
    console.error(`Telas que pioraram (${worse.length}):\n- ${worse.join("\n- ")}`);
    process.exit(1);
  }
  console.log("Nenhuma tela piorou.");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const shardIndex = process.argv.indexOf("--shard");
  if (shardIndex > 0) await worker(Number(process.argv[shardIndex + 1]));
  else await main();
}
