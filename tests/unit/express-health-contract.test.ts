import assert from "node:assert/strict";
import { buildExpressHealth } from "../../server/lib/healthContract.ts";

const configuredSecretFixture = "fixture-only".padEnd(64, "x");
const shortSecretFixture = "short";

const unconfigured = buildExpressHealth({});
assert.deepEqual(unconfigured.authentication, {
  required: true,
  configured: false,
});
assert.deepEqual(Object.keys(unconfigured).sort(), ["authentication", "database", "status"]);

const configured = buildExpressHealth({
  NEUROPED_JWT_SECRET: configuredSecretFixture,
});
assert.deepEqual(configured.authentication, {
  required: true,
  configured: true,
});
assert.equal(configured.database, "sqlite");

const tooShort = buildExpressHealth({ NEUROPED_JWT_SECRET: shortSecretFixture });
assert.equal(tooShort.authentication.configured, false);

console.log("✓ health Express exige autenticação remota e sinaliza configuração JWT");
