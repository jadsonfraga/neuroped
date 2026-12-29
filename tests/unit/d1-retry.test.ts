import assert from "node:assert/strict";
import test from "node:test";
import { D1_RETRY_DELAYS_MS, retryIdempotentD1 } from "../../functions/api/_d1Retry";
import { ensureOperationsSchema } from "../../functions/api/operations/_core";
import { ensureOperationsHardeningSchema } from "../../functions/api/operations/_access";
import { onRequestGet } from "../../functions/api/public-booking";

const outage = () => new Error("D1_ERROR: Currently processing a long-running import.");

test("espera a migração passar e devolve o resultado", async () => {
  const waits: number[] = [];
  let calls = 0;
  const value = await retryIdempotentD1(async () => {
    if (++calls < 3) throw outage();
    return "ok";
  }, async (ms) => { waits.push(ms); });
  assert.equal(value, "ok");
  assert.deepEqual(waits, D1_RETRY_DELAYS_MS.slice(0, 2));
});

test("indisponibilidade persistente continua sendo erro, com número limitado de tentativas", async () => {
  let calls = 0;
  await assert.rejects(retryIdempotentD1(async () => { calls++; throw outage(); }, async () => {}), /long-running import/);
  assert.equal(calls, D1_RETRY_DELAYS_MS.length + 1);
});

test("erro permanente não é repetido", async () => {
  for (const message of ["D1_ERROR: no such table: users: SQLITE_ERROR", "UNIQUE constraint failed", "OPERATIONAL_CRYPTO_NOT_CONFIGURED"]) {
    let calls = 0;
    await assert.rejects(retryIdempotentD1(async () => { calls++; throw new Error(message); }, async () => {}));
    assert.equal(calls, 1, message);
  }
});

/** Banco sintético: as primeiras `failures` operações falham como durante a migração. */
function flakyDb(failures: number) {
  let left = failures;
  const attempt = <T>(value: T) => async () => { if (left-- > 0) throw outage(); return value; };
  const statement = { bind: () => statement, all: attempt({ results: [] }), first: attempt(null) };
  return { prepare: () => statement, batch: () => attempt([])() } as unknown as D1Database;
}

test("a estrutura da agenda sobrevive a uma falha passageira do banco", async () => {
  await ensureOperationsSchema(flakyDb(1));
  await ensureOperationsHardeningSchema(flakyDb(1));
});

test("vitrine pública responde 200 quando o banco falha por um instante (regressão do HTTP 500 de 28/12/2026)", async () => {
  const response = await onRequestGet({
    env: { DB: flakyDb(1) },
    request: new Request("https://example.test/api/public-booking?action=providers&clinic=sintetica"),
  } as unknown as Parameters<typeof onRequestGet>[0]);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { providers: [] });
});
