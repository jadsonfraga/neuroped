import assert from "node:assert/strict";
import test from "node:test";
import { prepareAmandaPlan, swapAmandaStage, amandaSwaps } from "../../client/src/features/amanda/plan";
import { snapshotAmandaProtocol } from "../../client/src/features/amanda/protocolSnapshot";

test("snapshot identifica exatamente os cartões aplicados, sem dados da criança", async () => {
  const plan = prepareAmandaPlan("48").plan;
  assert.ok(plan);
  const snapshot = await snapshotAmandaProtocol(plan);
  assert.equal(snapshot.months, 48);
  assert.equal(snapshot.stations.length, plan.steps.length);
  assert.deepEqual(snapshot.stations.map(s => s.id), plan.steps.map(s => s.id));
  assert.match(snapshot.sha256, /^[a-f0-9]{64}$/);
  assert.ok(!JSON.stringify(snapshot).includes("patientId"));
  assert.equal((await snapshotAmandaProtocol(plan)).sha256, snapshot.sha256);
});

test("trocar uma atividade altera o SHA sem trocar idade, rota ou IDs", async () => {
  const plan = prepareAmandaPlan("48").plan;
  assert.ok(plan);
  const swap = amandaSwaps(plan)[0];
  assert.ok(swap);
  const changed = swapAmandaStage(plan, swap.slot, swap.alternative.title);
  const before = await snapshotAmandaProtocol(plan);
  const after = await snapshotAmandaProtocol(changed);
  assert.equal(before.months, after.months);
  assert.equal(before.band, after.band);
  assert.deepEqual(before.stations.map(s => s.id), after.stations.map(s => s.id));
  assert.notEqual(before.sha256, after.sha256);
});
