import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { SUPERPOWERS_TABS, SUPERPOWERS_TOOLS } from "../../shared/superpowers/catalog";
import { buildSidebarNavigation, featuredNavigation, findNavigationMatch, isMenuVisible, navSections, navigablePages } from "../../client/src/data/navigation";
import { isKnownRoute } from "../../client/src/security/knownRoutes";
import { decideRouteAccess, isRouteSensitive } from "../../client/src/security/routeGuardPolicy";

const ROOT = resolve(import.meta.dirname, "..", "..");
const read = (relative: string) => readFileSync(resolve(ROOT, relative), "utf8");
const app = read("client/src/App.tsx");

// Pinado de propósito: trocar uma rota ou um nome exige mudar este teste junto.
const EXPECTED = [
  ["trilha-observacao-6-a-12", "/superpowers-trilha-6-12-ed1", "Trilha 6–12 · Edição 1 · Superpowers"],
  ["trilha-observacao-6-a-12-v2", "/superpowers-trilha-6-12-ed2", "Trilha 6–12 · Edição 2 · Superpowers"],
  ["trilha-observacao-6-a-12-v3", "/superpowers-trilha-6-12-ed3", "Trilha 6–12 · Edição 3 · Superpowers"],
  ["trilha-observacao-6-a-12-v4", "/superpowers-trilha-6-12-ed4", "Trilha 6–12 · Edição 4 · Superpowers"],
  ["trilha-observacao-6-a-12-v5", "/superpowers-trilha-6-12-ed5", "Trilha 6–12 · Edição 5 · Superpowers"],
  ["circuito-visual-2-a-6", "/superpowers-circuito-visual-2-6", "Circuito Visual 2–6 · Superpowers"],
  ["circuito-de-habilidades-2-a-6", "/superpowers-circuito-habilidades-2-6", "Circuito de Habilidades 2–6 · Superpowers"],
  ["circuito-de-habilidades-6-a-13", "/superpowers-circuito-habilidades-6-13", "Circuito de Habilidades 6–13 · Superpowers"],
  ["oficina-de-descobertas-2-a-6", "/superpowers-oficina-descobertas-2-6", "Oficina de Descobertas 2–6 · Superpowers"],
  ["oficina-de-descobertas-6-a-17", "/superpowers-oficina-descobertas-6-17", "Oficina de Descobertas 6–17 · Superpowers"],
] as const;

const ROUTES = EXPECTED.map(([, route]) => route);
const OBS_TEA_ROUTE = "/observa-tea-2a6";
const TRIAGEM = "TRIAGEM E FERRAMENTAS";

describe("Superpowers · catálogo de ferramentas", () => {
  it("cada aba tem exatamente uma ferramenta, com rota e nome pinados", () => {
    assert.deepEqual(
      SUPERPOWERS_TOOLS.map((tool) => [tool.tabId, tool.route, tool.name]),
      EXPECTED.map((row) => [...row]),
    );
    assert.deepEqual(
      SUPERPOWERS_TOOLS.map((tool) => tool.tabId).sort(),
      SUPERPOWERS_TABS.map((tab) => tab.id).sort(),
    );
    assert.equal(new Set(ROUTES).size, ROUTES.length, "rotas únicas");
  });

  it("App.tsx liga cada rota à página do roteiro correspondente", () => {
    for (const tool of SUPERPOWERS_TOOLS) {
      const declared = `<Route path="${tool.route}">{() => <SuperpowersToolPage toolId="${tool.tabId}" />}</Route>`;
      assert.equal(app.includes(declared), true, tool.route);
    }
  });

  it("o cabeçalho da página mostra o mesmo nome do catálogo", () => {
    assert.match(
      read("client/src/features/superpowers/SuperpowersToolPage.tsx"),
      /<h1[^>]*>\{tool\.name\}<\/h1>/,
    );
  });
});

