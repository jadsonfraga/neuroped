// Prova, em simulação descartável, a exclusão mútua das escritas no D1 de
// produção (scripts/ci/wait-d1-writers.mjs). Regressão de 12/12/2026: com o
// #1794 o deploy deixava de esperar migração de commit posterior já em curso, e
// migração nunca esperava deploy — os dois podiam escrever juntos no D1.
import assert from "node:assert/strict";
import { blockingRuns } from "../../scripts/ci/wait-d1-writers.mjs";
import { simulate, rng } from "./d1-writer-queue-sim.mjs";

const run = (name, script, opts) => {
  const result = simulate({ policy: blockingRuns, script, ...opts });
  assert.deepEqual(result.violations, [], `${name}: ${result.violations[0]}`);
  assert.equal(result.unfinished.length, 0, `${name}: execuções sem terminar`);
  return result;
};

// 1) Migração de commit posterior já escrevendo quando o deploy chega: o deploy espera.
run("migração ativa antes do deploy", ({ push, migration, at }) => {
  push(1, { migrations: 0, deploy: { pre: 12, write: 6 } });
  at(3, () => migration(2, { pre: 1, write: 30 }));
});
// 2) Migração de commit posterior que tenta começar durante o deploy: ela espera.
run("migração durante o deploy", ({ push, migration, at }) => {
  push(1, { migrations: 0, deploy: { pre: 2, write: 30 } });
  at(6, () => migration(2, { pre: 1, write: 5 }));
});
// 3) Migração do mesmo commit criada depois do deploy (id maior): o deploy espera por ela.
run("deploy depois das migrações do mesmo commit", ({ push }) => push(1, { migrations: 2, deployFirst: true, deploy: { pre: 1 } }));
// 4) Falha no meio da escrita libera a fila sem travar ninguém.
run("falha libera a fila", ({ push, at }) => {
  push(1, { migrations: 1, mig: [{ write: 10, failAt: 3 }] });
  at(2, () => push(2, { migrations: 1 }));
});
// 5) Reexecução tardia de migração antiga durante o deploy: vai para o fim da fila.
run("reexecução tardia", ({ push, rerun, at, runs }) => {
  push(1, { migrations: 1, deploy: { pre: 20, write: 25 } });
  at(30, () => rerun(runs[0], { pre: 1, write: 4 }));
});
// 6) Merges contínuos com runners saturados e falhas: exclusão, ordem e sem travamento.
for (let seed = 1; seed <= 120; seed += 1) {
  const rand = rng(seed);
  run(`merges contínuos semente ${seed}`, ({ push, at }) => {
    let t = 0;
    for (let p = 1; p <= 30; p += 1) {
      t += 1 + Math.floor(rand() * 8);
      const n = Math.floor(rand() * 3);
      const mig = Array.from({ length: n }, () => ({ queueDelay: 1 + Math.floor(rand() * 20), pre: 1 + Math.floor(rand() * 3), write: 1 + Math.floor(rand() * 8), failAt: rand() < 0.05 ? 1 : null }));
      at(t, () => push(p, { migrations: n, deployFirst: rand() < 0.3, mig, deploy: { queueDelay: 1 + Math.floor(rand() * 20), pre: 8 + Math.floor(rand() * 10) } }));
    }
  }, { horizon: 6000 });
}
// 7) Sem inanição: com carga abaixo da capacidade, a espera do deploy não cresce
//    com o número de pushes e nenhuma escrita de commit posterior fura a fila.
const waits = [];
for (const pushes of [20, 80]) {
  let maxWait = 0;
  for (let seed = 1; seed <= 20; seed += 1) {
    const rand = rng(seed);
    const result = run(`sem inanição ${pushes}/${seed}`, ({ push, at }) => {
      let t = 0;
      for (let p = 1; p <= pushes; p += 1) {
        t += 14 + Math.floor(rand() * 6);
        at(t, () => push(p, { migrations: 1, mig: [{ pre: 1, write: 3 }], deploy: { pre: 8, write: 4 } }));
        at(t + 2, () => push(p + 0.5, { migrations: 1, mig: [{ pre: 1, write: 3 }], deploy: { pre: 8, write: 4 } }));
      }
    }, { horizon: 30000 });
    maxWait = Math.max(maxWait, result.maxDeployWait);
    for (const w of result.writes.filter((x) => x.kind === "deploy")) {
      const since = result.runs.find((x) => x.id === w.id).waitedSince;
      const overtakers = result.writes.filter((x) => x.push > w.push && x.start >= since && x.start < w.start);
      assert.equal(overtakers.length, 0, `deploy do push ${w.push} foi furado por escrita de commit posterior`);
    }
  }
  waits.push(maxWait);
}
assert.equal(waits[1], waits[0], `espera do deploy cresceu com os pushes (${waits.join(" → ")}): inanição`);
console.log(`✓ fila D1 simulada: exclusão mútua nos dois sentidos, reexecução, falha, 120 sementes de merges contínuos, sem inanição (espera ${waits[0]} ticks)`);
