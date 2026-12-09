import assert from "node:assert/strict";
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
  assert.deepEqual(readdirSync(base + "/assets").sort(), expected.map(n => n + ".html"));
  assert.deepEqual(readdirSync(rt).filter(n => n !== "coach.js").sort(), expected.map(n => n + ".js"));
});
test("markup passivo no app; motores não coletam ou exportam dados automaticamente", () => {
  for (const { id, sha256 } of provenance) {
    assert.match(sha256, /^[a-f0-9]{64}$/);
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
