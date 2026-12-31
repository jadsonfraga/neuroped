// Gerador das cascas estáticas das páginas públicas (SEO).
//
// O app é uma SPA com rotas por hash: sem cascas, buscadores só enxergam a
// página inicial, porque todo caminho devolve o mesmo index.html. Para cada
// página de scripts/seo/public-pages.mjs, este gerador produz um HTML
// próprio a partir do index.html final do build:
// - <title>, meta description, canonical e Open Graph da página;
// - um script curto que fixa o hash da rota antes de o app montar, para a
//   pessoa cair direto na página certa (as rotas por hash continuam iguais);
// - texto legível da página dentro de #root (título, resumo e tópicos),
//   que o app substitui ao montar — é o conteúdo que o buscador lê.
//
// O Cloudflare Pages serve <rota>.html na URL limpa /<rota> (mesmo padrão
// já usado por /privacy-policy), então cada casca vira uma página real,
// com endereço próprio, sem mudar nenhuma rota existente.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { PUBLIC_PAGES, SITE_ORIGIN } from "./public-pages.mjs";

function escText(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escAttr(value) {
  return escText(value).replace(/"/g, "&quot;");
}

function replaceOnce(html, regex, replacement, anchor) {
  const next = html.replace(regex, replacement);
  if (next === html) {
    throw new Error(`Casca SEO: âncora não encontrada no index.html (${anchor}).`);
  }
  return next;
}

/** Bloco legível (sem JavaScript) que vai dentro de #root da casca. */
export function shellReadableContent(page, pages = PUBLIC_PAGES) {
  const bullets = page.bullets?.length
    ? `\n      <ul>${page.bullets.map((item) => `\n        <li>${escText(item)}</li>`).join("")}\n      </ul>`
    : "";
  const links = pages
    .filter((other) => other.path !== page.path)
    .map((other) => `<a href="${other.path}">${escText(other.title.replace(/ · NeuroPed$/, ""))}</a>`)
    .join(" · ");
  return `<main style="max-width:44rem;margin:0 auto;padding:2rem 1.25rem 3rem;font:400 16px/1.65 system-ui,sans-serif;color:#1c2b26">
      <h1 style="font-size:1.75rem;line-height:1.25;color:#0f4c3a;margin:0 0 1rem">${escText(page.heading)}</h1>
      <p>${escText(page.intro)}</p>${bullets}
      <p style="margin-top:2rem"><a href="/">NeuroPed — página inicial</a></p>
      <nav aria-label="Páginas públicas do NeuroPed" style="margin-top:1rem;font-size:.95rem;line-height:2">${links}</nav>
    </main>`;
}

/** Monta a casca de uma página a partir do index.html final do build. */
export function buildPublicShell(indexHtml, page, pages = PUBLIC_PAGES) {
  const url = `${SITE_ORIGIN}${page.path}`;
  let html = indexHtml;
  html = replaceOnce(html, /<title>[\s\S]*?<\/title>/, `<title>${escText(page.title)}</title>`, "title");
  html = replaceOnce(
    html,
    /(<meta name="description" content=")[^"]*(")/,
    `$1${escAttr(page.description)}$2`,
    "meta description",
  );
  html = replaceOnce(html, /(<link rel="canonical" href=")[^"]*(")/, `$1${url}$2`, "canonical");
  html = replaceOnce(html, /(<meta property="og:title" content=")[^"]*(")/, `$1${escAttr(page.title)}$2`, "og:title");
  html = replaceOnce(
    html,
    /(<meta property="og:description" content=")[^"]*(")/,
    `$1${escAttr(page.description)}$2`,
    "og:description",
  );
  html = replaceOnce(html, /(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`, "og:url");
  html = replaceOnce(
    html,
    /(<meta name="twitter:title" content=")[^"]*(")/,
    `$1${escAttr(page.title)}$2`,
    "twitter:title",
  );
  html = replaceOnce(
    html,
    /(<meta name="twitter:description" content=")[^"]*(")/,
    `$1${escAttr(page.description)}$2`,
    "twitter:description",
  );
  // Conteúdo legível dentro de #root (o app substitui ao montar). O #root é
  // o último bloco do <body> no index.html do build.
  html = replaceOnce(
    html,
    /<div id="root">[\s\S]*?<\/div>(?=\s*<\/body>)/,
    `<div id="root">${shellReadableContent(page, pages)}</div>`,
    "#root",
  );
  // Fixação do hash antes de </body>: script clássico no fim do corpo roda
  // antes do módulo do app (deferred), então quem abre /<rota> sem hash cai
  // direto na rota certa, sem passar pela página inicial.
  html = replaceOnce(
    html,
    /(\s*<\/body>)/,
    `\n    <script>if(!window.location.hash){history.replaceState(null,"","/#${page.path}");}</script>$1`,
    "</body>",
  );
  return html;
}

/** Grava uma casca por página pública no diretório de saída do build. */
export function writePublicShells({ indexHtml, outDir, pages = PUBLIC_PAGES }) {
  mkdirSync(outDir, { recursive: true });
  const written = [];
  for (const page of pages) {
    const fileName = `${page.path.slice(1)}.html`;
    writeFileSync(join(outDir, fileName), buildPublicShell(indexHtml, page, pages), "utf8");
    written.push(fileName);
  }
  return written;
}
