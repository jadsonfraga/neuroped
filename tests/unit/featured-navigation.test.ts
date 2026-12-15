import assert from "node:assert/strict";
import test from "node:test";
import {
  featuredNavigation,
  findNavigationMatch,
  navigablePages,
  navSections,
} from "../../client/src/data/navigation";

import { guidedActivities, guidedActivityHref } from "../../client/src/features/atividades-guiadas/manifest";

const OBS_ROUTE = "/avaliacao-pre-consulta-faixa-etaria";
const VISUAL_ROUTE = "/testes-reconhecimento";
const COGNITIVE_ROUTE = "/testes-cognitivos";
const GAME_ROUTE = "/super-neuropad-game";
const READING_DICTATION_ROUTE = "/por-faixa-etaria";
const SUPERPOWERS_ROUTES = [
  "/superpowers-trilha-6-12-ed1", "/superpowers-trilha-6-12-ed2", "/superpowers-trilha-6-12-ed3",
  "/superpowers-trilha-6-12-ed4", "/superpowers-trilha-6-12-ed5",
  "/superpowers-circuito-visual-2-6", "/superpowers-circuito-habilidades-2-6", "/superpowers-circuito-habilidades-6-13",
  "/superpowers-oficina-descobertas-2-6", "/superpowers-oficina-descobertas-6-17",
];

test("Super NeuroPad Game, Sonda, OBS, OBSERVA-TEA e os dez roteiros Superpowers abrem o destaque; reconhecimento e cognitivos vêm logo depois", () => {
  // Inserção deliberada (PR Superpowers): os dez roteiros entram logo abaixo de OBSERVA-TEA-2A6.
  assert.deepEqual(featuredNavigation.slice(0, 20).map((item) => item.href), [
    GAME_ROUTE, "/testes-diretos", OBS_ROUTE, "/observa-tea-2a6", ...SUPERPOWERS_ROUTES,
    VISUAL_ROUTE, COGNITIVE_ROUTE, "/pacientes", "/agenda", "/laudo-neuroped", "/receita-c1",
  ]);
});

test("Super NeuroPad Game abre a pré-consulta guiada e mantém as quatro abas de origem", () => {
  const sections = navSections.filter((section) => section.items.some((item) => item.href === GAME_ROUTE));
  assert.deepEqual(sections.map((section) => section.title), ["PRÉ-CONSULTA GUIADA"]);
  assert.equal(sections[0].items[0].href, GAME_ROUTE, "primeiro item da pré-consulta guiada");
  const featured = featuredNavigation.filter((item) => item.href === GAME_ROUTE);
  assert.equal(featured.length, 1);
  assert.equal(featured[0].tone, "priority");
  assert.equal(featured[0].label, "Super NeuroPad Game");
  assert.equal(navigablePages.filter((item) => item.href === GAME_ROUTE).length, 1);
  for (const source of ["/testes-diretos", OBS_ROUTE, VISUAL_ROUTE, COGNITIVE_ROUTE]) {
    assert.equal(featuredNavigation.some((item) => item.href === source), true, `${source} continua em destaque`);
  }
});

test("testes cognitivos por faixa etária têm acesso prioritário e o mesmo nome no destaque", () => {
  const sections = navSections.filter((section) =>
    section.items.some((item) => item.href === COGNITIVE_ROUTE),
  );
  assert.deepEqual(sections.map((section) => section.title), ["TRIAGEM E FERRAMENTAS"]);
  const sectionItems = navSections.flatMap((section) => section.items)
    .filter((item) => item.href === COGNITIVE_ROUTE);
  const featuredItems = featuredNavigation.filter((item) => item.href === COGNITIVE_ROUTE);
  assert.equal(sectionItems.length, 1);
  assert.equal(featuredItems.length, 1);
  assert.equal(sectionItems[0].label, "Testes cognitivos por faixa etária");
  assert.equal(featuredItems[0].label, sectionItems[0].label);
  assert.equal(featuredItems[0].tone, "priority");
  assert.equal(navigablePages.filter((item) => item.href === COGNITIVE_ROUTE).length, 1);
});

test("por faixa etária (ditado e leitura) tem acesso prioritário e o mesmo nome no destaque, fora do topo fixo", () => {
  const sections = navSections.filter((section) =>
    section.items.some((item) => item.href === READING_DICTATION_ROUTE),
  );
  assert.deepEqual(sections.map((section) => section.title), ["TRIAGEM E FERRAMENTAS"]);
  const sectionItems = navSections.flatMap((section) => section.items)
    .filter((item) => item.href === READING_DICTATION_ROUTE);
  const featuredItems = featuredNavigation.filter((item) => item.href === READING_DICTATION_ROUTE);
  assert.equal(sectionItems.length, 1);
  assert.equal(featuredItems.length, 1);
  assert.equal(sectionItems[0].label, "Leitura e ditado");
  assert.deepEqual(sectionItems[0].aliases, ["Por faixa etária"]);
  assert.equal(featuredItems[0].label, sectionItems[0].label);
  assert.equal(featuredItems[0].tone, "priority");
  assert.equal(navigablePages.filter((item) => item.href === READING_DICTATION_ROUTE).length, 1);
  // Fora do topo fixo (slice(0, 9)) travado no teste acima: não pode empurrar
  // nenhum daqueles nove itens para fora da faixa de destaque principal.
  assert.equal(featuredNavigation.slice(0, 9).some((item) => item.href === READING_DICTATION_ROUTE), false);
});

