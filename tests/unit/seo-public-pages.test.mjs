// SEO das páginas públicas: garante que a lista de páginas indexáveis
// (scripts/seo/public-pages.mjs) continua pública de verdade, existe no
// roteador, tem título/descrição próprios, não anuncia serviço que a clínica
// não oferece e bate com o sitemap publicado. Também testa o gerador de
// cascas (scripts/seo/gen-public-shells.mjs) com um index.html sintético.
import { readFileSync, existsSync, mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

import { PUBLIC_PAGES, SITE_ORIGIN } from "../../scripts/seo/public-pages.mjs";
import { buildPublicShell, writePublicShells } from "../../scripts/seo/gen-public-shells.mjs";

const read = (p) => readFileSync(p, "utf8");

// 1. Sanidade da lista: tamanho, unicidade e formato.
assert.ok(PUBLIC_PAGES.length >= 15, `lista pública curta demais: ${PUBLIC_PAGES.length}`);
const paths = PUBLIC_PAGES.map((p) => p.path);
assert.equal(new Set(paths).size, paths.length, "caminhos duplicados na lista pública");
assert.equal(
  new Set(PUBLIC_PAGES.map((p) => p.title)).size,
  paths.length,
  "títulos duplicados: cada página pública precisa de título próprio",
);
assert.equal(
  new Set(PUBLIC_PAGES.map((p) => p.description)).size,
  paths.length,
  "descrições duplicadas: cada página pública precisa de descrição própria",
);
for (const page of PUBLIC_PAGES) {
  assert.match(page.path, /^\/[a-z0-9]+(?:-[a-z0-9]+)*$/, `caminho fora do padrão: ${page.path}`);
  assert.ok(page.title.length >= 10 && page.title.length <= 70, `título fora da faixa: ${page.path}`);
  assert.ok(
    page.description.length >= 50 && page.description.length <= 175,
    `descrição fora da faixa (${page.description.length}): ${page.path}`,
  );
  assert.ok(page.heading.length >= 5, `chamada vazia: ${page.path}`);
  assert.ok(page.intro.length >= 60, `texto legível curto demais: ${page.path}`);
}

// 2. Toda página da lista existe no roteador e está na allowlist pública
//    (client/src/lib/publicRoutes.ts) — nada clínico/autenticado entra no SEO.
const app = read("client/src/App.tsx");
const publicRoutes = read("client/src/lib/publicRoutes.ts");
const rotasApp = new Set(
  [...app.matchAll(/<Route\s+path="([^"]+)"/g)].map((m) => m[1]),
);
for (const page of PUBLIC_PAGES) {
  assert.ok(
    rotasApp.has(page.path),
    `rota da lista pública não existe em App.tsx: ${page.path}`,
  );
  assert.ok(
    publicRoutes.includes(`"${page.path}"`),
    `rota da lista pública fora da allowlist pública (publicRoutes.ts): ${page.path}`,
  );
}

// 3. Conteúdo seguro: nada de serviço não oferecido, marca abandonada ou
//    promessa de autoagendamento em título, descrição ou texto legível.
const proibido = [/nesplora/i, /\bEEG\b/, /autoagend/i, /agende\s+(sua|online)/i, /marque\s+sua\s+consulta/i];
for (const page of PUBLIC_PAGES) {
  const texto = [page.title, page.description, page.heading, page.intro, ...(page.bullets ?? [])].join(" ");
  for (const regra of proibido) {
    assert.ok(!regra.test(texto), `conteúdo proibido (${regra}) em ${page.path}`);
  }
}

// 4. Sitemap publicado = home + páginas da lista. As páginas legais antigas
// (privacy-policy.html / terms-of-use.html) viraram avisos que levam a
// /#/privacidade e /#/termos e saíram do sitemap no PR #2140 (31/12/2026);
// as versões indexáveis são as cascas /privacidade e /termos da lista.
const sitemap = read("client/public/sitemap.xml");
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const esperado = [
  `${SITE_ORIGIN}/`,
  ...PUBLIC_PAGES.map((p) => `${SITE_ORIGIN}${p.path}`),
];
assert.deepEqual(
  [...locs].sort(),
  [...esperado].sort(),
  `sitemap.xml fora de sincronia com a lista pública.\nno sitemap: ${locs.join(", ")}\nesperado: ${esperado.join(", ")}`,
);

// 5. Página 404 estática presente e em pt-BR.
assert.ok(existsSync("client/public/404.html"), "client/public/404.html não existe");
const notFound = read("client/public/404.html");
assert.ok(notFound.includes("Página não encontrada"), "404.html sem o título em pt-BR");
assert.ok(notFound.includes('lang="pt-BR"'), "404.html sem lang pt-BR");

// 6. Gerador: a casca troca título/descrição/canonical/OG, fixa o hash da
//    rota antes do app e carrega o texto legível da página.
const indexSintetico = `<!DOCTYPE html>
<html lang="pt-BR">
  <head>
    <title>NeuroPed — por Dr. Jadson Fraga | Neuropediatria</title>
    <meta name="description" content="Descrição da página inicial.">
    <link rel="canonical" href="https://neuroped.pages.dev/">
    <meta property="og:title" content="Título OG da home">
    <meta property="og:description" content="Descrição OG da home">
    <meta property="og:url" content="https://neuroped.pages.dev/">
    <meta name="twitter:title" content="Título Twitter da home">
    <meta name="twitter:description" content="Descrição Twitter da home">
    <script type="module" src="/assets/index-teste.js"></script>
  </head>
  <body>
    <div id="root"><div role="status">Carregando o NeuroPed…</div></div>
  </body>
</html>`;
const pagina = PUBLIC_PAGES.find((p) => p.path === "/especialidades");
const casca = buildPublicShell(indexSintetico, pagina);
assert.ok(casca.includes(`<title>${pagina.title}</title>`), "casca sem o título próprio");
assert.ok(!casca.includes("por Dr. Jadson Fraga | Neuropediatria</title>"), "casca manteve o título da home");
assert.ok(casca.includes(`<link rel="canonical" href="${SITE_ORIGIN}${pagina.path}">`), "casca sem canonical próprio");
assert.ok(casca.includes(`content="${pagina.description}"`), "casca sem a descrição própria");
assert.ok(casca.includes(`"/#${pagina.path}"`), "casca sem a fixação do hash da rota");
assert.ok(casca.includes(pagina.heading), "casca sem o texto legível da página");
assert.ok(casca.includes(pagina.intro), "casca sem o parágrafo legível da página");

// 7. writePublicShells grava um .html por rota no diretório de saída.
const outDir = mkdtempSync(join(tmpdir(), "neuroped-seo-"));
const escritos = writePublicShells({ indexHtml: indexSintetico, outDir });
assert.equal(escritos.length, PUBLIC_PAGES.length, "número de cascas gravadas difere da lista");
for (const page of PUBLIC_PAGES) {
  assert.ok(
    readdirSync(outDir).includes(`${page.path.slice(1)}.html`),
    `casca não gravada para ${page.path}`,
  );
}

// 8. O build precisa chamar o gerador (vite.config.ts).
const viteConfig = read("vite.config.ts");
assert.ok(viteConfig.includes("gen-public-shells"), "vite.config.ts não chama o gerador de cascas");

console.log(`seo-public-pages ok (${PUBLIC_PAGES.length} páginas públicas)`);
