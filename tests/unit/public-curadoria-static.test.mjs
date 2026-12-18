// Curadoria de 15/12/2026: o que deixou de ser livre para os pais não volta
// por esquecimento. Teste estático, sem rede, sem dado de paciente.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const exists = (path) => existsSync(new URL(`../../${path}`, import.meta.url));

// 1. Rotas fora da allowlist pública (exigem login da equipe).
const publicRoutes = read("client/src/lib/publicRoutes.ts");
const listed = [...publicRoutes.matchAll(/^\s*"(\/[^"]*)",/gm)].map((m) => m[1]);
for (const route of ["/pre-consulta", "/filtro", "/filtro-escalas", "/curvas-crescimento"]) {
  assert.ok(!listed.includes(route), `${route} voltou à lista pública`);
}
const policy = read("client/src/security/routeGuardPolicy.ts");
assert.match(policy, /\{ route: "\/pre-consulta", roles: \["admin", "professional", "operator"\] \}/,
  "a recepção continua com acesso à pré-consulta");

// 2. Catálogo com pontos de corte fora da pasta pública; servido só com sessão.
assert.equal(exists("client/public/data/neuroped_escalas_neuropsiquiatria_infantil_100.json"), false,
  "catálogo de instrumentos voltou à pasta pública");
assert.ok(exists("data/neuroped_escalas_neuropsiquiatria_infantil_100.json"), "fonte única do catálogo ausente");
const api = read("functions/api/scales/catalog.ts");
assert.match(api, /authUser/, "o endpoint do catálogo precisa conferir a sessão");
assert.match(api, /status: 401/, "sem sessão o endpoint responde 401");
const visitor = read("functions/api/auth/_visitor.ts");
assert.match(visitor, /\["GET", "\/api\/scales\/catalog"\]/, "o visitante das escalas lê o catálogo");
const middleware = read("functions/api/_middleware.ts");
const publicApi = middleware.slice(middleware.indexOf("const PUBLIC_API_PATHS"), middleware.indexOf("]);", middleware.indexOf("const PUBLIC_API_PATHS")));
assert.doesNotMatch(publicApi, /scales\/catalog/, "o catálogo não pode entrar nas rotas de API sem login");
const loader = read("client/src/lib/neuropsychRegistry.ts");
assert.match(loader, /import\.meta\.env\.VITE_AUTH_MODE !== "remote"/,
  "a cópia embutida só existe fora do build de produção (remote)");
assert.match(loader, /authFetch\(NEUROPSYCH_REGISTRY_API/);
for (const page of ["client/src/pages/filtro-engine.tsx", "client/src/pages/escalas-neuropsiquiatria.tsx"]) {
  const source = read(page);
  assert.ok(!/BASE_URL\}data\/neuroped_escalas/.test(source), `${page} ainda busca o catálogo na pasta pública`);
  assert.ok(/loadNeuropsychRegistry/.test(source), `${page} precisa carregar o catálogo pela via com sessão`);
}

// 3. Sobras de deploy antigas fora do site.
const publicFiles = readdirSync(new URL("../../client/public/", import.meta.url));
assert.ok(!publicFiles.includes("manual-deploy-request.json"));
assert.equal(publicFiles.filter((name) => /^deployment-trigger-.*\.json$/.test(name)).length, 0);

// 4. Telas que seguem livres para os pais, sem rótulo diagnóstico e sem a imagem manuscrita.
const familia = read("client/src/pages/familia.tsx");
assert.doesNotMatch(familia, /href: "\/curvas-crescimento"/, "a capa das famílias não aponta para rota restrita");
const marcos = read("client/src/pages/marcos-desenvolvimento.tsx");
assert.doesNotMatch(marcos, /encaminhar para avalia|Considerar avalia/i);
assert.match(marcos, /Leve estas respostas à consulta/);
const preRetorno = read("client/src/pages/pre-retorno.tsx");
assert.doesNotMatch(preRetorno, /printCurrentPageWithOwnerFacsimile|OwnerFacsimile/,
  "o resumo feito pela família não leva a imagem manuscrita do médico");

console.log("✓ curadoria 15/12: rotas restritas, catálogo só logado, sobras de deploy removidas, telas dos pais sem rótulo nem assinatura");
