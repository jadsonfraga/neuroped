import { test } from "node:test";
import assert from "node:assert/strict";
import { direct5Bank, tasksForDirect5Age, pendingDirect5Tasks, direct5Stations, canRecord, direct5Rows, outcomes, accessOptions, modalities } from "../../client/src/features/direct5/bank";
test("faixas contíguas, dois itens por domínio, identificadores estáveis", () => {
  assert.equal(direct5Bank.length, 40);
  assert.equal(new Set(direct5Bank.map(task => task.id)).size, 40);
  for (let months = 24; months <= 71; months++) {
    const tasks = tasksForDirect5Age(months);
    assert.equal(tasks.length, 10);
    assert.equal(new Set(tasks.map(task => task.domain)).size, 5);
    for (const domain of new Set(tasks.map(task => task.domain))) assert.equal(tasks.filter(task => task.domain === domain).length, 2);
  }
  for (const invalid of [23,72,24.5,NaN,Infinity]) assert.equal(tasksForDirect5Age(invalid).length,0);
});
test("não confunde acesso não confirmado, ausência de oportunidade ou recusa com incapacidade", () => {
  const task = tasksForDirect5Age(24)[0];
  const entry = { outcome: outcomes[0], access: accessOptions[0], modality: modalities[0], taps: ["🔵"], notes: "", presented: true };
  assert.equal(canRecord(task, entry), true);
  assert.equal(canRecord(task, { ...entry, presented: false }), false);
  assert.equal(canRecord(task, { ...entry, outcome: outcomes[5], notes: "Apontou antes do convite" }), true);
  assert.equal(canRecord(task, { ...entry, access: accessOptions[1] }), false);
  assert.equal(canRecord(task, { ...entry, outcome: outcomes[2], access: accessOptions[2] }), false);
  assert.equal(canRecord(task, { ...entry, taps: ["inventado"] }), false);
  assert.equal(canRecord(task, { ...entry, outcome: outcomes[4], access: accessOptions[2], modality: modalities[6], taps: [], notes: "Preferiu parar" }), true);
  const rows = direct5Rows(24, { [task.id]: entry });
  assert.equal(rows.length, 11);
  assert.equal(rows.filter(row => row.answer === "Não aplicado nesta sessão").length, 9);
  assert.match(rows[1].answer, /🔵/);
});
test("estação avulsa não repete oportunidades já registradas nem altera as demais", () => {
  const task = tasksForDirect5Age(24)[4];
  const entry = { outcome: outcomes[0], access: accessOptions[0], modality: modalities[0], taps: ["🐱"], notes: "", presented: true };
  assert.equal(direct5Stations.length, 5);
  assert.deepEqual(pendingDirect5Tasks(24, {}, "Cognição").map(task => task.id), ["d5-24-05", "d5-24-06"]);
  assert.deepEqual(pendingDirect5Tasks(24, { [task.id]: entry }, "Cognição").map(task => task.id), ["d5-24-06"]);
  assert.equal(pendingDirect5Tasks(24, { [task.id]: entry }).length, 9);
  assert.equal(pendingDirect5Tasks(72, {}).length, 0);
  assert.equal(direct5Rows(24, { [task.id]: { ...entry, presented: false } }).filter(row => row.answer === "Não aplicado nesta sessão").length, 10);
  assert.equal(canRecord(task, { ...entry, taps: Array(25).fill("🐱") }), false);
});

test("comandos receptivos exibem somente opções acionáveis, sem duplicação visual", () => {
  const task24 = tasksForDirect5Age(24).find(task => task.id === "d5-24-08")!;
  const task36 = tasksForDirect5Age(36).find(task => task.id === "d5-36-08")!;
  for (const task of [task24, task36]) {
    assert.equal(task.mode, "touch");
    assert.equal(task.stimulus.length, 0);
    assert.equal(task.choices.length, 3);
  }
});
