// Camada A do Dossiê Visual Premium (2026-12-17) — contrato estático.
// Garante os ganhos rápidos A1–A5 sem tocar em rotas, fluxos ou conteúdo:
// A1 fonte própria embarcada · A2 script elástico aposentado ·
// A3 telas dos pais na paleta assinatura · A4 theme-color/splash da capa ·
// A5 tratamento fotográfico único na página Sobre.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const indexHtml = read("client/index.html");
const manifest = JSON.parse(read("client/public/manifest.json"));
const sw = read("client/public/sw.js");
const mainTsx = read("client/src/main.tsx");
const tokens = read("client/src/styles/tokens.css");
const fontsCss = read("client/src/styles/fonts.css");
const familia = read("client/src/pages/familia.tsx");
const portalFamilia = read("client/src/pages/portal-familia.tsx");
// Consolidação B1 (2026-12-17): brand-signature-v14.css virou seção de
// styles/signature-shell.css, sem alteração de conteúdo; o teste lê a seção.
const shellCssAll = read("client/src/styles/signature-shell.css");
const brandStart = shellCssAll.indexOf("/* ===== origem: brand-signature-v14.css ===== */");
assert.ok(brandStart >= 0, "seção brand-signature-v14 ausente em signature-shell.css");
const brandNext = shellCssAll.indexOf("/* ===== origem:", brandStart + 1);
const brandCss = shellCssAll.slice(brandStart, brandNext === -1 ? undefined : brandNext);
const sobre = read("client/src/pages/sobre.tsx");

// ── A1 · Fonte própria embarcada ──────────────────────────────────────────
for (const f of [
  "fonts/inter-latin.woff2",
  "fonts/inter-latin-ext.woff2",
  "fonts/cormorant-garamond-latin.woff2",
  "fonts/cormorant-garamond-latin-ext.woff2",
  "fonts/cormorant-garamond-latin-italic.woff2",
  "fonts/cormorant-garamond-latin-ext-italic.woff2",
]) {
  assert.ok(existsSync(join(root, "client/public", f)), `A1: falta o arquivo de fonte ${f}`);
}
for (const family of ['font-family: "Inter"', 'font-family: "Cormorant Garamond"']) {
  assert.ok(fontsCss.includes(family), `A1: fonts.css precisa declarar ${family}`);
}
assert.ok(
  (fontsCss.match(/font-display: swap/g) || []).length >= 6,
  "A1: todos os @font-face usam font-display: swap",
);
assert.ok(
  fontsCss.includes('"Inter Fallback"') && fontsCss.includes('"Cormorant Garamond Fallback"'),
  "A1: fallbacks com métricas ajustadas declarados",
);
assert.ok(
  mainTsx.indexOf("./styles/fonts.css") > -1 &&
    mainTsx.indexOf("./styles/fonts.css") < mainTsx.indexOf("./index.css"),
  "A1: main.tsx importa fonts.css antes de index.css",
);
assert.ok(
  tokens.includes('Inter, "Inter Fallback"'),
  "A1: --font-sans usa Inter com o fallback métrico",
);
assert.ok(
  indexHtml.includes('rel="preload" href="/fonts/inter-latin.woff2"'),
  "A1: index.html faz preload da Inter latin",
);

// ── A2 · Script elástico aposentado ───────────────────────────────────────
assert.ok(!indexHtml.includes("premium-motion-95"), "A2: index.html não carrega mais o script elástico");
assert.ok(!sw.includes("premium-motion-95"), "A2: sw.js não faz mais precache do script elástico");
assert.ok(
  !existsSync(join(root, "client/public/premium-motion-95.js")),
  "A2: client/public/premium-motion-95.js foi removido",
);
assert.ok(
  !existsSync(join(root, "premium-motion-95.js")),
  "A2: a cópia da raiz premium-motion-95.js foi removida",
);

// ── A3 · Telas dos pais na paleta assinatura ──────────────────────────────
assert.ok(
  !/from-(rose|amber|indigo|violet|cyan|orange|pink|purple|blue|green)-\d/.test(familia),
  "A3: familia.tsx sem gradientes arco-íris nos cartões",
);
// Auditoria 29/12: Brincando, Missão Saúde e contato entraram como cartões
// (8 ao todo); a regra é que todos sigam o tratamento único.
const familyGradients = familia.match(/gradient: "[^"]*"/g) || [];
assert.ok(familyGradients.length >= 5, "A3: a família mantém ao menos os 5 cartões originais");
assert.ok(
  familyGradients.every((g) => g === 'gradient: "from-primary to-chart-2"'),
  "A3: todos os cartões da família usam o tratamento único (primária → vinho)",
);
for (const [token, value] of [
  ["--tour-pink", "#9d174d"],
  ["--tour-violet", "#831843"],
  ["--tour-sky", "#14b8a6"],
  ["--tour-green", "#0f766e"],
  ["--tour-amber", "#a88143"],
  ["--tour-yellow", "#e7d5a9"],
]) {
  assert.ok(
    new RegExp(`${token}:\\s*${value};`).test(tokens),
    `A3: ${token} na paleta assinatura (${value})`,
  );
}
assert.ok(
  !/bg-(purple|blue|amber|green|gray)-\d00 /.test(portalFamilia),
  "A3: portal da família sem selos em cores cruas do Tailwind",
);
assert.ok(
  portalFamilia.includes("bg-chart-2/10") && portalFamilia.includes("bg-primary/10"),
  "A3: selos de documentos usam os tokens da assinatura",
);

// ── A4 · theme-color e splash alinhados à capa ────────────────────────────
// A capa de entrada abre em teal profundo (#0f4c3a, início de --splash-bg).
const themeMeta = indexHtml.match(/name="theme-color" content="([^"]+)"/)?.[1];
assert.equal(themeMeta, "#0f4c3a", "A4: theme-color do index é a cor de abertura da capa");
assert.equal(manifest.theme_color, "#0f4c3a", "A4: theme_color do manifesto alinhado à capa");
assert.equal(manifest.background_color, "#0f4c3a", "A4: background_color (splash) alinhado à capa");

// ── A5 · Tratamento fotográfico único ─────────────────────────────────────
assert.ok(brandCss.includes(".np-photo-frame"), "A5: moldura fotográfica única definida");
assert.ok(
  brandCss.includes(".np-photo-frame .np-photo-caption-bar"),
  "A5: legenda ancorada padrão definida",
);
assert.ok(
  sobre.includes("cover-soft np-photo-frame"),
  "A5: fotos da página Sobre usam a moldura única com enquadramento cover-soft",
);
assert.ok(
  sobre.includes("np-photo-caption-bar"),
  "A5: legenda do carrossel usa a faixa padrão",
);

// ── Camada B (B2/B3/B4) ───────────────────────────────────────────────────
// O teste da Camada B roda a partir daqui, e não de uma linha nova no
// package.json: a linha do script test:hardening-regressions é vizinha à de
// test:quick-wins, que outras frentes editam com frequência — registrar lá
// gerou conflito de merge estrutural no PR #1944. Este encadeamento mantém
// os dois testes no mesmo portão (test:hardening-regressions) sem tocar no
// package.json.
await import("./camada-b-visual-static.test.mjs");

console.log("camada-a-premium-static: OK");
