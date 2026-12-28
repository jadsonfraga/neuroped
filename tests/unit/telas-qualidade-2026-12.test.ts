// Rodada de qualidade das telas (28/12/2026). Falha na versão anterior.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { test } from "node:test";
import { eaiDomains, ediDomains, emsDomains, etareDomains } from "../../client/src/data/bateriaJadsonPsiq.ts";
import { coletaAtrasada, coletaLegivel } from "../../client/src/lib/novidades.ts";
import { DEFAULT_DOCUMENT_TITLE, routeTitle } from "../../client/src/lib/routeTitles.ts";
import { KNOWN_ROUTE_PATTERNS } from "../../client/src/security/knownRoutes.ts";
import { compareRoutes } from "../../scripts/audit-rotas.mjs";

const read = (path: string) => readFileSync(path, "utf8");

test("escalas: quantidade de itens e máximo saem dos itens aplicados, sem mudar itens nem cortes", () => {
  const expected = { edi: [ediDomains, 24], eai: [eaiDomains, 20], ems: [emsDomains, 15], etare: [etareDomains, 18] } as const;
  for (const [id, [domains, items]] of Object.entries(expected)) {
    assert.equal(domains.reduce((sum, domain) => sum + domain.items.length, 0), items, `${id}: itens aplicados inalterados`);
    const page = read(`client/src/pages/${id}.tsx`);
    assert.match(page, /\$\{ITEM_COUNT\} itens/);
    assert.match(page, /máx\. \$\{MAX_SCORE\}/);
  }
  // Nenhuma tela de escala volta a declarar um total fixo diferente do real.
  for (const file of readdirSync("client/src/pages")) {
    const source = read(`client/src/pages/${file}`);
    if (!source.includes("<GenericScale")) continue;
    const domainName = source.match(/domains:\s*(\w+)/)?.[1];
    const fixed = source.match(/infoBox: "[^"]*?(\d+) itens/)?.[1];
    if (!fixed || !domainName) continue;
    const from = source.match(new RegExp(`\\b${domainName}\\b[^}]*\\}\\s*from "@/data/([\\w-]+)"`))?.[1];
    if (!from) continue;
    const data = read(`client/src/data/${from}.ts`);
    const block = data.match(new RegExp(`${domainName}[^=]*=\\s*\\[([\\s\\S]*?)\\n\\];`))?.[1];
    if (!block) continue;
    const count = block.match(/^\s{6,}["']/gm)?.length;
    if (count) assert.equal(Number(fixed), count, `${file}: texto e itens divergem`);
  }
});

test("novidades: mostra a data real e avisa depois de 48 horas", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  assert.equal(coletaAtrasada("2026-12-27T15:58:16.257Z", now), false);
  assert.equal(coletaAtrasada("2026-12-17T09:00:00Z", now), true);
  assert.equal(coletaAtrasada(null, now), true);
  assert.equal(coletaAtrasada("lixo", now), true);
  assert.equal(coletaLegivel("2026-12-18T01:00:00Z"), "17/12/2026");
  assert.equal(coletaLegivel(null), "");
  const page = read("client/src/pages/novidades-neuropediatria.tsx");
  assert.doesNotMatch(page, /Atualizado diariamente|todos os dias/);
  const workflow = read(".github/workflows/novidades-neuropediatria.yml");
  assert.match(workflow, /gh issue create/);
  assert.doesNotMatch(workflow, /HEAD:(refs\/heads\/)?main/);
});

test("título da aba: toda rota conhecida tem nome próprio e nunca leva dado de paciente", () => {
  for (const pattern of KNOWN_ROUTE_PATTERNS) {
    if (pattern === "/") continue;
    const title = routeTitle(pattern.replace(/:\w+/g, "abc-123"));
    assert.ok(title && title !== DEFAULT_DOCUMENT_TITLE, `${pattern} sem título`);
    assert.doesNotMatch(title!, /abc-123/, `${pattern}: identificador no título`);
  }
  assert.equal(routeTitle("/paciente/abc-123?nome=Fulano"), "Ficha do paciente · NeuroPed");
  assert.equal(routeTitle("/rota-que-nao-existe"), null);
  assert.ok(read("client/index.html").includes(`<title>${DEFAULT_DOCUMENT_TITLE}</title>`));
});

test("textos de bloqueio usam linguagem comum", () => {
  const files = ["components/RouteGuard", "components/LiveLegacyBlockedNotice", "components/DiarioClinico", "components/clinical/RemoteScalePanel",
    "components/clinical/RemoteIntakePanel", "components/clinical/IntelligenceComparisonsPanel", "components/LiveDocumentsPanel", "pages/recepcao",
    "pages/pre-consulta", "pages/pre-retorno", "pages/portal-familia", "pages/pacientes", "pages/neuroped-acompanhamento", "pages/agenda"];
  for (const file of files) {
    const visible = read(`client/src/${file}.tsx`).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.doesNotMatch(visible, /modo clínico LIVE|\b(em|no|sessão|modo) LIVE\b|LIVE ·|tenant-aware|backend canônico|[Pp]ersistência local (bloqueada|desativada)/, file);
  }
});

test("imagens da área infantil: arquivo entregue é compacto", () => {
  const page = read("client/src/pages/brincando-e-aprendendo.tsx");
  for (const [, file] of page.matchAll(/@assets\/(images\/dr-fraga-kids\/(?:logo|mascote)[^"]+)"/g)) {
    const path = `attached_assets/${file}`;
    assert.ok(existsSync(path));
    assert.ok(statSync(path).size <= 60 * 1024, `${file} passa de 60 KB`);
  }
});

test("catraca das telas: piora reprova, melhora e folga passam", () => {
  const base = { "/x · celular": { erros: 0, axe: 2, altura: 1000, primeiroControle: 100, textoMiudo: 5 } };
  assert.deepEqual(compareRoutes(base, { "/x · celular": { erros: 0, axe: 1, altura: 1300, primeiroControle: 200, textoMiudo: 7 } }), []);
  assert.equal(compareRoutes(base, { "/x · celular": { erros: 1, axe: 3, altura: 1500, primeiroControle: 400, textoMiudo: 9 } }).length, 5);
  assert.equal(compareRoutes({}, { "/novo · celular": { erros: 0, semH1: 1 } }).length, 1);
});