describe("Superpowers · acesso por rota", () => {
  it("cada rota é conhecida pelo roteador e sensível (remote-only, como o hub)", () => {
    for (const route of ROUTES) {
      assert.equal(isKnownRoute(route), true, route);
      assert.equal(isRouteSensitive(route), true, route);
    }
  });

  it("admin, profissional e operator acessam; reader e visitor não; modo local nunca libera", () => {
    for (const route of ROUTES) {
      for (const userRole of ["admin", "professional", "operator"] as const) {
        assert.equal(
          decideRouteAccess({ path: route, accessMode: "remote", isAuthenticated: true, isLoading: false, userRole }),
          "allow",
          `${route} ${userRole}`,
        );
      }
      for (const userRole of ["reader", "visitor"] as const) {
        assert.equal(
          decideRouteAccess({ path: route, accessMode: "remote", isAuthenticated: true, isLoading: false, userRole }),
          "forbidden",
          `${route} ${userRole}`,
        );
      }
      assert.equal(
        decideRouteAccess({
          path: route, accessMode: "local", isAuthenticated: true, isLoading: false,
          userRole: "operator", localPinConfigured: true, localPinUnlocked: true,
        }),
        "forbidden",
        `${route} local`,
      );
    }
  });
});

describe("Superpowers · destaque e menu", () => {
  const triagem = navSections.find((section) => section.title === TRIAGEM);

  it("cada roteiro aparece uma vez em DESTAQUES e uma vez em TRIAGEM, com tom prioritário e o nome do catálogo", () => {
    assert.ok(triagem, "seção TRIAGEM existe");
    for (const tool of SUPERPOWERS_TOOLS) {
      const inFeatured = featuredNavigation.filter((item) => item.href === tool.route);
      const inTriagem = triagem.items.filter((item) => item.href === tool.route);
      assert.equal(inFeatured.length, 1, `${tool.route} em destaque`);
      assert.equal(inTriagem.length, 1, `${tool.route} em triagem`);
      assert.equal(inFeatured[0].tone, "priority", tool.route);
      assert.equal(inTriagem[0].tone, "priority", tool.route);
      assert.equal(inFeatured[0].label, tool.name, tool.route);
      assert.equal(inTriagem[0].label, tool.name, tool.route);
      assert.equal(navigablePages.filter((item) => item.href === tool.route).length, 1, tool.route);
    }
  });

  it("os dez roteiros formam um bloco contínuo logo abaixo de OBSERVA-TEA-2A6, em DESTAQUES e em TRIAGEM", () => {
    assert.ok(triagem, "seção TRIAGEM existe");
    for (const hrefs of [
      featuredNavigation.map((item) => item.href),
      triagem.items.map((item) => item.href),
    ]) {
      const start = hrefs.indexOf(OBS_TEA_ROUTE) + 1;
      assert.ok(start > 0, "OBSERVA-TEA-2A6 presente");
      assert.deepEqual(hrefs.slice(start, start + ROUTES.length), [...ROUTES], "bloco contínuo na ordem do catálogo");
    }
  });

  it("Edições 2 a 5 da Trilha 6–12 ficam fora do menu, mas a rota segue reconhecida; as demais continuam visíveis", () => {
    const hidden = ["/superpowers-trilha-6-12-ed2", "/superpowers-trilha-6-12-ed3", "/superpowers-trilha-6-12-ed4", "/superpowers-trilha-6-12-ed5"];
    for (const items of [featuredNavigation, triagem!.items]) {
      for (const route of ROUTES) {
        const item = items.find((entry) => entry.href === route)!;
        assert.equal(isMenuVisible(item), !hidden.includes(route), route);
      }
    }
    for (const route of hidden) assert.equal(findNavigationMatch(route)?.item.href, route, route);
    const sidebar = buildSidebarNavigation(() => true, false);
    const displayed = [...sidebar.shortcuts, ...sidebar.sections.flatMap((section) => section.items)];
    for (const route of ROUTES) {
      assert.equal(displayed.filter((item) => item.href === route).length, hidden.includes(route) ? 0 : 1, route);
      assert.equal(navigablePages.filter((item) => item.href === route).length, 1, `pesquisável: ${route}`);
    }
    assert.match(read("client/src/components/Layout.tsx"), /buildSidebarNavigation\(/, "Layout usa a projeção testada");
  });

  it("uma rota de roteiro cai na seção TRIAGEM, e o hub /superpowers continua separado", () => {
    for (const route of ROUTES) {
      const match = findNavigationMatch(route);
      assert.equal(match?.section.title, TRIAGEM, route);
      assert.equal(match?.item.href, route, route);
    }
    assert.equal(findNavigationMatch("/superpowers")?.item.href, "/superpowers");
  });
});
