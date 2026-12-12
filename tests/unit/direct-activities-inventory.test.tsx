import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { directActivities, excludedSurfaces, DIRECT_ACTIVITIES_INVENTORY } from "../../client/src/data/directActivities";
import { FamilyActivityBrief } from "../../client/src/components/family/FamilyActivityBrief";

(globalThis as { React?: typeof React }).React = React;
const app = readFileSync("client/src/App.tsx", "utf8");

test("inventário: toda rota declarada existe no App e ids são únicos", () => {
  const ids = new Set<string>();
  for (const activity of directActivities) {
    assert.ok(!ids.has(activity.id), `id duplicado ${activity.id}`);
    ids.add(activity.id);
    if (activity.route.startsWith("/paciente")) continue;
    const base = activity.route.replace(/\/atividades-guiadas\/.+$/, "/atividades-guiadas/:atividade");
    assert.ok(app.includes(`"${base}"`) || app.includes(`"${activity.route}"`), `rota ausente no App: ${activity.route}`);
  }
  assert.match(DIRECT_ACTIVITIES_INVENTORY.mainSha, /^[0-9a-f]{40}$/);
});

test("inventário: nenhuma linha libera uso familiar sem fonte e toda pendência tem pergunta", () => {
  for (const activity of directActivities) {
    assert.notEqual(activity.modality, "familia-autonoma", `${activity.id}: nenhuma fonte autoriza condução familiar autônoma`);
    assert.ok(activity.modalityReason.length > 20, `${activity.id}: justificativa`);
    assert.ok(activity.homeRestriction.length > 20, `${activity.id}: restrição explicada na tela`);
    if (activity.modality === "pendente-decisao-clinica") assert.match(activity.pendingQuestion ?? "", /\?$/, `${activity.id}: pergunta exata`);
  }
});

test("cartão: preparo em até 3 passos, sem escore, norma, ranking ou convite a repetir", () => {
  const forbidden = /percentil|ponto de corte|pontuação final|ranking|tem sinais|jogar de novo|tente de novo|parabéns|acertou/i;
  for (const { id, brief } of directActivities) {
    assert.ok(brief.prepare.length >= 1 && brief.prepare.length <= 3, `${id}: 1 a 3 passos`);
    assert.ok(brief.dontList.length >= 1, `${id}: o que não fazer`);
    const text = JSON.stringify(brief);
    assert.doesNotMatch(text, forbidden, `${id}: texto do cartão`);
  }
});

test("cartão: renderiza sem iniciar tarefa e com uma só ação principal", () => {
  for (const activity of directActivities) {
    const html = renderToStaticMarkup(<FamilyActivityBrief activity={activity} />);
    assert.match(html, /Antes de começar/);
    assert.match(html, /Prepare em até 3 passos/);
    assert.match(html, /Em casa:/);
    assert.equal((html.match(/<button/g) ?? []).length, 1, `${activity.id}: uma ação`);
    assert.match(html, /Entendi, mostrar a atividade/);
    assert.doesNotMatch(html, /setInterval|<audio|<video|autoplay/i);
  }
});

test("primeiro lote ligado às páginas: visual, auditiva (ditado) e mediada", () => {
  assert.match(readFileSync("client/src/features/visual-recognition/Workspace.tsx", "utf8"), /FamilyActivityBriefFor id=\{easy\?"reconhecimento-visual-facil":"reconhecimento-visual"\}/);
  assert.match(readFileSync("client/src/pages/por-faixa-etaria.tsx", "utf8"), /<FamilyActivityBriefFor id="ditado-leitura" \/>/);
  assert.match(readFileSync("client/src/pages/ferramenta-tablet.tsx", "utf8"), /<FamilyActivityBriefFor id="so-tablet" \/>/);
});

test("superfícies excluídas têm motivo", () => {
  for (const surface of excludedSurfaces) assert.ok(surface.reason.length > 5, surface.title);
});

test("cobertura: toda atividade guiada do manifesto está inventariada ou excluída com motivo", () => {
  const raw = JSON.parse(readFileSync("client/src/features/atividades-guiadas/manifest.json", "utf8"));
  const items: { id: string }[] = Array.isArray(raw) ? raw : (Object.values(raw)[0] as { id: string }[]);
  const known = new Set([...directActivities.map((a) => a.route), ...excludedSurfaces.map((s) => s.route)]);
  for (const { id } of items) assert.ok(known.has(`/atividades-guiadas/${id}`), `sem linha no inventário: ${id}`);
});
