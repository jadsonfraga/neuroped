import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy";
import { isKnownRoute } from "../../client/src/security/knownRoutes";
import {
  SUPERPOWERS_READY,
  SUPERPOWERS_RENDER,
  nextTabIndex,
} from "../../client/src/features/superpowers/frameProtocol";
import { headersForPath, parseHeadersFile, pathMatches } from "../../scripts/lib/headers-file.mjs";

const ROOT = resolve(import.meta.dirname, "..", "..");
const read = (relative: string) => readFileSync(resolve(ROOT, relative), "utf8");
const rules = parseHeadersFile(read("client/public/_headers"));

describe("Superpowers · acesso e rota", () => {
  const remote = { path: "/superpowers", accessMode: "remote" as const, isLoading: false };

  it("profissional, admin e operator acessam; reader e visitor não", () => {
    for (const userRole of ["professional", "admin", "operator"] as const) {
      assert.equal(decideRouteAccess({ ...remote, isAuthenticated: true, userRole }), "allow", userRole);
    }
    for (const userRole of ["reader", "visitor"] as const) {
      assert.equal(decideRouteAccess({ ...remote, isAuthenticated: true, userRole }), "forbidden", userRole);
    }
  });

  it("sem sessão pede login; modo local nunca libera a rota", () => {
    assert.equal(decideRouteAccess({ ...remote, isAuthenticated: false, userRole: null }), "login");
    assert.equal(
      decideRouteAccess({ ...remote, accessMode: "local", isAuthenticated: true, userRole: "operator", localPinConfigured: true, localPinUnlocked: true }),
      "forbidden",
    );
  });

  it("rota é sensível e conhecida, como /amanda", () => {
    assert.equal(isRouteSensitive("/superpowers"), true);
    assert.equal(isKnownRoute("/superpowers"), true);
  });

  it("App registra a rota /superpowers", () => {
    assert.match(read("client/src/App.tsx"), /<Route path="\/superpowers" component=\{SuperpowersPage\} \/>/);
  });
});

describe("Superpowers · moldura isolada e cabeçalhos", () => {
  // O Cloudflare Pages redireciona /superpowers/frame.html (308) para a URL limpa
  // /superpowers/frame; o iframe só renderiza se o destino também puder ser enquadrado.
  for (const framePath of ["/superpowers/frame.html", "/superpowers/frame"]) it(`a moldura (${framePath}) é enquadrável só pela própria origem e tem CSP restrita`, () => {
    const headers = headersForPath(rules, framePath);
    assert.equal(headers.get("x-frame-options"), "SAMEORIGIN");
    const csp = String(headers.get("content-security-policy"));
    assert.match(csp, /frame-ancestors 'self'/);
    assert.doesNotMatch(csp, /frame-ancestors 'none'/);
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /connect-src 'none'/);
    assert.match(csp, /form-action 'none'/);
    assert.match(csp, /script-src 'unsafe-inline'/);
    assert.doesNotMatch(csp, /unsafe-eval|\*|https?:/);
    assert.equal(headers.get("referrer-policy"), "no-referrer");
  });

  it("o app continua sem enquadramento (regra /* preservada)", () => {
    const headers = headersForPath(rules, "/");
    assert.equal(headers.get("x-frame-options"), "DENY");
    assert.match(String(headers.get("content-security-policy")), /frame-ancestors 'none'/);
  });

  it("o shell declara o mesmo protocolo do cliente", () => {
    const shell = read("client/public/superpowers/frame.html");
    assert.ok(shell.includes(`"${SUPERPOWERS_READY}"`));
    assert.ok(shell.includes(`"${SUPERPOWERS_RENDER}"`));
    assert.match(shell, /event\.source !== window\.parent/);
  });

  it("o service worker não intercepta nem guarda o shell", () => {
    assert.match(read("client/public/sw.js"), /url\.pathname === "\/superpowers\/frame\.html"\) return;/);
    assert.match(read("client/public/sw.js"), /url\.pathname === "\/superpowers\/frame"\) return;/);
  });

  it("parser de _headers: caminhos e remoção com !", () => {
    assert.equal(pathMatches("/*", "/qualquer"), true);
    assert.equal(pathMatches("/assets/*", "/assets/a.js"), true);
    assert.equal(pathMatches("/intake.html", "/intake.html/x"), false);
    const sample = parseHeadersFile("/*\n  X-Frame-Options: DENY\n/x.html\n  ! X-Frame-Options\n  X-Frame-Options: SAMEORIGIN\n");
    assert.equal(headersForPath(sample, "/x.html").get("x-frame-options"), "SAMEORIGIN");
    assert.equal(headersForPath(sample, "/y.html").get("x-frame-options"), "DENY");
  });
});

describe("Superpowers · teclado das abas (WAI-ARIA)", () => {
  it("setas circulam, Home e End vão às pontas, outras teclas são ignoradas", () => {
    assert.equal(nextTabIndex("ArrowRight", 0, 10), 1);
    assert.equal(nextTabIndex("ArrowRight", 9, 10), 0);
    assert.equal(nextTabIndex("ArrowLeft", 0, 10), 9);
    assert.equal(nextTabIndex("Home", 5, 10), 0);
    assert.equal(nextTabIndex("End", 5, 10), 9);
    assert.equal(nextTabIndex("Enter", 5, 10), null);
    assert.equal(nextTabIndex("ArrowRight", 0, 0), null);
  });
});
