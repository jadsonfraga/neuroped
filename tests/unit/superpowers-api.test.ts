import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { onRequestGet } from "../../functions/api/superpowers/[id]";
import { SUPERPOWERS_ROLES, canReadSuperpowers } from "../../functions/api/superpowers/_access";
import { SUPERPOWERS_DOCS } from "../../functions/api/superpowers/_content.generated";

type Ctx = Parameters<NonNullable<typeof onRequestGet>>[0];

function ctx(id: string, role?: string): Ctx {
  const data = role ? { authUser: { id: "user-sintetico", role, email: "sintetico@example.test" } } : {};
  return { params: { id }, data, request: new Request("https://example.test/api/superpowers/x") } as unknown as Ctx;
}

const digestOf = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

async function call(id: string, role?: string) {
  const response = await onRequestGet(ctx(id, role) as never);
  const body = (await response.json()) as Record<string, unknown>;
  return { status: response.status, headers: response.headers, body };
}

describe("API /api/superpowers/:id", () => {
  it("papéis permitidos: admin e profissional; operador fica de fora por decisão explícita", () => {
    assert.deepEqual([...SUPERPOWERS_ROLES].sort(), ["admin", "professional"]);
    for (const role of ["operator", "reader", "visitor", "", "root"]) assert.equal(canReadSuperpowers(role), false, role);
  });

  it("sem usuário autenticado: 401 e nenhum HTML", async () => {
    const result = await call("circuito-visual-2-a-6");
    assert.equal(result.status, 401);
    assert.equal(result.body.code, "UNAUTHENTICATED");
    assert.equal("html" in result.body, false);
  });

  it("operator é barrado com 403, sem liberação automática", async () => {
    const result = await call("circuito-visual-2-a-6", "operator");
    assert.equal(result.status, 403);
    assert.equal("html" in result.body, false);
  });

  it("reader é barrado com 403 e nenhum HTML", async () => {
    const result = await call("circuito-visual-2-a-6", "reader");
    assert.equal(result.status, 403);
    assert.equal(result.body.code, "FORBIDDEN");
    assert.equal("html" in result.body, false);
  });

  it("visitor nunca recebe roteiro", async () => {
    const result = await call("circuito-visual-2-a-6", "visitor");
    assert.notEqual(result.status, 200);
    assert.equal("html" in result.body, false);
  });

  for (const role of ["professional", "admin"]) {
    it(`${role}: recebe o roteiro com título, sha256 e sem cache`, async () => {
      const result = await call("circuito-visual-2-a-6", role);
      assert.equal(result.status, 200);
      assert.equal(result.headers.get("Cache-Control"), "no-store");
      assert.match(String(result.body.html), /^\s*<!doctype html>/i);
      assert.equal(result.body.sha256, digestOf(SUPERPOWERS_DOCS["circuito-visual-2-a-6"].html));
      assert.equal(result.body.title, SUPERPOWERS_DOCS["circuito-visual-2-a-6"].title);
    });
  }

  it("todos os dez ids respondem 200 para profissional com o HTML gerado", async () => {
    for (const id of Object.keys(SUPERPOWERS_DOCS)) {
      const result = await call(id, "professional");
      assert.equal(result.status, 200, id);
      assert.equal(result.body.html, SUPERPOWERS_DOCS[id].html, id);
      assert.equal(result.body.sha256, digestOf(SUPERPOWERS_DOCS[id].html), id);
    }
    assert.equal(Object.keys(SUPERPOWERS_DOCS).length, 10);
  });

  it("ids desconhecidos, de protótipo ou com travessia: 404", async () => {
    for (const id of ["nao-existe", "__proto__", "constructor", "toString", "../x"]) {
      const result = await call(id, "professional");
      assert.equal(result.status, 404, id);
      assert.equal("html" in result.body, false, id);
    }
  });
});
