import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { guidedActivities, guidedActivityHref } from "../../client/src/features/atividades-guiadas/manifest";
import { KID_ACTIVITY_ROUTES, isKidActivityRoute } from "../../client/src/lib/kidActivityRoutes";

const app = readFileSync("client/src/App.tsx", "utf8");
const css = readFileSync("client/src/index.css", "utf8");
const guided = readFileSync("client/src/features/atividades-guiadas/AtividadesGuiadas.tsx", "utf8");
const aventura = readFileSync("client/src/components/aventura/index.tsx", "utf8");
const appRoutes = new Set([...app.matchAll(/<Route path="([^"]+)"/g)].map(m => m[1]));

test("toda aba de teste do modo criança é uma rota real do app", () => {
  for (const route of KID_ACTIVITY_ROUTES) assert.ok(appRoutes.has(route), `rota ausente no App: ${route}`);
  const superpowers = [...appRoutes].filter(route => route.startsWith("/superpowers-"));
  assert.equal(superpowers.length, 10, "os dez roteiros Superpowers");
  for (const route of superpowers) assert.ok(isKidActivityRoute(route), route);
  for (const item of guidedActivities) assert.ok(isKidActivityRoute(guidedActivityHref(item)), guidedActivityHref(item));
});

test("o modo criança liga só nas abas de teste", () => {
  for (const route of ["/direct5", "/direct5/", "/numeros?x=1", "/atividades-guiadas", "/atividades-guiadas/foco-4-10", "/superpowers-circuito-visual-2-6"]) {
    assert.equal(isKidActivityRoute(route), true, route);
  }
  for (const route of ["/", "/pacientes", "/agenda", "/superpowers", "/atividades-guiadasx", "/receita-c1", "/laudo-neuroped", "/caa"]) {
    assert.equal(isKidActivityRoute(route), false, route);
  }
});

test("o App envolve as rotas com o KidActivityFrame", () => {
  // Fora do PageTransition (que remonta a cada rota): a tela acesa não pisca entre abas de teste.
  assert.match(app, /<KidActivityFrame>\s*<PageTransition>\s*<Switch>/);
  assert.match(app, /<\/Switch>\s*<\/PageTransition>\s*<\/KidActivityFrame>/);
});

test("o toque tem retorno visual sem mexer no transform dos botões", () => {
  assert.match(css, /\[data-kid-frame="on"\][^{]*:active\s*\{\s*scale: 0\.96;/);
  assert.doesNotMatch(css.slice(css.indexOf('[data-kid-frame="on"]')), /transform\s*:/);
  assert.match(guided, /button:not\(:disabled\):active[^{]*\{scale:\.96;/);
});

test("ouvir e comemorar são neutros: nada de certo ou errado para a criança", () => {
  const start = aventura.indexOf("export function ListenButton");
  assert.ok(start > 0, "ListenButton existe");
  const kit = aventura.slice(start).replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(kit, /export function PartDone/);
  assert.doesNotMatch(kit.toLowerCase(), /acert|errou|errad|certo!|correto|pontos/);
});
