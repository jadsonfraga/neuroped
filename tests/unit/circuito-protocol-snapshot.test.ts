import assert from "node:assert/strict";
import test from "node:test";
import { applySubstitution, buildRoute } from "../../client/src/features/amanda/circuito60";
import { snapshotCircuitoProtocol } from "../../client/src/features/amanda/protocolSnapshot";

test("protocolo identifica os cartões exatos do circuito sem dados da criança", async () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const snapshot = await snapshotCircuitoProtocol(route);
  assert.equal(snapshot.months, 48);
  assert.deepEqual(snapshot.stations.map(item => item.id), route.stations.map(item => item.id));
  assert.match(snapshot.sha256, /^[a-f0-9]{64}$/);
  assert.equal((await snapshotCircuitoProtocol(route)).sha256, snapshot.sha256);
  assert.ok(!JSON.stringify(snapshot).includes("patientId"));
});

test("substituição de uma etapa altera a versão exata do circuito", async () => {
  const route = buildRoute({ months: 48 });
  assert.ok(route);
  const alternative = route.substitutions[0];
  assert.ok(alternative);
  const changed = applySubstitution(route, alternative.slot);
  assert.notEqual((await snapshotCircuitoProtocol(route)).sha256, (await snapshotCircuitoProtocol(changed)).sha256);
});
