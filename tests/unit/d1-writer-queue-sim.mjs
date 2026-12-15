// Simulador descartável da fila de escritas D1 (sem rede, sem produção).
// Modela pushes em main com migrações D1 e o deploy canônico, a vaga única de
// pendência do grupo `cloudflare-pages`, runners saturados, falha no meio da
// escrita e reexecução tardia. Cada execução consulta a política a cada tick,
// como o laço de scripts/ci/wait-d1-writers.mjs.
import { D1_MIGRATION_WORKFLOWS, PAGES_PUBLISHER_WORKFLOWS } from "../../scripts/ci/wait-d1-writers.mjs";

const MIG = D1_MIGRATION_WORKFLOWS[0];
const DEPLOY = PAGES_PUBLISHER_WORKFLOWS[0];

export function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x6d2b79f5) >>> 0) / 2 ** 32);
}

/**
 * Executa um cenário. `script` recebe a API do simulador; `policy` é
 * blockingRuns(runs, opts). Devolve violações e métricas.
 */
export function simulate({ policy, script, horizon = 4000, deadlockTicks = 400 }) {
  let tick = 0;
  let nextId = 1000;
  const runs = [];
  const violations = [];
  const writes = []; // { id, kind, push, start, end }
  let pendingDeploy = null; // vaga única do grupo cloudflare-pages
  let runningDeploy = null;

  const sha = (push) => Math.round(push * 1000).toString(16).padStart(40, "0").replace(/^0/, "a");
  const active = () => runs.filter((r) => r.status === "queued" || r.status === "in_progress" || r.status === "pending");
  const view = (r) => ({ id: r.id, path: r.path, event: "push", head_branch: "main", status: r.status, head_sha: sha(r.push), run_attempt: r.attempt, run_started_at: new Date(r.startedAt * 1000).toISOString(), in_write: r.phase === "write" && r.status === "in_progress" });

  const create = (kind, push, o = {}) => {
    const r = { id: o.id ?? nextId++, kind, push, path: kind === "mig" ? MIG : DEPLOY, attempt: o.attempt ?? 1, status: "queued", phase: "queued", startedAt: tick,
      queueDelay: o.queueDelay ?? 1, pre: o.pre ?? (kind === "mig" ? 2 : 12), write: o.write ?? (kind === "mig" ? 4 : 6), post: o.post ?? (kind === "mig" ? 1 : 3),
      failAt: o.failAt ?? null, t: 0, waitedSince: null, waitedMax: 0 };
    if (kind === "deploy") {
      if (runningDeploy) {
        if (pendingDeploy) { pendingDeploy.status = "cancelled"; pendingDeploy.phase = "done"; }
        r.status = "pending"; r.phase = "pending"; pendingDeploy = r;
      } else runningDeploy = r;
    }
    runs.push(r);
    return r;
  };
  const api = {
    push(push, { migrations = 1, deployFirst = false, ...o } = {}) {
      const made = [];
      if (deployFirst) made.push(create("deploy", push, o.deploy));
      for (let i = 0; i < migrations; i += 1) made.push(create("mig", push, o.mig?.[i]));
      if (!deployFirst) made.push(create("deploy", push, o.deploy));
      return made;
    },
    migration(push, o) { return create("mig", push, o); },
    rerun(run, o = {}) {
      const r = create(run.kind, run.push, { ...o, id: run.id, attempt: run.attempt + 1 });
      return r;
    },
    get tick() { return tick; },
    runs,
  };

  const events = new Map();
  const at = (t, fn) => events.set(t, [...(events.get(t) ?? []), fn]);
  script({ ...api, at });

  for (tick = 0; tick < horizon; tick += 1) {
    for (const fn of events.get(tick) ?? []) fn();
    // Promove a pendência do grupo quando o deploy em curso termina.
    if (runningDeploy && runningDeploy.phase === "done") {
      runningDeploy = pendingDeploy;
      pendingDeploy = null;
      if (runningDeploy) { runningDeploy.status = "queued"; runningDeploy.phase = "queued"; runningDeploy.startedAt = tick; }
    }
    const snapshot = active().map(view);
    for (const r of runs) {
      if (r.phase === "done" || r.status === "pending") continue;
      r.t += 1;
      if (r.phase === "queued" && r.t >= r.queueDelay) { r.status = "in_progress"; r.phase = "pre"; r.t = 0; }
      else if (r.phase === "pre" && r.t >= r.pre) { r.phase = "wait"; r.t = 0; r.waitedSince = tick; }
      else if (r.phase === "wait") {
        const blockers = policy(snapshot, { mode: r.kind === "mig" ? "migration" : "deploy", ownRunId: r.id, ownHeadSha: sha(r.push), ownAttempt: r.attempt, ownPath: r.path });
        r.waitedMax = Math.max(r.waitedMax, tick - r.waitedSince);
        if (blockers.length === 0) { r.phase = "write"; r.t = 0; writes.push({ id: r.id, kind: r.kind, push: r.push, attempt: r.attempt, start: tick, end: null }); }
      } else if (r.phase === "write") {
        const failed = r.failAt !== null && r.t >= r.failAt;
        if (r.t >= r.write || failed) {
          writes.find((w) => w.id === r.id && w.attempt === r.attempt && w.end === null).end = tick;
          if (failed) { r.status = "failure"; r.phase = "done"; } else { r.phase = "post"; r.t = 0; }
        }
      } else if (r.phase === "post" && r.t >= r.post) { r.status = "success"; r.phase = "done"; }
    }
    // Invariante 1: no máximo um escritor no D1.
    const writing = runs.filter((r) => r.phase === "write");
    if (writing.length > 1) violations.push(`t=${tick}: escritas simultâneas ${writing.map((r) => `${r.kind}#${r.id}(push ${r.push})`).join(" + ")}`);
    // Travamento: ninguém escrevendo nem andando, mas há execuções esperando.
    const moving = runs.some((r) => ["queued", "pre", "write", "post"].includes(r.phase) && r.status !== "pending");
    const waiting = runs.filter((r) => r.phase === "wait");
    if (!moving && waiting.length && waiting.every((r) => tick - r.waitedSince > deadlockTicks)) {
      violations.push(`t=${tick}: travamento com ${waiting.map((r) => `${r.kind}#${r.id}`).join(", ")} esperando`);
      break;
    }
    if (events.size && tick > Math.max(...events.keys()) && runs.every((r) => r.phase === "done")) break;
  }

  // Invariante 2: deploy só escreve com as migrações do mesmo commit e anteriores concluídas.
  for (const w of writes.filter((x) => x.kind === "deploy")) {
    const owed = runs.filter((r) => r.kind === "mig" && r.push <= w.push && r.attempt === 1);
    for (const m of owed) {
      const mw = writes.find((x) => x.id === m.id && x.attempt === 1);
      if (!mw || mw.end === null || mw.end > w.start) {
        if (m.status !== "failure" || (mw && mw.end > w.start)) violations.push(`deploy push ${w.push} escreveu antes da migração #${m.id} (push ${m.push}) terminar`);
      }
    }
  }
  // Invariante 3: publicação em ordem de commit.
  const deployWrites = writes.filter((x) => x.kind === "deploy").sort((a, b) => a.start - b.start);
  for (let i = 1; i < deployWrites.length; i += 1) {
    if (deployWrites[i].push < deployWrites[i - 1].push) violations.push(`publicação fora de ordem: push ${deployWrites[i].push} depois de ${deployWrites[i - 1].push}`);
  }
  const unfinished = runs.filter((r) => r.phase !== "done");
  return { violations, writes, runs, unfinished, maxDeployWait: Math.max(0, ...runs.filter((r) => r.kind === "deploy").map((r) => r.waitedMax)) };
}
