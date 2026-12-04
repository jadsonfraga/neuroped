import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { basename, dirname, join } from "node:path";
import { preloadSymbols } from "../../client/src/features/visual-recognition/Stimulus.tsx";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const realBytes = (style: string, id: string): Buffer =>
  readFileSync(join(repoRoot, "client", "public", style === "kawaii" ? "recognition-v3" : "recognition-v2", `${id}.svg`));

type Fetched = { ok: boolean; bytes: Buffer };
type Resolver = (id: string) => Fetched;

async function withStubs<T>(resolve: Resolver, run: (calls: { fetch: string[]; revoked: string[] }) => Promise<T>): Promise<T> {
  const g = globalThis as unknown as Record<string, unknown>;
  const saved = { document: g.document, fetch: g.fetch, Image: g.Image };
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;
  const calls = { fetch: [] as string[], revoked: [] as string[] };
  g.document = { baseURI: "http://localhost/" };
  g.fetch = async (input: unknown) => {
    const url = String(input);
    calls.fetch.push(url);
    const id = basename(new URL(url).pathname, ".svg");
    const found = resolve(id);
    return { ok: found.ok, arrayBuffer: async () => found.bytes };
  };
  g.Image = class {
    set src(_value: string) {}
    async decode(): Promise<void> {}
  };
  URL.createObjectURL = () => "blob:stub";
  URL.revokeObjectURL = (url: string) => { calls.revoked.push(url); };
  try {
    return await run(calls);
  } finally {
    if (saved.document === undefined) delete g.document;
    else g.document = saved.document;
    g.fetch = saved.fetch;
    g.Image = saved.Image;
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
  }
}

const signal = () => new AbortController().signal;

test("verified symbols load only when the bytes match the manifest hash", async () => {
  await withStubs(id => ({ ok: true, bytes: realBytes("sobrio", id) }), async calls => {
    assert.deepEqual(Object.keys(await preloadSymbols(["gato"], signal(), "sobrio")), ["gato"]);
    assert.deepEqual(calls.fetch, ["http://localhost/recognition-v2/gato.svg"]);
  });
  await withStubs(id => ({ ok: true, bytes: realBytes("kawaii", id) }), async () => {
    assert.deepEqual(Object.keys(await preloadSymbols(["gato"], signal(), "kawaii")), ["gato"]);
  });
});

test("tampered bytes are rejected by the SHA-256 check and no figure is returned", async () => {
  await withStubs(id => ({ ok: true, bytes: Buffer.concat([realBytes("sobrio", id), Buffer.from("x")]) }), async () => {
    await assert.rejects(() => preloadSymbols(["gato"], signal(), "sobrio"), /divergente/);
  });
});

test("a figure that loads after another is revoked when a later figure fails verification", async () => {
  await withStubs(id => ({ ok: true, bytes: id === "gato" ? realBytes("sobrio", id) : Buffer.from("adulterado") }), async calls => {
    await assert.rejects(() => preloadSymbols(["gato", "cachorro"], signal(), "sobrio"), /divergente/);
    assert.deepEqual(calls.revoked, ["blob:stub"]);
  });
});

test("unavailable symbols fail closed without presenting the figure", async () => {
  await withStubs(() => ({ ok: false, bytes: Buffer.alloc(0) }), async () => {
    await assert.rejects(() => preloadSymbols(["gato"], signal(), "sobrio"), /Não foi possível carregar/);
  });
});

test("unknown figures are rejected and non-symbol items are skipped without fetching", async () => {
  await withStubs(id => ({ ok: true, bytes: realBytes("sobrio", id) }), async calls => {
    await assert.rejects(() => preloadSymbols(["figura-inexistente"], signal(), "sobrio"), /não cadastrada/);
    assert.deepEqual(await preloadSymbols(["vermelho"], signal(), "sobrio"), {});
    assert.deepEqual(calls.fetch, []);
  });
});
