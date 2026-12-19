import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Regressão (Missão 9,0 — frente performance/desktop): a superfície de login
// nascia COM o chrome do shell (sidebar visível, <main> com margem de
// 256px) e a regra `body:has([data-testid='signature-login'])` de
// app-store-finish.css removia o chrome no frame seguinte — a margem
// animada por `transition-all` arrastava o conteúdo inteiro por 256px,
// gerando CLS 0,19 no desktop (reproduzido localmente na build 367b0531:
// shift único de 0,1896 em .np-app-content, x=184→0). A correção faz o
// Layout nascer, só na rota /login, já no estado final que a regra CSS
// define; a regra CSS permanece como rede de segurança.
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const stripComments = (source) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

const layout = stripComments(read("client/src/components/Layout.tsx"));

assert.match(
  layout,
  /const isLoginSurface = location === "\/login";/,
  "Layout precisa derivar a superfície de login da rota atual",
);

assert.match(
  layout,
  /display: isLoginSurface \? "none" : undefined/,
  "sidebar (e a barra móvel) precisam nascer display:none na superfície de login",
);

assert.match(
  layout,
  /style=\{isLoginSurface \? \{ marginLeft: 0, paddingTop: 0 \} : undefined\}/,
  "<main> precisa nascer com margem/padding zerados na superfície de login",
);

const finishCss = read("client/src/styles/app-store-finish.css");
assert.ok(
  finishCss.includes("body:has([data-testid='signature-login']) .np-app-sidebar"),
  "a regra :has() do login precisa continuar existindo como rede de segurança",
);
assert.ok(
  finishCss.includes("body:has([data-testid='signature-login']) .np-app-main"),
  "a regra :has() do <main> no login precisa continuar existindo como rede de segurança",
);

console.log(
  "[login-shell-first-frame] ✓ shell nasce sem chrome na superfície de login; sem arrasto de margem (CLS).",
);
