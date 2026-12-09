import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy.ts";
const base = "client/src/features/atividades-guiadas";
const rt = base + "/runtime";
const manifest = JSON.parse(readFileSync(base + "/manifest.json", "utf8"));
const expected = manifest.map(x => x.id).sort();
test("15 documentos únicos, cinco versões escolares e trilhas para 20+ separadas", () => {
  assert.equal(new Set(expected).size, 15);
  assert.equal(manifest.length, 15);
  assert.equal(new Set(manifest.map(r => r.sha256)).size, 15);
  assert.equal(manifest.filter(r => r.id.startsWith("social-6-12-v")).length, 5);
  assert.equal(manifest.filter(r => r.age === "20 anos ou mais").length, 2);
  assert.deepEqual(readdirSync(base + "/assets").sort(), expected.map(n => n + ".html"));
  assert.deepEqual(readdirSync(rt).filter(n => n !== "coach.js").sort(), expected.map(n => n + ".js"));
});
test("markup passivo no app; motores não coletam ou exportam dados automaticamente", () => {
  for (const { id, sha256 } of manifest) {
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
