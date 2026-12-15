import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSidebarNavigation, featuredNavigation, isMenuVisible, navSections, navigablePages } from "../../client/src/data/navigation";
import { COMMAND_PALETTE_CAPS, filterAndCap } from "../../client/src/lib/commandPaletteSearch";
import { isPublicRoute } from "../../client/src/lib/publicRoutes";

const pages = (result: ReturnType<typeof buildSidebarNavigation>) =>
  [...result.shortcuts, ...result.sections.flatMap(section => section.items)];
const catalog = [...featuredNavigation, ...navSections.flatMap(section => section.items)].filter(isMenuVisible);
const hrefs = (items: typeof catalog) => items.map(item => item.href);
const unique = (items: typeof catalog) => [...new Set(hrefs(items))].sort();

test("barra não perde rotas antigas, remove repetições e respeita filtro público/privado", () => {
  for(const allowed of [() => true, (href:string) => href !== "/agenda" && href !== "/observa-tea-2a6", () => false]) {
    const result = pages(buildSidebarNavigation(allowed,false));
    assert.deepEqual(hrefs(result).sort(),unique(catalog.filter(item=>allowed(item.href))));
  }
  const publicSidebar = buildSidebarNavigation(isPublicRoute,true);
  assert.equal(publicSidebar.shortcuts.length,0);
  assert.deepEqual(hrefs(pages(publicSidebar)).sort(),unique(navSections.flatMap(section=>section.items).filter(item=>isMenuVisible(item)&&isPublicRoute(item.href))));
});

test("nomes novos, anteriores, aliases e termos sem acento acham o destino no índice real", () => {
  const displayed = pages(buildSidebarNavigation(()=>true,false));
  const withoutAccent = (s:string) => s.normalize("NFD").replace(/\p{M}/gu,"");
  const look = (query:string) => filterAndCap(navigablePages,query,page=>
    `${page.label} ${page.description ?? ""} ${(page.aliases ?? []).join(" ")}`,COMMAND_PALETTE_CAPS.pages).shown;
  for (const row of displayed) {
    const historical = catalog.filter(item=>item.href===row.href);
    const terms = new Set([row.label, ...historical.map(i=>i.label), ...historical.flatMap(i=>i.aliases ?? [])]);
    for(const term of terms) for(const query of [term, withoutAccent(term)]) {
      assert.equal(look(query).filter(item=>item.href===row.href).length,1,`${query}: ${row.href}`);
    }
  }
});

test("Portais e Suporte distingue apresentação do médico e finalidade do app", () => {
  const support = buildSidebarNavigation(() => true, false).sections.find(section => section.title === "PORTAIS E SUPORTE");
  assert.ok(support);
  assert.equal(support.items.find(item => item.href === "/sobre")?.label, "Conhecer o Dr. Jadson");
  assert.equal(support.items.find(item => item.href === "/sobre-neuroped")?.label, "Como funciona o NeuroPed");
});

test("Acessibilidade é um link comum, logo após Ajuda, sem destaque próprio", () => {
  const sidebar = buildSidebarNavigation(() => true, false);
  const support = sidebar.sections.find(section => section.title === "PORTAIS E SUPORTE");
  assert.ok(support);
  const help = support.items.findIndex(item => item.href === "/ajuda");
  assert.ok(help >= 0);
  const accessibility = support.items[help + 1];
  assert.equal(accessibility?.href, "/acessibilidade");
  assert.equal(accessibility?.tone, undefined);
  assert.ok(!sidebar.shortcuts.some(item => item.href === "/acessibilidade"));
});
