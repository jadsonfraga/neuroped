import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { SUPERPOWERS_TOOLS } from "../../shared/superpowers/catalog.ts";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy.ts";
const base = "client/src/features/atividades-guiadas";
const rt = base + "/runtime";
const manifest = JSON.parse(readFileSync(base + "/manifest.json", "utf8"));
const provenance = readFileSync("docs/audits/atividades-guiadas.sha256", "utf8").trim().split("\n").map(line => {
  const [sha256, source] = line.split("  ");
  return { sha256, id: manifest.find(row => row.source === source)?.id };
});
const expected = manifest.map(x => x.id).sort();
const local = manifest.filter(item => !item.superpowersTabId).map(item => item.id).sort();
test("21 documentos únicos, cinco versões escolares e trilhas para 20+ separadas", () => {
  assert.equal(new Set(expected).size, 21);
  assert.deepEqual(provenance.map(x => x.id).sort(), expected);
  assert.ok(manifest.every(r => !("sha256" in r)));
  for (const id of ["estudio-fala", "expedicao-escolar", "mapa-vida", "ilha-formas", "pequenas-descobertas", "rotas-movimento"]) assert.ok(expected.includes(id));
  assert.equal(manifest.find(r => r.id === "pequenas-descobertas").maxMonths, 42);
  assert.equal(manifest.length, 21);
  assert.equal(new Set(provenance.map(r => r.sha256)).size, 21);
  assert.equal(manifest.filter(r => r.id.startsWith("social-6-12-v")).length, 5);
  assert.equal(manifest.filter(r => r.minMonths === 240).length, 2);
  assert.deepEqual(readdirSync(base + "/assets").sort(), local.map(n => n + ".html"));
  assert.deepEqual(readdirSync(rt).filter(n => n !== "coach.js").sort(), local.map(n => n + ".js"));
});
test("markup passivo no app; motores não coletam ou exportam dados automaticamente", () => {
  for (const { id, sha256 } of provenance) {
    assert.match(sha256, /^[a-f0-9]{64}$/);
    const row = manifest.find(item => item.id === id);
    if (row.superpowersTabId) {
      const upstream = readFileSync("shared/superpowers/content/" + row.source);
      assert.equal(createHash("sha256").update(upstream).digest("hex"), sha256, id);
      assert.equal(SUPERPOWERS_TOOLS.filter(tool => tool.tabId === row.superpowersTabId).length, 1);
      continue;
    }
    const html = readFileSync(base + "/assets/" + id + ".html", "utf8");
    assert.equal((html.match(/NP_ACTIVITY_SCRIPT/g) ?? []).length, 1, id);
    assert.match(html, /connect-src 'none'; img-src data:; form-action 'none'/, id);
    assert.doesNotMatch(html, /<script(?! id="content" type="application\/json")|\s(?:src|href|on\w+)\s*=|<(?:iframe|object|embed|base)\b/i, id);
    assert.doesNotMatch(html, /<input[^>]*id="(?:code|observer)"(?![^>]*disabled)/, id);
    const script = readFileSync(rt + "/" + id + ".js", "utf8");
    assert.doesNotMatch(script, /\b(?:fetch|XMLHttpRequest|WebSocket|clipboard|sendBeacon|postMessage|localStorage|sessionStorage|indexedDB)\b|window\.(?:open|top|parent|print)|document\.cookie/, id);
  }
});
test("catálogo e abas diretas exigem sessão remota com papel clínico", () => {
  for (const path of ["/atividades-guiadas", ...expected.map(id => "/atividades-guiadas/" + id)]) {
    const input = { path, accessMode: "remote", isLoading: false, isAuthenticated: true };
    assert.equal(isRouteSensitive(path), true);
    for (const userRole of ["admin", "professional"]) assert.equal(decideRouteAccess({ ...input, userRole }), "allow", path);
    for (const userRole of ["operator", "reader", "visitor"]) assert.equal(decideRouteAccess({ ...input, userRole }), "forbidden", path);
    assert.equal(decideRouteAccess({ ...input, userRole: "operator", allowedRoles: ["operator"] }), "forbidden", path);
    assert.equal(decideRouteAccess({ ...input, isAuthenticated: false }), "login", path);
    assert.equal(decideRouteAccess({ ...input, accessMode: "local", localPinConfigured: true, localPinUnlocked: true }), "forbidden", path);
  }
});

test("dez HTMLs da main não são empacotados uma segunda vez", () => {
  const existing = readdirSync("shared/superpowers/content").sort();
  const shared = manifest.filter(item => existing.includes(item.source));
  assert.equal(shared.length, 10);
  for (const item of shared) {
    assert.ok(item.superpowersTabId, item.source);
    assert.equal(readdirSync(base + "/assets").includes(item.id + ".html"), false, item.source);
  }
  assert.equal(readdirSync(base + "/assets").length, 11);
});


test("idade e objetivo são cumulativos, sem inferir escolaridade", async () => {
  const { selectGuidedActivities, getGuidedAgeFit } = await import("../../client/src/features/atividades-guiadas/manifest.ts");
  const byId = id => manifest.find(item => item.id === id);
  const ids = filters => selectGuidedActivities(filters).map(item => item.id);
  assert.deepEqual(ids({ months: 42, group: "Primeira infância" }), ["pequenas-descobertas"]);
  assert.deepEqual(ids({ months: 43, group: "Primeira infância" }), []);
  assert.deepEqual(ids({ months: 131, group: "Atenção e organização" }), ["foco-4-10"]);
  assert.deepEqual(ids({ months: 132, group: "Atenção e organização" }), ["foco-11-19"]);
  assert.deepEqual(ids({ months: 240, group: "Atenção e organização" }), ["foco-20-mais"]);
  assert.deepEqual(ids({ months: 72, group: "Leitura, escrita e matemática" }), ["expedicao-escolar"]);
  assert.equal(getGuidedAgeFit(byId("expedicao-escolar"), 72), "confirm-school-year");
  assert.equal(getGuidedAgeFit(byId("foco-4-10"), 48), "within-age");
  assert.equal(getGuidedAgeFit(byId("foco-4-10"), 47), "outside-age");
  assert.equal(getGuidedAgeFit(byId("foco-4-10"), null), "not-checked");
  assert.deepEqual(ids({ months: 42.5 }), []);
  assert.deepEqual(ids({ months: 1501 }), []);
});


test("continuidade do filtro fica restrita ao catálogo e às dez rotas canônicas", async () => {
  const { isGuidedCatalogueJourney } = await import("../../client/src/features/atividades-guiadas/manifest.ts");
  assert.equal(isGuidedCatalogueJourney("/atividades-guiadas"), true);
  assert.equal(isGuidedCatalogueJourney("/atividades-guiadas/pequenas-descobertas"), true);
  for (const tool of SUPERPOWERS_TOOLS) assert.equal(isGuidedCatalogueJourney(tool.route), true, tool.route);
  for (const route of ["/superpowers", "/observa-tea-2a6", "/atividades-guiadas-teste", "/prontuario"]) {
    assert.equal(isGuidedCatalogueJourney(route), false, route);
  }
});

test("Ilha das Formas: o leitor de tela anuncia só o número do cartão, sem descrever forma, tamanho, giro ou marca", () => {
  const ilha = readFileSync(rt + "/ilha-formas.js", "utf8");
  assert.match(ilha, /n\.setAttribute\('aria-label',label\);/);
  assert.doesNotMatch(ilha, /setAttribute\('aria-label',[^)]*d\.alt/, "descrição verbal permitiria comparar as figuras sem olhar");
});