test("reconhecimento visual tem acesso prioritário e uma única entrada por superfície", () => {
  const featured = featuredNavigation.filter((item) => item.href === VISUAL_ROUTE);
  const sections = navSections.flatMap((section) => section.items).filter((item) => item.href === VISUAL_ROUTE);
  assert.equal(featured.length, 1);
  assert.equal(sections.length, 1);
  assert.equal(featured[0].tone, "priority");
  assert.equal(featured[0].label, "Reconhecimento Visual");
  assert.equal(sections[0].label, "Teste de Reconhecimento Visual");
  assert.equal(navigablePages.filter((item) => item.href === VISUAL_ROUTE).length, 1);
});

test("OBS tem um único item de seção e o mesmo nome no destaque", () => {
  const sections = navSections.filter((section) =>
    section.items.some((item) => item.href === OBS_ROUTE),
  );
  assert.deepEqual(sections.map((section) => section.title), ["PRÉ-CONSULTA GUIADA"]);
  const sectionItems = navSections.flatMap((section) => section.items)
    .filter((item) => item.href === OBS_ROUTE);
  const featuredItems = featuredNavigation.filter((item) => item.href === OBS_ROUTE);
  assert.equal(sectionItems.length, 1);
  assert.equal(featuredItems.length, 1);
  assert.equal(sectionItems[0].label, "OBS-10 · Pré-Consulta");
  assert.equal(featuredItems[0].label, sectionItems[0].label);
});

test("Conexões mantém Secretaria e Conecta e retira os serviços encerrados da navegação", () => {
  assert.deepEqual(
    featuredNavigation.filter((item) => item.tone === "connection")
      .map((item) => item.href).sort(),
    ["/marcacao", "/conecta"].sort(),
  );
  for (const href of ["/eletroencefalograma", "/nesplora/"]) {
    assert.equal(navSections.some((section) => section.items.some((item) => item.href === href)), false, href);
    assert.equal(navigablePages.some((item) => item.href === href), false, href);
    assert.equal(findNavigationMatch(href), undefined, href);
  }
});

test("rotas duplicadas no destaque ativam a seção real, inclusive com query e hash", () => {
  for (const [path, title] of [
    [OBS_ROUTE, "PRÉ-CONSULTA GUIADA"],
    [`#${OBS_ROUTE}/?origem=atalho`, "PRÉ-CONSULTA GUIADA"],
    ["/testes-diretos", "TRIAGEM E FERRAMENTAS"],
    [VISUAL_ROUTE, "TRIAGEM E FERRAMENTAS"],
    [`#${VISUAL_ROUTE}?origem=atalho`, "TRIAGEM E FERRAMENTAS"],
    ["/pacientes/registro-sintetico", "ATENDIMENTO"],
    ["/conecta", "ACOMPANHAMENTO CLÍNICO"],
  ]) {
    assert.equal(findNavigationMatch(path)?.section.title, title, path);
  }
});

test("preferência pela seção não vence uma rota de destaque mais específica", () => {
  // Uma subrota futura no destaque deve ganhar da seção pai /pacientes.
  // Usa as coleções reais que o matcher consulta e restaura após a assertiva.
  const patient = featuredNavigation.find((item) => item.href === "/pacientes")!;
  const specific = { ...patient, href: "/pacientes/resumo-sintetico" };
  featuredNavigation.push(specific);
  try {
    const match = findNavigationMatch(`${specific.href}/detalhes?origem=teste`);
    assert.equal(match?.item, specific);
    assert.equal(match?.section.title, "DESTAQUES");
  } finally {
    featuredNavigation.splice(featuredNavigation.indexOf(specific), 1);
  }
});

test("aliases de instrumentos continuam resolvendo para seus destinos clínicos", () => {
  assert.equal(findNavigationMatch("/cognitive-lab/registro-sintetico")?.item.href, "/testes-diretos");
  assert.equal(findNavigationMatch("/generic-scale/mchat")?.item.href, "/filtro");
  assert.equal(findNavigationMatch("/rota-inexistente-sintetica"), undefined);
});

test("DIRECT-5 é uma estação clínica destacada com rota própria e sem duplicação no catálogo", () => {
  const featured = featuredNavigation.filter(item => item.href === "/direct5");
  assert.equal(featured.length, 1);
  assert.equal(featured[0].tone, "priority");
  assert.notEqual(featured[0].hero, true);
  assert.equal(featuredNavigation.slice(0, 9).some(item => item.href === "/direct5"), false);
  const heroes = featuredNavigation.filter(item => item.tone !== "connection")
    .filter((item, index) => index === 0 || item.hero);
  assert.deepEqual(heroes.map(item => item.href), ["/super-neuropad-game", "/dyslexia-risk"]);
  assert.equal(findNavigationMatch("/direct5")?.section.title, "TRIAGEM E FERRAMENTAS");
  assert.equal(navigablePages.filter(item => item.href === "/direct5").length, 1);
});

test("cada atividade da coleção abre por um Destaque clínico próprio", () => {
  assert.equal(guidedActivities.length, 21);
  assert.equal(new Set(guidedActivities.map(guidedActivityHref)).size, 21);
  for (const activity of guidedActivities) {
    const href = guidedActivityHref(activity);
    const shortcuts = featuredNavigation.filter(row => row.href === href);
    assert.equal(shortcuts.length, 1, href);
    if (activity.superpowersTabId) assert.equal(featuredNavigation.some(row => row.href === `/atividades-guiadas/${activity.id}`), false, href);
    assert.match(shortcuts[0].label, / · /, href);
    assert.equal(shortcuts[0].tone, "priority", href);
    assert.equal(findNavigationMatch(href)?.item.href, href);
  }
});

test("os atalhos de atividades não deslocam os dois últimos ícones do menu compacto", () => {
  assert.deepEqual(featuredNavigation.slice(-2).map(item => item.href), ["/marcacao", "/conecta"]);
});
