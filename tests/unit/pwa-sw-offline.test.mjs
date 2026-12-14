/**
 * Contrato do service worker com fetch sintético (auditoria PWA 2026-12-12, PR 3).
 * Roda sem dependências: node tests/unit/pwa-sw-offline.test.mjs
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const code = readFileSync(join(root, "client/public/sw.js"), "utf8");

const ORIGIN = "https://neuroped.exemplo";
const store = new Map(); // chave -> Response
const keyOf = (req) =>
  typeof req === "string" ? new URL(req, `${ORIGIN}/`).href : req.url;

const cache = {
  async match(req) {
    const hit = store.get(keyOf(req));
    return hit ? hit.clone() : undefined;
  },
  async put(req, res) {
    store.set(keyOf(req), res.clone());
  },
};
let online = true;
const listeners = {};
const self = {
  location: { origin: ORIGIN },
  addEventListener: (type, fn) => (listeners[type] = fn),
  skipWaiting: async () => {},
  clients: { claim: async () => {}, matchAll: async () => [] },
};
const sandbox = {
  self,
  caches: {
    open: async () => cache,
    match: (req) => cache.match(req),
    keys: async () => [...store.keys()],
    delete: async () => true,
  },
  fetch: async (req) => {
    if (!online) throw new TypeError("offline sintético");
    const url = typeof req === "string" ? req : req.url;
    return new Response(`rede:${url}`, { status: 200 });
  },
  URL,
  Response,
  console,
};
sandbox.importScripts = () => {
  throw new Error("sem build sintético");
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

async function dispatch(url, mode = "cors", method = "GET") {
  let responded = null;
  const event = {
    request: { url, mode, method },
    respondWith: (p) => (responded = p),
    waitUntil: () => {},
  };
  listeners.fetch(event);
  return responded ? await responded : null;
}

// Shell precacheado sintético.
store.set(`${ORIGIN}/index.html`, new Response("SHELL", { status: 200 }));
store.set(`${ORIGIN}/offline.html`, new Response("OFFLINE", { status: 200 }));

// API clínica e rota desconhecida: nunca interceptadas.
assert.equal(await dispatch(`${ORIGIN}/api/patients`), null);
assert.equal(await dispatch(`${ORIGIN}/rota-clinica-futura/dados.json`), null);
assert.equal(await dispatch(`${ORIGIN}/portal.html`), null);
assert.equal(await dispatch("https://terceiro.exemplo/x.png"), null);
assert.equal(await dispatch(`${ORIGIN}/assets/app.js`, "cors", "POST"), null);

// Asset allowlistado: intercepta e cacheia.
const asset = await dispatch(`${ORIGIN}/assets/app-abc123.js`);
assert.equal(await asset.text(), `rede:${ORIGIN}/assets/app-abc123.js`);
assert.ok(store.has(`${ORIGIN}/assets/app-abc123.js`));

// Navegação offline: shell primeiro, não offline.html.
online = false;
const nav = await dispatch(`${ORIGIN}/agendar`, "navigate");
assert.equal(await nav.text(), "SHELL");

// Sem shell em cache: offline.html honesta.
store.delete(`${ORIGIN}/index.html`);
const nav2 = await dispatch(`${ORIGIN}/`, "navigate");
assert.equal(await nav2.text(), "OFFLINE");

console.log("pwa-sw-offline: OK");
