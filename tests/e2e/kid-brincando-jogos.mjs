// Brincando e Aprendendo, 404 e Missão Saúde no navegador (auditoria de produção 29/12/2026).
// Fixtures 100% sintéticas, sem rede externa e sem gravação clínica.
//   A · Jogo da memória de verdade nas três faixas (3, 4 e 6 pares), jogado até o fim.
//   B · Caça aos Erros com duas cenas nas três faixas (3, 5 e 7 diferenças), com dica.
//   C · Pergunta com figuras: as figuras aparecem acima e cada resposta mostra só a si mesma.
//   D · Durante as partidas, nenhuma leitura ou gravação em armazenamento e nenhuma chamada de rede.
//   E · Redução de movimento: cartas sem transição, dica sem piscar e balão do Respira, Herói parado.
//   F · 404 → outra página: a aba fica com o título da página nova (CAA → 404 → Marcos).
//   G · Missão Saúde: o cartaz do fim do percurso aparece inteiro.
//   H · Missão Saúde: percorrer as três estações não lê nem grava armazenamento e não chama a rede (auditoria geral 29/12).
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { chromium } from "playwright";
import { ACCEPTED_FIRST_VISIT_STORAGE, auditBrowserLaunchOptions, ensureClientBuild, startStaticServer } from "../../scripts/lib/browser-audit-runtime.mjs";
import { createSyntheticClinicalApi } from "../../scripts/lib/synthetic-clinical-api.mjs";

ensureClientBuild(process.cwd(), "authenticated");
const server = await startStaticServer(resolve(process.cwd(), "dist/public"), { port: 0, apiHandler: createSyntheticClinicalApi({ patients: "empty" }) });
const browser = await chromium.launch(auditBrowserLaunchOptions());
const results = [];

const NOT_FOUND_TITLE = "Página não encontrada · NeuroPed";
const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

async function newPage(viewport) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce", serviceWorkers: "block", hasTouch: viewport.width < 700 });
  await context.addInitScript(storage => {
    if (window.top !== window) return;
    for (const [key, value] of Object.entries(storage)) localStorage.setItem(key, value);
  }, ACCEPTED_FIRST_VISIT_STORAGE);
  // Registra qualquer uso de armazenamento ou rede feito enquanto a partida
  // está em andamento, venha do jogo ou de um módulo que ele chame.
  await context.addInitScript(() => {
    window.__brincWatch = false;
    window.__brincIO = [];
    const log = api => {
      if (window.__brincWatch) window.__brincIO.push(api + " ← " + String(new Error().stack).split("\n").slice(2, 5).map(s => s.trim()).join(" | "));
    };
    for (const method of ["getItem", "setItem", "removeItem", "clear", "key"]) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (...args) { log("Storage." + method); return original.apply(this, args); };
    }
    const originalFetch = window.fetch;
    window.fetch = function (...args) { log("fetch"); return originalFetch.apply(this, args); };
    if (navigator.sendBeacon) {
      const beacon = navigator.sendBeacon.bind(navigator);
      navigator.sendBeacon = (...args) => { log("sendBeacon"); return beacon(...args); };
    }
    const xhrOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (...args) { log("XMLHttpRequest"); return xhrOpen.apply(this, args); };
    if (typeof IDBFactory !== "undefined") {
      const idbOpen = IDBFactory.prototype.open;
      IDBFactory.prototype.open = function (...args) { log("indexedDB.open"); return idbOpen.apply(this, args); };
    }
    const cookie = Object.getOwnPropertyDescriptor(Document.prototype, "cookie");
    if (cookie?.configurable) {
      Object.defineProperty(Document.prototype, "cookie", {
        configurable: true,
        get() { log("document.cookie (leitura)"); return cookie.get.call(this); },
        set(value) { log("document.cookie (gravação)"); cookie.set.call(this, value); },
      });
    }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [], writes = [], duringPlay = [];
  let watching = false;
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(request.method()) && url.pathname !== "/api/auth/login") writes.push(url.pathname);
    if (!watching) return;
    const sameOrigin = url.origin === server.origin;
    const staticGet = sameOrigin && request.method() === "GET" && !url.pathname.startsWith("/api/");
    if (!staticGet) duringPlay.push(`${request.method()} ${url.origin === server.origin ? url.pathname : url.href}`);
  });
  page.on("websocket", ws => { if (watching) duringPlay.push(`websocket ${ws.url()}`); });
  await page.route("**/*", route => (route.request().url().startsWith(server.origin + "/") ? route.continue() : route.abort()));
  const watch = async on => {
    watching = on;
    await page.evaluate(value => { window.__brincWatch = value; if (value) window.__brincIO = []; }, on);
  };
  const assertNothingKept = async label => {
    const io = await page.evaluate(() => window.__brincIO.slice());
    assert.deepEqual(io, [], `${label}: armazenamento ou rede usados durante a partida`);
    assert.deepEqual(duringPlay, [], `${label}: requisição durante a partida`);
  };
  return { context, page, errors, writes, watch, assertNothingKept };
}

