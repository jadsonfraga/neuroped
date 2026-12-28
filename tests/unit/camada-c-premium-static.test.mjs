// Camada C do Dossiê Visual Premium (2026-12-18) — contrato estático.
// Garante o acabamento "uau" C1–C4 sem tocar em rotas, fluxos ou conteúdo:
// C1 transição de marca capa → app · C2 textura pérola + sombras em 2
// níveis · C3 sistema fotográfico sobre a moldura da Camada A ·
// C4 modo escuro com o mesmo capricho nas áreas públicas/família.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const app = read("client/src/App.tsx");
const coverTsx = read("client/src/components/EntryCover.tsx");
const coverCss = read("client/src/components/EntryCover.css");
const mainTsx = read("client/src/main.tsx");
const sobre = read("client/src/pages/sobre.tsx");
const shellCss = read("client/src/styles/signature-shell.css");

function section(marker) {
  const start = shellCss.indexOf(marker);
  assert.ok(start >= 0, `seção ausente em signature-shell.css: ${marker}`);
  const next = shellCss.indexOf("/* ===== origem:", start + 1);
  return shellCss.slice(start, next === -1 ? undefined : next);
}
const visualCss = section("/* ===== origem: visual-reset.css ===== */");
const shellV12Css = section("/* ===== origem: premium-app-shell-v12.css ===== */");
const brandCss = section("/* ===== origem: brand-signature-v14.css ===== */");
const motionCss = section("/* ===== origem: motion-coherence-v15.css ===== */");

// Sem folha paralela nova: a Camada C vive na camada consolidada.
assert.ok(
  mainTsx.includes("./styles/signature-shell.css") && !mainTsx.includes("camada-c"),
  "C: main.tsx segue só com a camada consolidada, sem folha paralela",
);

// ── C1 · Transição de marca capa → app ────────────────────────────────────
assert.ok(
  coverTsx.includes("entry-cover--leaving"),
  "C1: a capa tem fase de saída cerimonial (entry-cover--leaving)",
);
assert.ok(
  coverTsx.includes("prefers-reduced-motion"),
  "C1: a capa consulta prefers-reduced-motion antes de animar a saída",
);
assert.ok(
  coverTsx.includes("markEntryCoverDismissed"),
  "C1: dispensar a capa continua gravando a sessão",
);
assert.ok(
  coverCss.includes("@keyframes entry-cover-leave"),
  "C1: EntryCover.css define o fade de despedida da capa",
);
assert.ok(
  coverCss.includes("@keyframes entry-cover-brasao-ceremony"),
  "C1: EntryCover.css define o gesto cerimonial do brasão na saída",
);
const coverReduced = coverCss.slice(coverCss.lastIndexOf("prefers-reduced-motion"));
assert.ok(
  coverReduced.includes("entry-cover--leaving"),
  "C1: o bloco reduced-motion da capa desliga a saída cerimonial",
);
assert.ok(
  app.includes("np-cover-entered"),
  "C1: o App marca a entrada (np-cover-entered) ao dispensar a capa",
);
assert.ok(
  motionCss.includes("@keyframes np-cover-content-rise"),
  "C1: a seção de movimento define a subida em fade do conteúdo",
);
assert.ok(
  motionCss.includes("html.np-cover-entered"),
  "C1: a subida do conteúdo é governada pela marca de entrada",
);
const motionReduced = motionCss.slice(motionCss.lastIndexOf("prefers-reduced-motion"));
assert.ok(
  motionReduced.includes("np-cover-entered"),
  "C1: reduced-motion desliga a subida do conteúdo",
);

// ── C2 · Textura pérola e sombras em dois níveis ──────────────────────────
assert.ok(visualCss.includes("--np-shadow-n1"), "C2: nível de sombra n1 nomeado na visual-reset");
assert.ok(visualCss.includes("--np-shadow-n2"), "C2: nível de sombra n2 nomeado na visual-reset");
assert.ok(
  (visualCss.match(/var\(--np-shadow-n[12]\)/g) || []).length >= 3,
  "C2: as superfícies do shell usam os dois níveis canônicos",
);
assert.ok(
  visualCss.includes("--np-shell-dot-alpha"),
  "C2: a textura de pontos tem intensidade nomeada em token",
);
assert.ok(
  shellV12Css.includes("--np-shell-dot-alpha"),
  "C2: a pilha de fundo vigente do shell (v12) inclui a camada de pontos da textura",
);
assert.ok(
  /\.dark\s*\{[^}]*--np-shell-dot-alpha/.test(visualCss),
  "C4: a textura tem intensidade própria no modo escuro",
);

// ── C3 · Sistema fotográfico sobre a moldura da Camada A ──────────────────
for (const cls of [
  ".np-photo-figure",
  ".np-photo-frame--hero",
  ".np-photo-frame--portrait",
  ".np-photo-frame--wide",
  ".np-photo-frame--plain",
  ".np-photo-caption",
  ".np-photo-grid",
]) {
  assert.ok(brandCss.includes(cls), `C3: o sistema fotográfico define ${cls}`);
}
assert.ok(
  sobre.includes("np-photo-frame--hero"),
  "C3: a foto principal da Sobre adota a variante hero do sistema",
);
assert.ok(
  sobre.includes("np-photo-frame--portrait"),
  "C3: o retrato da Sobre adota a variante portrait do sistema",
);

// ── C4 · Modo escuro nas áreas públicas/família ───────────────────────────
assert.ok(
  brandCss.includes(".dark .np-photo-frame"),
  "C4: a moldura fotográfica tem acabamento próprio no modo escuro",
);
assert.ok(
  brandCss.includes(".dark .np-photo-frame--hero"),
  "C4: a variante hero da moldura também tem acabamento escuro",
);

// ── Regressão (CI da PR da Camada C): a auditoria de design conta hex e
// rgb()/rgba() crus em client/src — inclusive dentro de comentários
// ("(#1945)" casava com o padrão hex e estourou a catraca 214). Os blocos
// da Camada C usam só hsl() e tokens; este guarda mantém isso verdade.
const RAW_COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(/;
function bloco(texto, marcador) {
  const i = texto.indexOf(marcador);
  assert.ok(i >= 0, `bloco ausente: ${marcador}`);
  return texto.slice(i);
}
assert.ok(!RAW_COLOR.test(bloco(visualCss, "Camada C2")), "C2: bloco sem cor crua (hex/rgb)");
assert.ok(!RAW_COLOR.test(bloco(brandCss, "Camada C3")), "C3/C4: bloco sem cor crua (hex/rgb)");
assert.ok(!RAW_COLOR.test(bloco(motionCss, "Camada C1")), "C1: bloco de movimento sem cor crua (hex/rgb)");
assert.ok(!RAW_COLOR.test(coverCss), "C1: EntryCover.css sem cor crua (hex/rgb)");

console.log("camada-c-premium-static: OK");
