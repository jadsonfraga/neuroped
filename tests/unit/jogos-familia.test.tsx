// Versão para os pais do Modo Fácil objetivo (/jogos-familia).
// Invariantes: as versões da equipe continuam iguais; a tarefa da criança é a
// mesma (mesmo banco, mesma ordem); o adulto da família não vê certo/errado,
// contagem de acertos nem resposta esperada; nada é salvo nem enviado; a rota
// tem o mesmo acesso das versões da equipe (não é pública).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildEasyReport, buildFamilyReport, type EasyRecord } from "../../client/src/components/jogo-facil/easyReport";
import { PUBLIC_ROUTES } from "../../client/src/lib/publicRoutes";
import { SENSITIVE_ROUTES } from "../../client/src/security/routeGuardPolicy";

(globalThis as unknown as { React: typeof React }).React = React;

const read = (path: string) => readFileSync(path, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
const page = read("client/src/pages/jogos-familia.tsx");
const engine = read("client/src/components/jogo-facil/EasyGame.tsx");

const records: EasyRecord[] = [
  { id: "sonda-6-0", group: "Números", title: "Quanto é 2 + 3?", outcome: "acertou", auto: true, chosen: "5", correct: "5" },
  { id: "sonda-6-1", group: "Letras", title: "Qual é a letra B?", outcome: "nao", auto: true, chosen: "D", correct: "B" },
  { id: "sonda-6-2", group: "Leitura", title: "Toque na palavra GATO", outcome: "pulou", auto: false },
];
const FORBIDDEN = /\b(certo|certa|errado|errada|acertou|acertos?|não acertou|percentil|ponto de corte|pontuação|ranking|parabéns|tente de novo|jogar de novo)\b/i;

test("relatório da família: o que foi tocado, sem certo/errado nem resposta esperada", () => {
  const text = buildFamilyReport({ title: "Sonda 10 · versão para os pais", ageLabel: "6 anos", records, totalSteps: 10, date: "2026-12-11" });
  assert.match(text, /tocou: 5/);
  assert.match(text, /tocou: D/);
  assert.match(text, /sem resposta/);
  assert.match(text, /Com resposta: 2 · Sem resposta: 1/);
  assert.match(text, /\(item sonda-6-1\)/, "o código do item permite ao médico conferir no banco");
  assert.doesNotMatch(text, /tocou: B|certo: /, "a resposta esperada não aparece");
  const withoutDisclaimer = text.replace(/NÃO É NOTA, ESCORE NEM DIAGNÓSTICO/, "").replace(/Mostra o que a criança tocou[^\n]*/, "");
  assert.doesNotMatch(withoutDisclaimer, FORBIDDEN);
});

test("buildEasyReport encaminha a família e mantém a versão da equipe igual", () => {
  const family = buildEasyReport({ title: "X", ageLabel: "6 anos", nature: "N", records, totalSteps: 10, objective: true, audience: "familia", date: "2026-12-11" });
  assert.equal(family, buildFamilyReport({ title: "X", ageLabel: "6 anos", records, totalSteps: 10, date: "2026-12-11" }));
  const team = buildEasyReport({ title: "X", ageLabel: "6 anos", nature: "N", records, totalSteps: 10, objective: true, date: "2026-12-11" });
  assert.equal(team, buildEasyReport({ title: "X", ageLabel: "6 anos", nature: "N", records, totalSteps: 10, objective: true, audience: "equipe", date: "2026-12-11" }));
  assert.match(team, /Certo: 1 · Errado: 1 · Pulou: 1/);
  assert.match(team, /certo: B/);
});

test("motor: o modo família não mostra contagem de acertos nem cores de certo/errado", () => {
  const start = engine.indexOf("{family ? (");
  const end = engine.indexOf(") : (", start);
  assert.ok(start > 0 && end > start, "ramo da família ausente");
  const familyBranch = engine.slice(start, end);
  assert.doesNotMatch(familyBranch, /emerald|rose|count-acertou|count-nao|r\.correct|label\[/);
  assert.match(engine, /audience = "equipe"/, "padrão continua sendo a versão da equipe");
});

test("versões originais intactas: nenhuma página da equipe usa o modo família", () => {
  for (const path of [
    "client/src/components/sonda-dez/SondaDigitalGuided.tsx",
    "client/src/features/visual-recognition/Workspace.tsx",
    "client/src/pages/testes-cognitivos-faixa-etaria.tsx",
  ]) assert.doesNotMatch(read(path), /audience=/, path);
  // OBS-10 usa o registro descritivo da equipe (decisão do Dr, 21/12/2026), nunca o da família.
  const obs10Page = read("client/src/pages/pre-consulta-obs10.tsx");
  assert.doesNotMatch(obs10Page, /audience="familia"/);
  assert.equal(obs10Page.match(/audience=/g)?.length, 1);
  assert.match(obs10Page, /audience="descritivo"/);
  const app = readFileSync("client/src/App.tsx", "utf8");
  for (const route of ["/testes-diretos", "/avaliacao-pre-consulta-faixa-etaria", "/jogos-familia"]) {
    assert.ok(app.includes(`path="${route}"`) || app.includes(`"${route}"`), route);
  }
});

test("mesma tarefa da criança: mesmo banco e mesmo construtor de itens, idade mínima 2 anos", async () => {
  assert.match(page, /buildObjectiveSteps\(tool, years, "jogos-familia-game"\)/);
  assert.match(page, /objective\s/);
  assert.match(page, /audience="familia"/);
  const mod = await import("../../client/src/pages/jogos-familia");
  assert.equal(mod.FAMILY_MIN_YEARS, 2);
  assert.equal(mod.parseFamilyYears("1"), null);
  assert.equal(mod.parseFamilyYears("2"), 2);
  assert.equal(mod.parseFamilyYears("6.5"), null);
  assert.equal(mod.parseFamilyYears("20"), null);
  assert.ok(mod.FAMILY_BRIEF.prepare.length <= 3);
  const briefText = [...mod.FAMILY_BRIEF.prepare, ...mod.FAMILY_BRIEF.doList, ...mod.FAMILY_BRIEF.dontList, mod.FAMILY_BRIEF.pauseAndExit, mod.FAMILY_BRIEF.after].join(" ");
  assert.doesNotMatch(briefText.replace("Não diga se a resposta foi certa ou errada.", ""), FORBIDDEN);
});

test("nada é salvo nem enviado: sem nome, armazenamento, rede, câmera ou microfone", () => {
  assert.doesNotMatch(page, /localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest|sendBeacon|getUserMedia|MediaRecorder|apiRequest|useQuery|useMutation/);
  assert.doesNotMatch(page, /nome da criança"|name="nome"/i);
});

test("acesso: rota não é pública e tem o mesmo controle das versões da equipe", () => {
  assert.ok(!(PUBLIC_ROUTES as readonly string[]).includes("/jogos-familia"));
  assert.ok(SENSITIVE_ROUTES.includes("/jogos-familia"));
  assert.ok(readFileSync("client/src/security/knownRoutes.ts", "utf8").includes('"/jogos-familia"'));
});

test("página renderiza a orientação e um só botão de início, desabilitado sem jogo e idade", async () => {
  const { default: JogosFamiliaPage } = await import("../../client/src/pages/jogos-familia");
  const html = renderToStaticMarkup(<JogosFamiliaPage />);
  assert.match(html, /Antes de começar/);
  assert.match(html, /Prepare em até 3 passos/);
  assert.match(html, /Pausa e saída/);
  assert.match(html, /Depois/);
  assert.match(html, /data-testid="jogos-familia-start"[^>]*disabled/);
  assert.equal((html.match(/<button/g) ?? []).length, 1);
});
