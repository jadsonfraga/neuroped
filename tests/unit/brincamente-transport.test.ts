import assert from "node:assert/strict";
import test from "node:test";
import { onRequest } from "../../functions/api/_middleware";

function pipe(path: string, method: string, flag?: string, family = false) {
  return onRequest({
    request: new Request("https://neuroped.test" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "CF-Connecting-IP": "203.0.113.77",
        ...(family ? { Authorization: "Family sessao-sintetica" } : {}),
      },
      ...(method === "GET" ? {} : {body:"{}"}),
    }),
    env: {
      DB: { prepare() { throw Error("A seleção do transporte não autentica a sessão familiar"); } },
      NEUROPED_JWT_SECRET: "synthetic-brincamente-middleware-secret-only",
      BRINCAMENTE_ENABLED: flag,
    },
    next: async () => new Response("handler ainda deve autenticar e validar a sessão", {status: 202}),
    data: {}, waitUntil() {},
  } as never);
}

test("BrincaMente só encaminha métodos da família e login/área/saída com flag exata", async () => {
  for (const flag of [undefined, "", "false", "TRUE"]) {
    assert.equal((await pipe("/api/public-brincamente", "GET", flag, true)).status, 401);
    assert.equal((await pipe("/api/public-family-access?view=login", "POST", flag)).status, 401);
  }
  for (const [path, method, family] of [
    ["/api/public-family-access?view=login", "POST", false],
    ["/api/public-family-access", "POST", false],
    ["/api/public-family-access?view=area", "GET", true],
    ["/api/public-family-access?view=logout", "POST", true],
    ["/api/public-brincamente", "GET", true],
    ["/api/public-brincamente", "POST", true],
  ] as const) assert.equal((await pipe(path, method, "true", family)).status, 202, path);
  for (const [path, method, family] of [
    ["/api/public-family-access?view=messages", "POST", true],
    ["/api/public-family-access?view=area", "POST", true],
    ["/api/public-brincamente", "GET", false],
    ["/api/public-brincamente", "DELETE", true],
    ["/api/live/brincamente", "GET", true],
  ] as const) assert.equal((await pipe(path, method, "true", family)).status, 401, path);
});
