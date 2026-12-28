import assert from "node:assert/strict";
import { onRequest } from "../../functions/api/live/_middleware";
import { fixture, ALFA, BETA } from "./_multiclinic-fixture";

// Mesmo contrato de scripts/ops/lgpd-production-smoke.mjs. O middleware
// precisa negar a clínica externa antes de criar qualquer job de exportação.
const f = await fixture();
try {
  for (const [user, tenant] of [["owner-a", BETA], ["owner-b", ALFA], ["owner-a", "ausente"]]) {
    const response = await onRequest({
      env: f.env,
      data: { authUser: { id: user, email: user + "@example.test", role: "professional" } },
      request: new Request("https://test.invalid/api/live/governance/run-export", {
        method: "POST",
        headers: { "X-Tenant-Id": tenant },
        body: JSON.stringify({ clinicId: tenant, requestId: "sintetico" }),
      }),
      next: () => assert.fail("não pode chegar ao executor"),
    } as never);
    assert.equal(response.status, 403);
    assert.equal((await response.json() as {code:string}).code, "FORBIDDEN");
    assert.equal(response.headers.get("Cache-Control"), "no-store");
  }
} finally {
  f.raw.close();
}
