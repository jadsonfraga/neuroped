// Trilha de Observação TEA: contrato de registro observacional sem escore.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  TRILHA_DOMAINS, TRILHA_STATIONS, TRILHA_STATUS, buildClosing, buildRecord, buildResponseItems,
  buildSynthesis, emptyTrilhaState, stationDone,
} from "../../client/src/data/trilhaTea";

const targetIds = TRILHA_STATIONS.flatMap((s) => s.targets.map((t) => t.id));

test("oito estações, dois alvos cada, ids únicos", () => {
  assert.equal(TRILHA_STATIONS.length, 8);
  assert.equal(targetIds.length, 16);
  assert.equal(new Set(targetIds).size, 16);
});

test("domínios apontam só para alvos existentes e cobrem A1–A3 e B1–B4", () => {
  assert.deepEqual(TRILHA_DOMAINS.map((d) => d.id), ["A1", "A2", "A3", "B1", "B2", "B3", "B4"]);
  for (const d of TRILHA_DOMAINS) for (const t of d.targets) assert.ok(targetIds.includes(t), `${d.id}→${t}`);
});

test("status declara roteiro não validado e sem escore", () => {
  assert.match(TRILHA_STATUS, /não validado/);
  assert.match(TRILHA_STATUS, /sem escore/);
});

test("fechamento agrupa por modo de ocorrência, sem contagem nem pontuação", () => {
  const s = emptyTrilhaState("2026-12-09");
  s.marks["1a"] = "E";
  s.marks["2a"] = "A";
  s.stations[1].support = "gesto do adulto";
  s.marks["2b"] = "I";
  s.marks["3a"] = "N";
  s.marks["4a"] = "NA";
  const [esp, apoio, nao, incon] = buildClosing(s);
  assert.deepEqual(esp.items, ["1a inicia uma ação com o material"]);
  assert.deepEqual(apoio.items, ["2a dirige o pedido a alguém · apoio: gesto do adulto"]);
  assert.equal(nao.items.length, 1);
  assert.equal(incon.items.length, 1);
  const all = buildClosing(s).flatMap((l) => l.items).join(" ");
  assert.ok(!all.includes("4a"), "NA não entra no fechamento");
  const record = buildRecord(s).replace(TRILHA_STATUS, "");
  assert.ok(buildRecord(s).includes(TRILHA_STATUS), "registro carrega o status de validação");
  assert.doesNotMatch(record, /\b(escore|pontua[çc][ãa]o total|ponto de corte atingido|positivo para TEA|total:)/i);
  assert.match(buildSynthesis(s), /As evidências sustentam ______/);
});

test("estação só conta como registrada com os dois alvos marcados", () => {
  const s = emptyTrilhaState("2026-12-09");
  s.marks["1a"] = "E";
  assert.equal(stationDone(s, 0), false);
  s.marks["1b"] = "I";
  assert.equal(stationDone(s, 0), true);
});

test("itens para o prontuário têm ids estáveis e únicos, iguais em número às respostas", () => {
  const s = emptyTrilhaState("2026-12-09");
  s.stations[0].note = "levou o carrinho à mãe";
  const { ids, items } = buildResponseItems(s);
  assert.equal(ids.length, items.length);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes("alvo-1a") && ids.includes("nota-1") && !ids.includes("nota-2"));
  assert.ok(items.every((i) => i.question.trim() && i.answer.trim()));
});

test("página usa SaveToPatient em modo observacional e está protegida e roteada", () => {
  const page = readFileSync("client/src/pages/trilha-tea.tsx", "utf8");
  assert.match(page, /observational/);
  assert.match(page, /instrumentId=\{TRILHA_TEA_INSTRUMENT_ID\}/);
  assert.doesNotMatch(page, /localStorage|sessionStorage/, "registro clínico não persiste no navegador");
  assert.match(readFileSync("client/src/App.tsx", "utf8"), /<Route path="\/observa-tea-2a6" component=\{TrilhaTeaPage\} \/>/);
  const guard = readFileSync("client/src/security/routeGuardPolicy.ts", "utf8");
  const sensitive = guard.slice(guard.indexOf("SENSITIVE_ROUTES"), guard.indexOf("];", guard.indexOf("SENSITIVE_ROUTES")));
  assert.match(sensitive, /"\/observa-tea-2a6"/);
});

test("OBSERVA-TEA-2A6 aparece em destaque, com tom prioritário, e na triagem", async () => {
  const { featuredNavigation, navSections } = await import("../../client/src/data/navigation");
  const featured = featuredNavigation.filter((i) => i.href === "/observa-tea-2a6");
  assert.equal(featured.length, 1);
  assert.equal(featured[0].label, "OBSERVA-TEA-2A6");
  assert.equal(featured[0].tone, "priority");
  const sections = navSections.filter((s) => s.items.some((i) => i.href === "/observa-tea-2a6")).map((s) => s.title);
  assert.ok(sections.includes("TRIAGEM E FERRAMENTAS"));
});

test("preparo, história ou apoio já contam como rascunho; voltar ao estado inicial não", async () => {
  const { hasTrilhaDraft } = await import("../../client/src/data/trilhaTea");
  const start = emptyTrilhaState("2026-12-09");
  const s = structuredClone(start);
  assert.equal(hasTrilhaDraft(s, start), false);
  s.id.ageMonths = "36";
  assert.equal(hasTrilhaDraft(s, start), true);
  s.id.ageMonths = "";
  s.history.family = "relato sintético";
  assert.equal(hasTrilhaDraft(s, start), true);
  s.history.family = "";
  s.stations[0].support = "gesto";
  assert.equal(hasTrilhaDraft(s, start), true);
  s.stations[0].support = "";
  s.kit.foo = false;
  s.marks["1a"] = undefined;
  assert.equal(hasTrilhaDraft(s, start), false);
});
