// Frente "Novidades alcançáveis" (avaliação 7,5→9,0, 18/12/2026): a página de
// Novidades em Neuropediatria existia, com item na sidebar e dados coletados,
// mas a rota NÃO era pública — o visitante caía no login e o atalho
// /novidades devolvia "página não encontrada". Este teste trava o contrato:
// rota canônica pública, atalho curto redirecionando, conteúdo só da fonte.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

// 1. A allowlist pública inclui a rota canônica e o atalho curto.
const publicRoutes = read("client/src/lib/publicRoutes.ts");
const listed = [...publicRoutes.matchAll(/^\s*"(\/[^"]*)",/gm)].map((m) => m[1]);
assert.ok(listed.includes("/novidades-neuropediatria"),
  "/novidades-neuropediatria precisa ser rota pública (conteúdo editorial do PubMed, sem dado clínico)");
assert.ok(listed.includes("/novidades"),
  "/novidades (atalho curto) precisa constar da allowlist pública para o guard não barrar o redirect");

// 1b. Rota pública não fica na lista clínica do reader (invariante de
// route-guard-policy.test.ts: toda rota de READER_CLINICAL_ROUTES é clinical).
const policy = read("client/src/security/routeGuardPolicy.ts");
const readerBlock = policy.slice(policy.indexOf("READER_CLINICAL_ROUTES"), policy.indexOf("] as const;", policy.indexOf("READER_CLINICAL_ROUTES")));
assert.ok(!readerBlock.includes('"/novidades-neuropediatria"'),
  "/novidades-neuropediatria não pode seguir em READER_CLINICAL_ROUTES depois de virar pública");

// 2. O atalho /novidades existe no roteador e leva à rota canônica.
const app = read("client/src/App.tsx");
assert.match(app, /path="\/novidades-neuropediatria"/, "rota canônica das Novidades sumiu do App");
assert.match(app, /path="\/novidades"[\s\S]{0,200}<Redirect to="\/novidades-neuropediatria"/,
  "/novidades deve redirecionar para /novidades-neuropediatria");

// 3. Rotas conhecidas sincronizadas (known-routes-sync cobre o restante).
const known = read("client/src/security/knownRoutes.ts");
assert.ok(known.includes('"/novidades-neuropediatria"'), "rota canônica fora de knownRoutes");
assert.ok(known.includes('"/novidades"'), "atalho /novidades fora de knownRoutes");

// 4. A sidebar mantém o item apontando para a rota canônica.
const nav = read("client/src/data/navigation.ts");
assert.match(nav, /href: "\/novidades-neuropediatria", label: "Novidades em Neuropediatria"/,
  "item das Novidades sumiu da sidebar");

// 5. A página continua sendo só conteúdo da fonte: dados do arquivo coletado,
//    rótulo de tradução automática e link externo para o artigo no PubMed.
const page = read("client/src/pages/novidades-neuropediatria.tsx");
assert.match(page, /fetch\("\/data\/novidades\.json"/, "a página deve consumir o arquivo coletado diariamente");
assert.match(page, /Tradução automática/, "o rótulo de tradução automática é obrigatório onde houver tradução");
assert.match(page, /Fonte: PubMed/, "a atribuição da fonte (PubMed) é obrigatória");
assert.match(page, /href=\{item\.url\}/, "cada item precisa do link para a fonte");

console.log("✓ novidades alcançáveis: rota pública + atalho /novidades, sidebar e conteúdo só da fonte (PubMed)");
