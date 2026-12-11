/**
 * Antiabuso dos formulários públicos (falha média de 2026-12-11): agendamento
 * público e cadastro não tinham verificação visível nem teto de tentativas —
 * só falhas de login contavam no bucket. Agora toda tentativa bem-formada
 * conta por IP (HMAC) e acima do teto da janela a resposta é 429.
 *
 * Rodar: node --import tsx --test tests/unit/public-attempt-limit.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { enforcePublicAttemptLimit } from "../../functions/api/auth/_rateLimit";

const SECRET = "segredo-sintetico-de-teste-com-mais-de-32-chars";

function fakeD1() {
  const raw = new DatabaseSync(":memory:");
  const make = (sql: string, binds: unknown[] = []) => ({
    bind: (...args: unknown[]) => make(sql, args),
    async first() {
      return raw.prepare(sql).get(...(binds as never[])) ?? null;
    },
    async run() {
      const result = raw.prepare(sql).run(...(binds as never[]));
      return { meta: { changes: Number(result.changes) } };
    },
  });
  return {
    prepare: (sql: string) => make(sql),
    async batch(statements: Array<{ run: () => Promise<unknown> }>) {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      return results;
    },
  };
}

function request(ip?: string) {
  return new Request("https://neuroped.test/api/public-booking", {
    method: "POST",
    headers: ip ? { "CF-Connecting-IP": ip } : {},
  });
}

test("acima do teto de tentativas por IP, responde 429", async () => {
  const env = { DB: fakeD1() as never };
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const result = await enforcePublicAttemptLimit(
      env,
      request("203.0.113.7"),
      SECRET,
      "public-booking",
      3,
    );
    assert.equal(result, null, `tentativa ${attempt} dentro do teto`);
  }
  const blocked = await enforcePublicAttemptLimit(
    env,
    request("203.0.113.7"),
    SECRET,
    "public-booking",
    3,
  );
  assert.ok(blocked);
  assert.equal(blocked.status, 429);
  const body = (await blocked.json()) as { code?: string };
  assert.equal(body.code, "RATE_LIMITED");
});

test("escopos e IPs diferentes têm buckets separados", async () => {
  const env = { DB: fakeD1() as never };
  for (let attempt = 0; attempt < 3; attempt += 1) {
    await enforcePublicAttemptLimit(env, request("203.0.113.8"), SECRET, "signup", 3);
  }
  assert.equal(
    await enforcePublicAttemptLimit(env, request("203.0.113.8"), SECRET, "public-booking", 3),
    null,
  );
  assert.equal(
    await enforcePublicAttemptLimit(env, request("203.0.113.9"), SECRET, "signup", 3),
    null,
  );
});

test("sem IP do Cloudflare ou sem segredo, o limitador fica inerte", async () => {
  const env = { DB: fakeD1() as never };
  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(
      await enforcePublicAttemptLimit(env, request(), SECRET, "signup", 1),
      null,
    );
    assert.equal(
      await enforcePublicAttemptLimit(env, request("203.0.113.10"), undefined, "signup", 1),
      null,
    );
  }
});
