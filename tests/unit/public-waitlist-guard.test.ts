/**
 * Pedido de contato / lista de espera pública (etapas A e B da virada):
 *  - clique duplo, recarga ou reenvio do MESMO pedido (mesmo serviço, mesma
 *    criança, mesmo contato) enquanto o primeiro está em aberto não cria uma
 *    segunda linha: responde exatamente como um pedido novo (201, sem código)
 *    e nada novo é gravado — assim ninguém descobre se outra família já pediu;
 *  - pedido encerrado pela recepção libera um novo pedido;
 *  - teto por origem (CF-Connecting-IP, gravado só como HMAC): 5 pedidos novos
 *    por hora; o 6.º recebe 429 WAITLIST_RATE_LIMITED sem gravar nada;
 *  - a trava guarda só hashes, nunca telefone, e-mail, nome ou IP em claro;
 *  - lista de espera nunca reserva horário (nenhuma consulta criada).
 *
 * Rodar: node --import tsx tests/unit/public-waitlist-guard.test.ts
 * Só dados fictícios.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import { onRequest as opsMiddleware } from "../../functions/api/operations/_middleware";
import { onRequestGet as opsGet, onRequestPost as opsPost } from "../../functions/api/operations/index";
import { onRequestPost as publicPost } from "../../functions/api/public-booking";

const OPERATIONAL_KEY = "chave-operacional-de-teste-com-32-caracteres!!";
const raw = new DatabaseSync(":memory:");
raw.exec("PRAGMA foreign_keys = OFF;");
raw.exec(readFileSync("db/schema.d1.sql", "utf8"));
for (const nome of readdirSync("db/migrations").filter((f) => f.endsWith(".sql")).sort()) {
  try {
    raw.exec(readFileSync(`db/migrations/${nome}`, "utf8"));
  } catch (erro) {
    assert.match(String(erro), /duplicate column name/i, `migração ${nome}: ${String(erro)}`);
  }
}
raw.exec("PRAGMA foreign_keys = ON;");
const db = {
  prepare(sql: string) {
    const make = (args: unknown[]) => ({
      async first<T>() { return (raw.prepare(sql).get(...(args as never[])) as T | undefined) ?? null; },
      async run() { const info = raw.prepare(sql).run(...(args as never[])); return { meta: { changes: Number(info.changes) } }; },
      async all<T>() { return { results: raw.prepare(sql).all(...(args as never[])) as T[] }; },
    });
    return { bind: (...args: unknown[]) => make(args), ...make([]) };
  },
  async batch(statements: Array<{ run(): Promise<unknown> }>) {
    raw.exec("SAVEPOINT b");
    try {
      const results = [];
      for (const statement of statements) results.push(await statement.run());
      raw.exec("RELEASE b");
      return results;
    } catch (error) {
      raw.exec("ROLLBACK TO b; RELEASE b");
      throw error;
    }
  },
} as unknown as D1Database;

const receptionEnv = () => ({ DB: db, OPERATIONAL_DATA_KEY: OPERATIONAL_KEY });

const now = () => new Date().toISOString();
raw.prepare(`INSERT INTO users (id,name,email,role,is_active,created_at,updated_at) VALUES ('prof-a','Profissional Alfa','prof-a@example.test','professional',1,?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinics (id,slug,name,status,created_by_user_id,created_at,updated_at) VALUES ('clinic-alfa','clinica-alfa','Clínica Alfa','active','prof-a',?,?)`).run(now(), now());
raw.prepare(`INSERT INTO clinic_memberships (clinic_id,user_id,role,active,created_at,updated_at) VALUES ('clinic-alfa','prof-a','owner',1,?,?)`).run(now(), now());

async function prof(body: Record<string, unknown>) {
  const context = {
    request: new Request("https://neuroped.test/api/operations", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }),
    env: receptionEnv(),
    data: { authUser: { id: "prof-a", email: "prof-a@example.test", name: "prof-a", role: "professional", mustChangePassword: false } },
  } as any;
  context.next = async () => opsPost(context);
  const response = await opsMiddleware(context);
  return { status: response.status, body: await response.json() as any };
}
void opsGet;

assert.equal((await prof({ action: "upsert_profile", displayName: "Dra. Alfa", specialty: "Neuropediatria", slug: "dra-alfa", timezone: "America/Recife", bookingEnabled: true })).status, 200);
assert.equal((await prof({ action: "create_service", name: "Consulta", durationMinutes: 60, priceCents: 0 })).status, 200);
const serviceId = (raw.prepare(`SELECT id FROM booking_services`).get() as { id: string }).id;
const D = new Date(Date.now() + 15 * 864e5).toISOString().slice(0, 10);
const count = (table: string) => (raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
const openRows = () => (raw.prepare(`SELECT COUNT(*) AS n FROM waitlist_entries WHERE status IN ('waiting','offered')`).get() as { n: number }).n;

async function ask(contact: Record<string, unknown>, ip?: string) {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (ip) headers["CF-Connecting-IP"] = ip;
  const response = await publicPost({
    request: new Request("https://neuroped.test/api/public-booking", {
      method: "POST", headers,
      body: JSON.stringify({ action: "waitlist", provider: "dra-alfa", clinic: "clinica-alfa", serviceId, preferredDate: D, privacyAccepted: true, ...contact }),
    }),
    env: receptionEnv(),
  } as never);
  return { status: response.status, body: await response.json() as any };
}
const familia = (n: number) => ({
  guardianName: `Responsável Fictício ${n}`,
  guardianPhone: `(87) 9 9000-${String(1000 + n).slice(-4)}`,
  guardianEmail: `familia${n}@example.test`,
  patientName: `Criança Fictícia ${n}`,
});

// 1. Clique duplo / reenvio do mesmo pedido: uma linha só.
const appointmentsBefore = count("appointments");
{
  const first = await ask(familia(1));
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.deepEqual(first.body, { ok: true, status: "waiting" }, "pedido novo não devolve código nem identificador");
  const rowsAfterFirst = openRows();
  const again = await ask(familia(1));
  assert.equal(again.status, 201, `reenvio idêntico: ${JSON.stringify(again.body)}`);
  assert.deepEqual(again.body, first.body, "reenvio responde igual ao pedido novo: não revela que o pedido já existia");
  assert.equal(openRows(), rowsAfterFirst, "reenvio não grava segunda linha");
  // Mesma família digitada com variação de caixa, espaços e máscara do telefone.
  const variant = await ask({
    ...familia(1),
    patientName: "  criança   FICTÍCIA 1 ",
    guardianPhone: "+55 87 99000-1001",
  });
  assert.equal(variant.status, 201, `variação de digitação: ${JSON.stringify(variant.body)}`);
  assert.deepEqual(variant.body, first.body);
  assert.equal(openRows(), rowsAfterFirst, "variação de digitação é o mesmo pedido");
  const parallel = await Promise.all([ask(familia(2)), ask(familia(2))]);
  assert.deepEqual(parallel.map((r) => r.status), [201, 201], "envio simultâneo: as duas respostas iguais");
  assert.deepEqual(parallel[0].body, parallel[1].body);
  assert.equal(openRows(), 2, "famílias 1 e 2: exatamente uma linha cada");
  assert.equal(count("public_booking_consent_evidence"), 2, "evidência de aceite só da linha gravada");
}

// 2. Outra criança do mesmo responsável é outro pedido.
{
  const sibling = await ask({ ...familia(1), patientName: "Irmã Fictícia 1" });
  assert.equal(sibling.status, 201, JSON.stringify(sibling.body));
  assert.equal(openRows(), 3);
}

// 3. Pedido encerrado pela recepção libera um novo pedido.
{
  const id = (raw.prepare(`SELECT id FROM waitlist_entries ORDER BY created_at, id LIMIT 1`).get() as { id: string }).id;
  const closed = await prof({ action: "waitlist_status", id, status: "closed" });
  assert.equal(closed.status, 200, JSON.stringify(closed.body));
  const reopened = await ask(familia(1));
  assert.equal(reopened.status, 201, `após encerramento: ${JSON.stringify(reopened.body)}`);
}

// 4. Teto por origem: 5 pedidos novos por hora por IP; o 6.º é recusado sem gravar.
{
  const ip = "203.0.113.7";
  for (let n = 10; n < 15; n += 1) {
    const ok = await ask(familia(n), ip);
    assert.equal(ok.status, 201, `pedido ${n}: ${JSON.stringify(ok.body)}`);
  }
  const before = count("waitlist_entries");
  const blocked = await ask(familia(15), ip);
  assert.equal(blocked.status, 429, JSON.stringify(blocked.body));
  assert.equal(blocked.body.code, "WAITLIST_RATE_LIMITED");
  assert.match(blocked.body.error, /recepção/);
  assert.equal(count("waitlist_entries"), before, "recusado por teto não grava nada");
  // Reenvio idêntico de um pedido já aberto continua aceito sem gravar, não 429.
  const beforeRepeat = count("waitlist_entries");
  const repeat = await ask(familia(12), ip);
  assert.equal(repeat.status, 201);
  assert.deepEqual(repeat.body, { ok: true, status: "waiting" });
  assert.equal(count("waitlist_entries"), beforeRepeat, "reenvio não grava");
  // Outra origem segue livre.
  const other = await ask(familia(15), "198.51.100.9");
  assert.equal(other.status, 201, JSON.stringify(other.body));
}

// 5. A trava guarda só hashes.
{
  const rows = raw.prepare(`SELECT * FROM public_waitlist_guard`).all() as Record<string, unknown>[];
  assert.ok(rows.length > 0, "trava persistida");
  // key_hash é HMAC-SHA-256 em hex e waitlist_id é `wait-<uuid>`: ambos podem
  // conter "9000" por acaso (≈1 em 60 execuções reprovava sem vazamento algum).
  // Prova estrutural nessas colunas; busca de texto em claro no restante.
  for (const row of rows) {
    assert.match(String(row.key_hash), /^[0-9a-f]{64}$/, "key_hash é só HMAC-SHA-256 em hex");
    assert.ok(
      row.waitlist_id === null || /^wait-[0-9a-f-]{36}$/.test(String(row.waitlist_id)),
      `waitlist_id é só o identificador interno (${String(row.waitlist_id)})`,
    );
  }
  const dump = JSON.stringify(rows.map(({ key_hash: _hash, waitlist_id: _id, ...rest }) => rest));
  for (const leaked of ["9000", "example.test", "Fictíci", "Responsável", "203.0.113.7", "198.51.100.9"]) {
    assert.ok(!dump.includes(leaked), `trava não guarda dado em claro (${leaked})`);
  }
  assert.deepEqual(
    Object.keys(rows[0]).sort(),
    ["created_at", "key_hash", "kind", "waitlist_id"],
    "nenhuma coluna nova pode carregar dado sem passar por esta checagem",
  );
}

// 6. Lista de espera nunca reserva horário.
assert.equal(count("appointments"), appointmentsBefore, "nenhuma consulta criada pelo público");

console.log("public-waitlist-guard: reenvio e clique duplo sem segunda linha; pedido encerrado libera novo; teto de 5/h por origem (429 sem gravar); trava só com hashes; nenhuma consulta criada OK");
