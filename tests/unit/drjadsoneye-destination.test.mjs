// Destination health contract for the external DrJadsoneye application.
//
// The previous CI smoke fetched only the landing page (`/`). A republish that
// kept the landing alive but broke the clinical flow routes (or the JS bundle
// the landing references) would still pass it. These tests pin the stronger
// contract: landing + referenced bundle + every flow route must respond.
// HTTP availability only — this never validates camera use or clinical accuracy.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import {
  DRJADSONEYE_FLOW_ROUTES,
  extractBundlePath,
  verifyDrJadsoneyeDestination,
} from "../../scripts/drjadsoneye-destination-smoke.mjs";

const HEALTHY_HTML = `<!doctype html><html><head><title>Dr. Jadson Eye</title></head><body><div id="root"></div><script type="module" src="/assets/index-fixture.js"></script></body></html>`;

function startFixture({ brokenRoutes = new Set(), brokenBundle = false, emptyLanding = false } = {}) {
  const server = createServer((request, response) => {
    const url = new URL(request.url, "http://fixture.local");
    if (url.pathname === "/assets/index-fixture.js") {
      if (brokenBundle) {
        response.writeHead(404, { "content-type": "text/plain" });
        response.end("not found");
        return;
      }
      response.writeHead(200, { "content-type": "text/javascript" });
      response.end("console.log('fixture bundle');");
      return;
    }
    if (brokenRoutes.has(url.pathname)) {
      response.writeHead(404, { "content-type": "text/html" });
      response.end("<html>not found</html>");
      return;
    }
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(emptyLanding && url.pathname === "/" ? "" : HEALTHY_HTML);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test("the flow route list covers every step of the published assessment", () => {
  assert.deepEqual(DRJADSONEYE_FLOW_ROUTES, [
    "/avaliacao/identificacao",
    "/avaliacao/qualidade-tecnica",
    "/avaliacao/calibracao",
    "/avaliacao/trials",
    "/avaliacao/relatorio",
  ]);
});

test("extractBundlePath finds the module bundle referenced by the landing HTML", () => {
  assert.equal(extractBundlePath(HEALTHY_HTML), "/assets/index-fixture.js");
  assert.equal(extractBundlePath("<html><body>sem bundle</body></html>"), null);
});

test("a healthy destination passes: landing, bundle and every flow route", async (t) => {
  const { server, baseUrl } = await startFixture();
  t.after(() => server.close());
  const result = await verifyDrJadsoneyeDestination(baseUrl);
  assert.equal(result.ok, true, JSON.stringify(result.checks));
  assert.ok(result.checks.every((check) => check.ok));
});

test("a dead flow route fails the verification the old landing-only smoke accepted", async (t) => {
  const { server, baseUrl } = await startFixture({
    brokenRoutes: new Set(["/avaliacao/relatorio"]),
  });
  t.after(() => server.close());

  // The previous smoke's whole contract: landing responds 200 with HTML.
  const landing = await fetch(`${baseUrl}/`);
  assert.equal(landing.status, 200);
  assert.match(landing.headers.get("content-type") ?? "", /text\/html/i);
  assert.ok((await landing.text()).trim().length > 0);

  const result = await verifyDrJadsoneyeDestination(baseUrl);
  assert.equal(result.ok, false, "the flow must be considered down when /avaliacao/relatorio is down");
  const failed = result.checks.filter((check) => !check.ok);
  assert.deepEqual(failed.map((check) => check.name), ["route:/avaliacao/relatorio"]);
});

test("a landing whose referenced bundle is missing fails the verification", async (t) => {
  const { server, baseUrl } = await startFixture({ brokenBundle: true });
  t.after(() => server.close());
  const result = await verifyDrJadsoneyeDestination(baseUrl);
  assert.equal(result.ok, false);
  assert.ok(result.checks.some((check) => check.name === "bundle" && !check.ok));
});

test("an empty landing body fails the verification", async (t) => {
  const { server, baseUrl } = await startFixture({ emptyLanding: true });
  t.after(() => server.close());
  const result = await verifyDrJadsoneyeDestination(baseUrl);
  assert.equal(result.ok, false);
  assert.ok(result.checks.some((check) => check.name === "landing" && !check.ok));
});
