import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet as publicHealth } from "../../functions/api/health";
import { onRequestGet as healthDetail } from "../../functions/api/admin/health-detail";
import { buildExpressHealth } from "../../server/lib/healthContract.ts";

// Caracterização da superfície pública de GET /api/health (A/I):
// consumidores provados fora do repo (workflows que o GitHub App não pode
// editar) leem status/database/authentication e readiness.* inteiro
// (clinical-lgpd-readiness-audit, deploy-cloudflare). Esses campos NÃO podem
// sair nesta etapa. Todo o resto (service/version/environment/timestamp/
// escuta/semanticSearch) não tem consumidor público provado e só pode ser
// lido no detalhe autenticado admin/sentinela técnica.
const secret = crypto.randomUUID() + crypto.randomUUID();

function db() {
  return {
    prepare(sql: string) {
      return {
        async first() {
          if (sql.includes("pragma_table_info('users')")) return { present: 5 };
          if (sql.includes("type = 'trigger'")) return { present: 7 };
          return { present: 1 };
        },
      };
    },
  };
}

const env = {
  ENVIRONMENT: "production",
  DB: db(),
  NEUROPED_JWT_SECRET: secret,
  NEUROPED_E2E_EMAIL: "sentinela@example.test",
  CLINICAL_LIVE_ENABLED: "true",
  ESCUTA_ENABLED: "true",
};

const user = (email: string, role: string) => ({
  id: "u-test", name: "Teste", email, role, mustChangePassword: false,
});

test("public health keeps every field with a proven external consumer", async () => {
  const response = await publicHealth({ env } as never);
  assert.equal(response.status, 200);
  const body = await response.json() as Record<string, any>;
  assert.equal(body.status, "ok");
  assert.equal(body.database, "ok");
  assert.deepEqual(body.authentication, { required: true, configured: true });
  // Lidos por workflows (clinical-lgpd-readiness-audit / deploy-cloudflare)
  // e scripts de smoke: remover quebraria CI que não podemos editar.
  assert.equal(body.readiness.coreReady, true);
  assert.equal(typeof body.readiness.clinicalCryptoConfigured, "boolean");
  assert.equal(typeof body.readiness.lgpdSchemaReady, "boolean");
  assert.equal(typeof body.readiness.lgpdExport.configured, "boolean");
  assert.equal(typeof body.readiness.lgpdExport.storageBindingPresent, "boolean");
  assert.equal(typeof body.readiness.lgpdExport.executionVerified, "boolean");
  assert.ok(Array.isArray(body.readiness.blockers));
});

test("public health no longer exposes stack/version/environment/escuta/semanticSearch", async () => {
  const response = await publicHealth({ env } as never);
  const body = await response.json() as Record<string, unknown>;
  assert.deepEqual(
    Object.keys(body).sort(),
    ["authentication", "database", "readiness", "status"],
  );
  const serialized = JSON.stringify(body);
  for (const leaked of ["neuroped-edj-api", "cloudflare-pages", "nativeAiBinding", "Vectorize"]) {
    assert.equal(serialized.includes(leaked), false, leaked);
  }
});

test("health detail is admin or reserved technical sentinel only (negative matrix)", async () => {
  const unauthenticated = await healthDetail({ env, data: {} } as never);
  assert.equal(unauthenticated.status, 401);

  for (const denied of [
    user("medico@example.test", "professional"),
    user("reader@example.test", "reader"),
    user("recepcao@example.test", "operator"),
    // Sentinela só vale com papel reader (mesma regra do diagnóstico de cripto).
    user("sentinela@example.test", "professional"),
  ]) {
    const response = await healthDetail({ env, data: { authUser: denied } } as never);
    assert.equal(response.status, 403, denied.role);
    assert.equal((await response.text()).includes("escuta"), false);
  }

  for (const allowed of [
    user("admin@example.test", "admin"),
    user("sentinela@example.test", "reader"),
  ]) {
    const response = await healthDetail({ env, data: { authUser: allowed } } as never);
    assert.equal(response.status, 200, allowed.role);
    assert.equal(response.headers.get("Cache-Control"), "no-store");
    const body = await response.json() as Record<string, any>;
    assert.equal(body.service, "neuroped-edj-api");
    assert.equal(typeof body.version, "string");
    assert.equal(body.environment, "cloudflare-pages");
    assert.ok(Number.isFinite(Date.parse(body.timestamp)));
    assert.equal(body.escuta.enabled, true);
    assert.equal(body.escuta.configured, false);
    assert.equal(body.semanticSearch.status, "not_configured");
    assert.equal(body.readiness.coreReady, true);
  }
});

test("express health exposes only the client contract", () => {
  const body = buildExpressHealth(
    { NEUROPED_JWT_SECRET: secret, STORAGE_PROVIDER: "fixture-provider" },
    new Date("2026-12-11T00:00:00.000Z"),
  ) as Record<string, unknown>;
  assert.deepEqual(
    Object.keys(body).sort(),
    ["authentication", "database", "status"],
  );
  assert.equal(JSON.stringify(body).includes("fixture-provider"), false);
});
