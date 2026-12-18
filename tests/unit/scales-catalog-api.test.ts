// GET /api/scales/catalog: só responde com sessão (curadoria de 15/12/2026).
import assert from "node:assert/strict";
import { onRequestGet } from "../../functions/api/scales/catalog";

type Ctx = Parameters<typeof onRequestGet>[0];
const call = (data: unknown) =>
  onRequestGet({ data, request: new Request("https://exemplo.invalido/api/scales/catalog") } as unknown as Ctx);

const anonymous = await call({});
assert.equal(anonymous.status, 401, "sem sessão: 401");
assert.doesNotMatch(await anonymous.text(), /escalas/, "a resposta 401 não carrega o catálogo");

const noData = await call(undefined);
assert.equal(noData.status, 401, "middleware sem autenticação (ex.: sem banco): 401, fail-closed");

const professional = await call({ authUser: { id: "usuario-sintetico", role: "professional" } });
assert.equal(professional.status, 200);
assert.match(professional.headers.get("Cache-Control") ?? "", /no-store/);
const body = (await professional.json()) as { escalas?: unknown[] };
assert.ok((body.escalas?.length ?? 0) >= 100, "catálogo completo para sessão válida");

const visitor = await call({ authUser: { id: "visitante-sintetico", role: "visitor" } });
assert.equal(visitor.status, 200, "o visitante das escalas também lê");

console.log("✓ /api/scales/catalog: 401 sem sessão, catálogo completo com sessão");
