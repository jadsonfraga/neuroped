import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../../functions/api/_middleware";

// Unit contract: Request objects are passed directly to Pages middleware.
// No listener, network, deployment, database or credential participates.
test("existing in-process middleware allowance and backoff reset are preserved", async ctx => {
  const now = Date.UTC(2026, 11, 4, 20);
  const clock = ctx.mock.method(Date, "now", () => now);
  let accepted = 0;
  const invoke = () => onRequest({
    request: new Request("https://followup-fixture.invalid/api/health", {
      headers: { "CF-Connecting-IP": "192.0.2.141" },
    }),
    env: {},
    next: async () => { accepted++; return new Response(null, { status: 204 }); },
    data: {},
  } as never);
  for (let i = 0; i < 60; i++) assert.equal((await invoke()).status, 204);
  const refused = await invoke();
  assert.equal(refused.status, 429);
  assert.equal(await refused.text().then(value => JSON.parse(value).code), "RATE_LIMIT_EXCEEDED");
  assert.equal(refused.headers.get("Retry-After"), "60");
  assert.equal(accepted, 60);
  clock.mock.mockImplementation(() => now + 60_001);
  assert.equal((await invoke()).status, 204);
  assert.equal(accepted, 61);
});
