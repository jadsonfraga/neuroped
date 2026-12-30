/**
 * Regressões da auditoria geral de 29/12/2026 (produção neuroped.pages.dev).
 * Testes estáticos, sem dependências e só com dados fictícios.
 *
 *  1. Jogos e atividades infantis não guardam nem enviam dados: varre TODOS os
 *     módulos alcançados a partir das páginas infantis (imports transitivos),
 *     não só o arquivo da página.
 *  2. Assinatura decorativa da Sobre limitada a 320px (estava esticada até a
 *     largura do cartão, ~900px no desktop).
 *  3. Missão Saúde: cada botão de estação tem nome próprio para o leitor de tela.
 *  4. Contato e lista de espera (/marcacao): atalho de volta ao Espaço das Famílias.
 *  5. Área da família: o WhatsApp da recepção é um link.
 *  6. Página sem conexão em português simples, sem jargão técnico.
 *  7. Rótulos de leitor de tela dos componentes base em português.
 *  8. <meta charset> é a primeira tag do <head>.
 *  9. Acessibilidade e Política de acesso com ícones diferentes no menu.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");

// ── 1. Atividades infantis: nada guardado, nada enviado ─────────────────────
const KID_ENTRIES = [
  "client/src/pages/brincando-e-aprendendo.tsx",
  "client/src/pages/missao-saude.tsx",
  "client/src/pages/jogos-familia.tsx",
  "client/src/pages/alfabetizacao-familia.tsx",
  "client/src/features/brincando/jogos.tsx",
  "client/src/features/brincando/jogosLogica.ts",
];
const FORBIDDEN = [
  [/\blocalStorage\b/, "localStorage"],
  [/\bsessionStorage\b/, "sessionStorage"],
  [/\bindexedDB\b/, "indexedDB"],
  [/\bcaches\./, "Cache Storage"],
  [/document\.cookie/, "cookie"],
  [/\bfetch\s*\(/, "fetch"],
  [/sendBeacon/, "sendBeacon"],
  [/XMLHttpRequest/, "XMLHttpRequest"],
  [/\bWebSocket\b/, "WebSocket"],
  [/\bEventSource\b/, "EventSource"],
  [/\bapiRequest\b/, "apiRequest"],
  [/\buseQuery\b|\buseMutation\b/, "react-query"],
  [/secureSet|secureGet/, "armazenamento cifrado"],
  [/console\.(log|info|debug)\s*\(/, "registro no console"],
];
// Única exceção documentada: o módulo de sons da interface LÊ a preferência
// "Sem som / Com som" que o adulto escolhe no menu lateral. Ele não grava nada
// durante a brincadeira (as funções que gravam a preferência só são chamadas
// pelo menu, fora das atividades — conferido abaixo) e não envia nada.
const PREFERENCE_READ_ONLY = new Map([
  ["client/src/lib/softSounds.ts", /localStorage\.(getItem|setItem)\((STORAGE_KEY|VOLUME_STORAGE_KEY)\b/g],
]);
const EXT = ["", ".ts", ".tsx", ".js", ".mjs", "/index.ts", "/index.tsx"];
function resolveImport(from, spec) {
  let base;
  if (spec.startsWith("@/")) base = join(ROOT, "client/src", spec.slice(2));
  else if (spec.startsWith("@shared/")) base = join(ROOT, "shared", spec.slice(8));
  else if (spec.startsWith(".")) base = resolve(dirname(from), spec);
  else return null; // pacote externo (react, lucide-react…): fora do escopo
  for (const e of EXT) {
    const p = base + e;
    if (existsSync(p) && statSync(p).isFile() && /\.(tsx?|m?js)$/.test(p)) return p;
  }
  return null; // css, json, imagens
}
const seen = new Set();
const parent = new Map();
const queue = KID_ENTRIES.map((p) => join(ROOT, p));
for (const p of queue) assert.ok(existsSync(p), `página infantil sumiu: ${relative(ROOT, p)}`);
while (queue.length) {
  const file = queue.shift();
  if (seen.has(file)) continue;
  seen.add(file);
  const src = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const rel = relative(ROOT, file);
  const allowed = PREFERENCE_READ_ONLY.get(rel);
  const checked = allowed ? src.replace(allowed, "PREFERENCIA_DE_SOM(") : src;
  for (const [re, what] of FORBIDDEN) {
    if (re.test(checked)) {
      assert.fail(`${relative(ROOT, file)} (importado por ${parent.get(file) ?? "entrada"}) usa ${what}: atividade infantil não pode guardar nem enviar dados`);
    }
  }
  for (const m of src.matchAll(/(?:import|export)\s[^"'`]*?from\s*["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g)) {
    const next = resolveImport(file, m[1] ?? m[2]);
    if (next && !seen.has(next)) { if (!parent.has(next)) parent.set(next, relative(ROOT, file)); queue.push(next); }
  }
}
for (const file of seen) {
  const rel = relative(ROOT, file);
  if (PREFERENCE_READ_ONLY.has(rel)) continue;
  assert.doesNotMatch(readFileSync(file, "utf8"), /\bsetSound(Enabled|Volume)\s*\(/, `${rel} grava a preferência de som durante a atividade infantil`);
}
assert.ok(seen.size >= KID_ENTRIES.length, "a varredura precisa passar pelas páginas infantis");

// ── 2. Assinatura decorativa no tamanho pedido pela página ──────────────────
const shell = read("client/src/styles/signature-shell.css");
const sig = shell.match(/\.no-zoom-media\.np-signature-decorative\s*\{([^}]*)\}/);
assert.ok(sig, "regra que limita a assinatura decorativa precisa existir");
assert.match(sig[1], /max-width:\s*320px/, "assinatura decorativa até 320px");
assert.doesNotMatch(sig[1], /invert|mix-blend-mode/, "o modo claro não ganha filtro");
assert.match(read("client/src/pages/sobre.tsx"), /no-zoom-media np-signature-decorative[^"]*max-w-\[320px\]/);

// ── 3. Missão Saúde: botões de estação distinguíveis ────────────────────────
const missao = read("client/src/pages/missao-saude.tsx");
assert.match(
  missao,
  /aria-label=\{`\$\{done \? "Revisitar" : "Entrar na"\} estação \$\{index \+ 1\}: \$\{station\.title\}`\}/,
  "cada botão de estação diz qual estação abre",
);

// ── 4. /marcacao com caminho de volta ───────────────────────────────────────
const marcacao = read("client/src/pages/marcacao.tsx");
assert.match(marcacao, /<nav aria-label="Voltar"[\s\S]*href="#\/familia"[\s\S]*Voltar ao Espaço das Famílias/);
assert.match(marcacao, /<main id="conteudo"[^>]*>\s*<AgendarPage \/>\s*<\/main>/, "o landmark <main> continua só com a página de contato");

// ── 5. Área da família: WhatsApp clicável ───────────────────────────────────
const area = read("client/src/pages/area-familia.tsx");
assert.match(area, /href=\{PUBLIC_IDENTITY\.whatsappHref\}[\s\S]{0,400}WhatsApp \{PUBLIC_IDENTITY\.whatsappDisplay\}/);

// ── 6. Página sem conexão sem jargão ────────────────────────────────────────
const offline = read("client/public/offline.html");
assert.match(offline, /<title>NeuroPed — Sem conexão<\/title>/);
// Só o corpo e o título, que a família lê (o <style> fica de fora pelo corte, sem limpar HTML).
const offlineText = offline.slice(offline.indexOf("<body")) + (offline.match(/<title>([^<]*)<\/title>/)?.[1] ?? "");
for (const jargao of [/\boffline\b/i, /\bshell\b/i, /\bcache/i, /\bAPIs?\b/, /\bLGPD\b/]) {
  assert.doesNotMatch(offlineText, jargao, `página sem conexão ainda mostra jargão: ${jargao}`);
}

// ── 7. Componentes base: nada em inglês para o leitor de tela ───────────────
for (const f of ["sheet", "breadcrumb", "carousel", "pagination", "sidebar"]) {
  const src = read(`client/src/components/ui/${f}.tsx`);
  assert.doesNotMatch(
    src,
    /sr-only">(Close|More|More pages|Previous slide|Next slide|Toggle Sidebar)<|aria-label="(Go to (previous|next) page|Toggle Sidebar|breadcrumb|pagination)"|<span>(Previous|Next)<\/span>|aria-roledescription="(carousel|slide)"/,
    `ui/${f}.tsx ainda tem rótulo em inglês`,
  );
}

// ── 8. charset primeiro ─────────────────────────────────────────────────────
const html = read("client/index.html");
assert.match(html, /<head>\s*<meta charset="UTF-8" \/>/, "<meta charset> precisa ser a primeira tag do <head>");
assert.equal((html.match(/<meta charset=/g) || []).length, 1);

// ── 9. Ícones distintos no menu ─────────────────────────────────────────────
const nav = read("client/src/data/navigation.ts");
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const icone = (href) => nav.match(new RegExp(`href: "${escapeRegExp(href)}"[^}]*icon: (\\w+)`))?.[1];
assert.ok(icone("/acessibilidade") && icone("/portal-familia/acesso"));
assert.notEqual(icone("/acessibilidade"), icone("/portal-familia/acesso"), "Acessibilidade e Política de acesso com o mesmo ícone");

console.log(`auditoria-geral-29-12-static: ${seen.size} módulos infantis sem armazenamento nem rede; 9 regressões OK`);
