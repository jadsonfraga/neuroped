/**
 * App Android (TWA) declarado 18+: os módulos públicos que a criança usa
 * sozinha ficam fora do app, e o navegador continua igual.
 * Rodar: node --import tsx tests/unit/android-app-hidden-routes.test.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, String(v)); }
  removeItem(k: string) { this.map.delete(k); }
}

function fakeWindow(search: string, referrer: string) {
  const storage = new MemoryStorage();
  (globalThis as any).window = { location: { search }, sessionStorage: storage };
  (globalThis as any).document = { referrer };
  return storage;
}

const mod = await import("../../client/src/lib/androidApp.ts");
const { isAndroidLaunch, detectAndroidApp, isAndroidApp, isHiddenRouteInAndroid, visibleInAndroidApp, ANDROID_HIDDEN_ROUTES, __resetAndroidAppForTests } = mod;

// Sinais do TWA: parametro do launchUrl ou referrer do pacote. Nada mais liga.
// Package id unificado em 2026-12-18 (antes de qualquer upload): so o pacote
// novo e origem Android aceita; o anterior foi substituido e NAO liga o modo.
const OLD_PACKAGE = ["br.com.", "super", "neuroped", ".app"].join("");
assert.equal(isAndroidLaunch({ search: "?app=android", referrer: "" }), true);
assert.equal(isAndroidLaunch({ search: "", referrer: "android-app://br.com.neuroped.app/" }), true);
assert.equal(isAndroidLaunch({ search: "", referrer: "android-app://br.com.neuroped.app.outro/" }), false);
assert.equal(isAndroidLaunch({ search: "", referrer: `android-app://${OLD_PACKAGE}/` }), false, "pacote antigo nao e mais origem Android aceita");
assert.equal(isAndroidLaunch({ search: "", referrer: "" }), false);
assert.equal(isAndroidLaunch({ search: "?app=ios", referrer: "https://www.google.com/" }), false);
assert.equal(isAndroidLaunch({ search: "", referrer: "android-app://com.google.android.gm/" }), false, "outro app Android (ex.: Gmail) nao liga o modo");

// Navegador comum: tudo visivel, nenhuma rota escondida.
__resetAndroidAppForTests();
fakeWindow("", "https://www.google.com/");
assert.equal(detectAndroidApp(), false);
assert.equal(isAndroidApp(), false);
const links = [{ href: "/caa" }, { href: "/orientacao-parental" }, { href: "/missao-saude" }];
assert.deepEqual(visibleInAndroidApp(links, (l) => l.href), links);

// App Android: marca a aba e esconde os quatro modulos (com ou sem barra/query).
__resetAndroidAppForTests();
const storage = fakeWindow("?app=android", "");
assert.equal(detectAndroidApp(), true);
assert.equal(storage.getItem("neuroped:android-app"), "1");
assert.deepEqual(visibleInAndroidApp(links, (l) => l.href), [{ href: "/orientacao-parental" }]);
for (const route of ANDROID_HIDDEN_ROUTES) {
  assert.equal(isHiddenRouteInAndroid(route), true);
  assert.equal(isHiddenRouteInAndroid(`${route}/`), true);
  assert.equal(isHiddenRouteInAndroid(`#${route}?x=1`), true);
}
for (const kept of ["/familia", "/portal-familia", "/agendar", "/amanda", "/login", "/exclusao-de-conta"]) {
  assert.equal(isHiddenRouteInAndroid(kept), false, `${kept} nao pode sumir do app`);
}

// Recarga na mesma aba do app (sem query): a marca da sessao segura o modo.
__resetAndroidAppForTests();
(globalThis as any).window.location.search = "";
assert.equal(detectAndroidApp(), true);

// Contrato das ligacoes: boot, roteador, menu e telas das familias.
const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
assert.match(read("client/src/main.tsx"), /detectAndroidApp\(\);/);
assert.match(read("client/src/App.tsx"), /isAndroidApp\(\) && isHiddenRouteInAndroid\(location\)/);
assert.match(read("client/src/data/navigation.ts"), /visibleInAndroidApp\(section\.items/);
assert.match(read("client/src/pages/familia.tsx"), /visibleInAndroidApp\(LINKS/);
assert.match(read("client/src/pages/portal-familia.tsx"), /visibleInAndroidApp\(parentResources/);
const twa = JSON.parse(read("android-twa/twa-manifest.template.json"));
assert.equal(twa.startUrl, "/?app=android", "o TWA precisa abrir com o sinal do app");

console.log("android-app-hidden-routes: OK");
