import assert from "node:assert/strict";
import test from "node:test";
import { fixture, ALFA } from "./_multiclinic-fixture";
import { onRequestPost } from "../../functions/api/live/patients/index";

test("falha de gravação clínica não imprime dado sintético do erro do banco", async () => {
  const f = await fixture();
  const privateMarker = "PRIVATE_CHILD_NAME_IN_DATABASE_ERROR";
  const originalDb = f.env.DB;
  const originalError = console.error;
  const logged: string[] = [];
  try {
    f.env.DB = {
      prepare: originalDb.prepare.bind(originalDb),
      async batch() { throw new Error(privateMarker); },
    } as unknown as D1Database;
    console.error = (...parts: unknown[]) => logged.push(parts.map(String).join(" "));
    const response = await f.call("prof-a", onRequestPost as never,
      "/api/live/patients", "POST", { clinicId: ALFA, name: "Criança fictícia" }, ALFA);
    assert.equal(response.status, 500);
    assert.equal((await response.json() as { code: string }).code, "DB_ERROR");
    assert.ok(logged.some(line => line.includes("live.patients.POST")), "falha mantém marcador operacional");
    assert.doesNotMatch(logged.join("\n"), /PRIVATE_CHILD_NAME_IN_DATABASE_ERROR/);
  } finally {
    console.error = originalError;
    f.env.DB = originalDb;
    f.raw.close();
  }
});