async function scenario(name, viewport, body) {
  const started = Date.now();
  const handle = await newPage(viewport);
  try {
    await body(handle);
    assert.deepEqual(handle.errors, [], "sem erro de página");
    assert.deepEqual(handle.writes, [], "nenhuma gravação clínica");
    results.push({ name, ok: true, ms: Date.now() - started });
  } catch (error) {
    results.push({ name, ok: false, message: String(error.message).split("\n").slice(0, 12).join(" "), ms: Date.now() - started });
  } finally {
    await handle.context.close();
  }
}

async function openBrincando(page, faixa) {
  await page.goto(`${server.origin}/#/brincando-e-aprendendo`);
  await page.getByRole("heading", { name: "Escolha sua missão de hoje!" }).waitFor();
  const label = { "3-5": "3 a 5 anos", "6-8": "6 a 8 anos", "9-12": "9 a 12 anos" }[faixa];
  await page.getByRole("button", { name: `Selecionar faixa etária ${label}` }).click();
  await page.getByText(`Fase de herói:`).filter({ hasText: label }).waitFor();
  // O app ainda termina tarefas de abertura (chunks, preferências) logo após
  // carregar. A vigilância da partida só começa com a página em repouso, para
  // medir o jogo e não a inicialização do app.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

async function waitLabel(locator, predicate, what) {
  const deadline = Date.now() + 4000;
  let last = "";
  while (Date.now() < deadline) {
    last = (await locator.getAttribute("aria-label")) ?? "";
    if (predicate(last)) return last;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error(`${what}: rótulo ficou "${last}"`);
}

const FIGURA_DA_CARTA = /^Carta \d+: (.+?)(, par encontrado)?$/u;

async function jogarMemoria(page, faixa, paresEsperados) {
  const jogo = page.getByTestId("brincando-memoria");
  await jogo.waitFor();
  const cartas = jogo.getByRole("button", { name: /^Carta \d+/ });
  const total = await cartas.count();
  assert.equal(total, paresEsperados * 2, `${faixa}: ${paresEsperados} pares na mesa`);
  assert.match(await jogo.innerText(), new RegExp(`Pares encontrados: 0 de ${paresEsperados}`));
  for (let i = 0; i < total; i += 1) assert.match(await cartas.nth(i).getAttribute("aria-label"), /virada para baixo$/, "começa com tudo virado");

  // Redução de movimento: a carta não anima a virada.
  assert.equal(await cartas.first().evaluate(el => getComputedStyle(el).transitionProperty), "none", "carta sem transição com movimento reduzido");

  const vistas = new Map();
  const achadas = new Set();
  let proxima = 0;
  const virar = async i => {
    await cartas.nth(i).click();
    const label = await waitLabel(cartas.nth(i), l => FIGURA_DA_CARTA.test(l), `carta ${i + 1}`);
    const figura = label.match(FIGURA_DA_CARTA)[1];
    vistas.set(figura, [...new Set([...(vistas.get(figura) ?? []), i])]);
    return figura;
  };
  const esperarPar = async (a, b) => {
    for (const i of [a, b]) await waitLabel(cartas.nth(i), l => l.endsWith(", par encontrado"), `par na carta ${i + 1}`);
  };
  const esperarDesvirar = async (a, b) => {
    for (const i of [a, b]) await waitLabel(cartas.nth(i), l => l.endsWith("virada para baixo"), `carta ${i + 1} desvirando`);
  };
  let guard = 0;
  while (achadas.size < paresEsperados) {
    assert.ok(guard++ < total * 2, `${faixa}: partida não termina`);
    const conhecido = [...vistas.entries()].find(([figura, pos]) => pos.length === 2 && !achadas.has(figura));
    if (conhecido) {
      const [a, b] = conhecido[1];
      await virar(a);
      await virar(b);
      await esperarPar(a, b);
      achadas.add(conhecido[0]);
      continue;
    }
    const a = proxima++;
    const figuraA = await virar(a);
    const posA = vistas.get(figuraA);
    const b = posA.length === 2 ? posA.find(i => i !== a) : proxima++;
    const figuraB = await virar(b);
    if (figuraA === figuraB) {
      await esperarPar(a, b);
      achadas.add(figuraA);
    } else {
      await esperarDesvirar(a, b);
    }
  }
  await page.getByRole("heading", { name: "Você encontrou todos os pares!" }).waitFor();
}

async function jogarDiferencas(page, faixa, casasEsperadas, diferencasEsperadas) {
  const jogo = page.getByTestId("brincando-diferencas");
  await jogo.waitFor();
  const ler = async cena => {
    const botoes = jogo.locator(`button[aria-label^="Cena ${cena}, posição "]`);
    const n = await botoes.count();
    const figuras = [];
    for (let i = 0; i < n; i += 1) figuras.push((await botoes.nth(i).getAttribute("aria-label")).replace(/^Cena \d, posição \d+: /, ""));
    return figuras;
  };
  const cena1 = await ler(1);
  const cena2 = await ler(2);
  assert.equal(cena1.length, casasEsperadas, `${faixa}: cena 1 com ${casasEsperadas} figuras`);
  assert.equal(cena2.length, casasEsperadas, `${faixa}: cena 2 com ${casasEsperadas} figuras`);
  const diferentes = cena1.map((f, i) => (f === cena2[i] ? -1 : i)).filter(i => i >= 0);
  assert.equal(diferentes.length, diferencasEsperadas, `${faixa}: ${diferencasEsperadas} diferenças visíveis entre as cenas`);
  const casa = (cena, posicao) => jogo.locator(`button[aria-label^="Cena ${cena}, posição ${posicao + 1}:"]`);

  const igual = cena1.findIndex((f, i) => f === cena2[i]);
  await casa(2, igual).click();
  await jogo.getByText("Essa figura está igual nas duas cenas. Olhe de novo!").waitFor();
  assert.match(await jogo.innerText(), new RegExp(`Diferenças: 0 de ${diferencasEsperadas}`), "figura igual não conta");

  await jogo.getByRole("button", { name: "Uma dica" }).click();
  const dica = casa(2, diferentes[0]);
  await page.waitForFunction(el => getComputedStyle(el).boxShadow !== "none", await dica.elementHandle());
  assert.equal(await dica.evaluate(el => getComputedStyle(el).animationName), "none", "dica sem piscar com movimento reduzido");

  for (const [i, posicao] of diferentes.entries()) {
    await casa(i % 2 === 0 ? 2 : 1, posicao).click();
    await waitLabel(casa(2, posicao), l => l.endsWith(", diferença encontrada"), `diferença na posição ${posicao + 1}`);
  }
  await page.getByRole("heading", { name: "Você achou todas as diferenças!" }).waitFor();
}

const FAIXAS = [
  { faixa: "3-5", pares: 3, casas: 9, diferencas: 3, cena: "O quarto do herói", viewport: PHONE },
  { faixa: "6-8", pares: 4, casas: 12, diferencas: 5, cena: "Diversão no parque", viewport: DESKTOP },
  { faixa: "9-12", pares: 6, casas: 16, diferencas: 7, cena: "O quarto do herói", viewport: PHONE },
];

for (const f of FAIXAS) {
  await scenario(`A · Jogo da memória ${f.faixa}: ${f.pares} pares até o fim, sem guardar nada`, f.viewport, async ({ page, watch, assertNothingKept }) => {
    await openBrincando(page, f.faixa);
    await watch(true);
    await page.getByRole("button", { name: "Jogo da memória" }).click();
    await jogarMemoria(page, f.faixa, f.pares);
    await assertNothingKept(`memória ${f.faixa}`);
    await watch(false);
    assert.doesNotMatch(await page.locator("main").innerText(), /acertou \d+ de/i, "fim do jogo não fala em perguntas");
  });
  await scenario(`B · Caça aos Erros ${f.faixa}: duas cenas e ${f.diferencas} diferenças, sem guardar nada`, f.viewport, async ({ page, watch, assertNothingKept }) => {
    await openBrincando(page, f.faixa);
    assert.equal(await page.getByText("Caça aos 7 Erros").count(), 0, "título não promete 7 erros a quem tem 3 ou 5");
    await watch(true);
    await page.getByRole("button", { name: f.cena }).click();
    await jogarDiferencas(page, f.faixa, f.casas, f.diferencas);
    await assertNothingKept(`diferenças ${f.faixa}`);
    await watch(false);
  });
}

await scenario("C · Pergunta com figuras mostra as figuras acima e respostas limpas", PHONE, async ({ page }) => {
  await openBrincando(page, "3-5");
  await page.getByRole("button", { name: "Encontre o diferente" }).click();
  await page.getByRole("heading", { name: "Qual figura apareceu duas vezes?" }).waitFor();
  const estimulo = page.getByTestId("brincando-estimulo");
  await estimulo.waitFor();
  assert.equal((await estimulo.innerText()).match(/⭐/gu)?.length, 2, "as figuras da pergunta aparecem na tela");
  const opcoes = page.getByRole("button", { name: /^Opção \d: / });
  assert.equal(await opcoes.count(), 3);
  assert.deepEqual(
    (await opcoes.allInnerTexts()).map(t => t.trim()),
    ["⭐", "🌙", "☀️"],
    "cada resposta mostra a própria figura (antes a terceira desenhava estrela e respondia sol)",
  );
});

await scenario("E · Respira, Herói: balão não anima com movimento reduzido e nada é guardado", PHONE, async ({ page, watch, assertNothingKept }) => {
  await openBrincando(page, "6-8");
  await watch(true);
  await page.getByRole("button", { name: "Respirar" }).click();
  const respira = page.getByTestId("brincando-respira");
  await respira.waitFor();
  await respira.getByRole("button", { name: "Começar" }).click();
  await respira.getByText("Cheire a flor").waitFor();
  const balao = page.getByTestId("respira-balao");
  assert.equal(await balao.evaluate(el => getComputedStyle(el).transitionProperty), "none", "balão sem transição com movimento reduzido");
  await page.waitForTimeout(1500);
  await respira.getByRole("button", { name: "Pausar" }).click();
  await assertNothingKept("respira");
  await watch(false);
});

await scenario("F · 404 → Marcos: a aba fica com o título da página nova", DESKTOP, async ({ page }) => {
  await page.goto(`${server.origin}/#/caa`);
  await page.waitForFunction(() => document.title.startsWith("CAA"));
  const tituloCaa = await page.title();
  await page.evaluate(() => { window.location.hash = "#/rota-inexistente-auditoria"; });
  await page.waitForFunction(t => document.title === t, NOT_FOUND_TITLE);
  assert.doesNotMatch(await page.locator("body").innerText(), /tela dedicada/i, "404 sem jargão técnico");
  await page.evaluate(() => { window.location.hash = "#/marcos-desenvolvimento"; });
  await page.waitForFunction(t => document.title !== t, NOT_FOUND_TITLE);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(600);
  const titulo = await page.title();
  assert.notEqual(titulo, tituloCaa, "título da página anterior à 404 voltou por cima da página nova");
  assert.equal(titulo, "Marcos do desenvolvimento · NeuroPed");
});

await scenario("G · Missão Saúde: cartaz do fim do percurso inteiro", PHONE, async ({ page }) => {
  await page.goto(`${server.origin}/#/missao-saude`);
  await page.getByRole("heading", { name: /pequenas explorações/i }).waitFor();
  await page.getByRole("button", { name: /entrar na estação/i }).first().click();
  await page.getByRole("button", { name: /passos curiosos/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.locator("article").filter({ hasText: "Uma conversa por vez" }).getByRole("button").click();
  await page.getByRole("button", { name: /mover .* para baixo/i }).first().click();
  await page.getByRole("button", { name: /marcar minha exploração/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.locator("article").filter({ hasText: "Ritmo que acolhe" }).getByRole("button").click();
  await page.getByRole("button", { name: /guardar esta ideia/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.getByRole("heading", { name: /toda descoberta merece espaço/i }).waitFor();
  const cartaz = page.locator(".missao-finish img");
  await cartaz.scrollIntoViewIfNeeded();
  await page.waitForFunction(el => el.complete && el.naturalWidth > 0, await cartaz.elementHandle());
  const medida = await cartaz.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { fit: getComputedStyle(el).objectFit, caixa: r.width / r.height, natural: el.naturalWidth / el.naturalHeight };
  });
  assert.equal(medida.fit, "contain", "cartaz final sem recorte");
  assert.ok(Math.abs(medida.caixa - medida.natural) < 0.03, `caixa ${medida.caixa.toFixed(3)} × cartaz ${medida.natural.toFixed(3)}: proporção do cartaz preservada`);
  for (const fit of await page.locator(".missao-station-card__visual img").evaluateAll(els => els.map(el => getComputedStyle(el).objectFit))) {
    assert.equal(fit, "contain", "cartaz da estação sem recorte");
  }
});

await scenario("H · Missão Saúde: as três estações sem armazenamento nem rede", PHONE, async ({ page, watch, assertNothingKept }) => {
  await page.goto(`${server.origin}/#/missao-saude`);
  await page.getByRole("heading", { name: /pequenas explorações/i }).waitFor();
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
  await watch(true);
  await page.getByRole("button", { name: "Entrar na estação 1: Corpo em descoberta" }).click();
  await page.getByRole("button", { name: /passos curiosos/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.getByRole("button", { name: /estação 2: Uma conversa por vez/ }).click();
  await page.getByRole("button", { name: /mover .* para baixo/i }).first().click();
  await page.getByRole("button", { name: /marcar minha exploração/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.getByRole("button", { name: /estação 3: Ritmo que acolhe/ }).click();
  await page.getByRole("button", { name: /guardar esta ideia/i }).click();
  await page.getByRole("button", { name: /voltar ao mapa/i }).click();
  await page.getByRole("heading", { name: /toda descoberta merece espaço/i }).waitFor();
  await page.waitForTimeout(300);
  await assertNothingKept("Missão Saúde");
  await watch(false);
});

await browser.close();
await server.close();

for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name} (${r.ms} ms)${r.ok ? "" : ` — ${r.message}`}`);
const failed = results.filter(r => !r.ok);
if (failed.length) {
  console.error(`${failed.length} de ${results.length} cenários falharam`);
  process.exit(1);
}
console.log(`${results.length} cenários aprovados`);
