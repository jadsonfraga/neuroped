import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { tryAcquireD1Writer, releaseD1Writer } from "../../scripts/ci/d1-writer-lock-core.mjs";

const here = fileURLToPath(import.meta.url);
const sha = "a".repeat(40);

function sqliteQuery(db) {
  return async (sql) => {
    const statement = db.prepare(sql);
    return statement.columns().length ? statement.all() : (statement.run(), []);
  };
}

if (process.argv[2] === "--worker") {
  const db = new DatabaseSync(process.argv[3]);
  db.exec("PRAGMA busy_timeout = 1000");
  const query = sqliteQuery(db);
  const owner = `${process.argv[4]}:1:${randomBytes(16).toString("hex")}`;
  const deadline = process.argv[5] === "timeout" ? Date.now() + 200 : Infinity;
  let announcedWait = false;
  for (;;) {
    const acquired = await tryAcquireD1Writer(query, { owner, headSha: sha, now: new Date().toISOString() });
    if (acquired) {
      process.send?.({ kind: "acquired", owner });
      process.on("message", async (message) => {
        if (message !== "release") return;
        assert.equal(await releaseD1Writer(query, owner), true);
        process.send?.({ kind: "released" }, () => { db.close(); process.exit(0); });
      });
      break;
    }
    if (!announcedWait) { process.send?.({ kind: "waiting" }); announcedWait = true; }
    if (Date.now() >= deadline) {
      process.send?.({ kind: "timeout" }, () => { db.close(); process.exit(0); });
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
} else {
  const dir = mkdtempSync(join(tmpdir(), "neuroped-d1-process-lock-"));
  const processes = [];
  const launch = (dbPath, id, mode = "hold") => {
    const child = fork(here, ["--worker", dbPath, String(id), mode], { stdio: ["ignore", "pipe", "pipe", "ipc"] });
    processes.push(child);
    const messages = [];
    const waiters = [];
    child.on("message", (message) => {
      messages.push(message);
      for (const waiter of [...waiters]) if (waiter.kind === message.kind) {
        waiters.splice(waiters.indexOf(waiter), 1);
        waiter.resolve(message);
      }
    });
    child.on("exit", (code) => {
      for (const waiter of waiters.splice(0)) waiter.reject(new Error(`worker ${id} saiu ${code} antes de ${waiter.kind}`));
    });
    const wait = (kind) => {
      const existing = messages.find((message) => message.kind === kind);
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve, reject) => waiters.push({ kind, resolve, reject }));
    };
    return { child, messages, wait };
  };

  try {
    for (const [firstId, secondId] of [[10, 20], [40, 30]]) {
      const dbPath = join(dir, `case-${firstId}.sqlite`);
      const first = launch(dbPath, firstId);
      await first.wait("acquired");
      const second = launch(dbPath, secondId);
      await second.wait("waiting");
      assert.equal(second.messages.some((message) => message.kind === "acquired"), false);
      first.child.send("release");
      await first.wait("released");
      await second.wait("acquired");
      second.child.send("release");
      await second.wait("released");
    }

    const dbPath = join(dir, "timeout.sqlite");
    const holder = launch(dbPath, 50);
    const held = await holder.wait("acquired");
    const timed = launch(dbPath, 60, "timeout");
    await timed.wait("waiting");
    await timed.wait("timeout");
    const db = new DatabaseSync(dbPath);
    assert.equal(db.prepare("SELECT owner FROM ci_d1_writer_lock WHERE slot = 1").get().owner, held.owner,
      "timeout do concorrente não apaga o dono que ainda pode escrever");
    db.close();
    holder.child.send("release");
    await holder.wait("released");
    const successor = launch(dbPath, 70);
    await successor.wait("acquired");
    successor.child.send("release");
    await successor.wait("released");
    console.log("d1-writer-process-lock: dois processos, ambos os sentidos e timeout fail-closed OK");
  } finally {
    for (const child of processes) if (child.exitCode === null) child.kill();
    rmSync(dir, { recursive: true, force: true });
  }
}
