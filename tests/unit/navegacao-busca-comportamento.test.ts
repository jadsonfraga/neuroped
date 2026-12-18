// Navegação por tarefa — prova comportamental da busca (13/12/2026).
// Usa a MESMA função da paleta (filterAndCap) e o MESMO texto pesquisado
// (rótulo + descrição + aliases) sobre o catálogo real (navigablePages,
// que deduplica por href). Nome antigo, sigla e termo sem acento precisam
// achar a ferramenta certa UMA vez — nunca duplicar resultado.
import assert from "node:assert/strict";
import test from "node:test";
import { isMenuVisible, navigablePages } from "../../client/src/data/navigation";
import { filterAndCap, COMMAND_PALETTE_CAPS } from "../../client/src/lib/commandPaletteSearch";

const paletteText = (page: (typeof navigablePages)[number]) =>
  `${page.label} ${page.description ?? ""} ${(page.aliases ?? []).join(" ")}`;

function search(query: string) {
  return filterAndCap(navigablePages, query, paletteText, COMMAND_PALETTE_CAPS.pages);
}

test("'secretaria ia' (nome antigo) acha Contato e lista de espera uma única vez", () => {
  const { shown, total } = search("secretaria ia");
  assert.equal(total, 1);
  assert.equal(shown[0]?.href, "/marcacao");
  assert.equal(shown[0]?.label, "Contato e lista de espera");
});

test("'so tablet' (sem acento) acha Só tablet em primeiro, sem duplicar o item", () => {
  const { shown } = search("so tablet");
  assert.equal(shown[0]?.href, "/so-tablet");
  assert.equal(shown[0]?.label, "Só tablet");
  assert.equal(shown.filter((p) => p.href === "/so-tablet").length, 1);
});

test("'ditado' acha Leitura e ditado (/por-faixa-etaria)", () => {
  const { shown } = search("ditado");
  assert.ok(shown.some((p) => p.href === "/por-faixa-etaria"));
  assert.equal(shown.find((p) => p.href === "/por-faixa-etaria")?.label, "Leitura e ditado");
});

test("'renderizador' (nome antigo) acha PANT Studio · Gerar PDF uma única vez", () => {
  const { shown, total } = search("renderizador");
  assert.equal(total, 1);
  assert.equal(shown[0]?.href, "/renderizador");
  assert.equal(shown[0]?.label, "PANT Studio · Gerar PDF");
});

test("nenhuma busca devolve o mesmo href duas vezes", () => {
  for (const q of ["laudo", "agenda", "amanda", "filtro", "tablet", "receita"]) {
    const { shown } = search(q);
    const hrefs = shown.map((p) => p.href);
    assert.equal(new Set(hrefs).size, hrefs.length, `busca "${q}" duplicou resultado`);
  }
});

test("'filtro' mostra um ponto principal: /filtro (Filtro de Escalas)", () => {
  const { shown } = search("filtro de escalas");
  const principal = shown.filter((p) => p.href === "/filtro");
  assert.equal(principal.length, 1);
  assert.equal(principal[0]?.label, "Filtro de Escalas");
});

test("Amanda não confunde a rota comum com a experiência Circuito 60", () => {
  const { shown } = search("amanda 60");
  assert.equal(shown.find(p => p.href === "/amanda")?.label, "Amanda · Observação por idade");
});
test("triagem sem cadastro fica no menu e não duplica a busca genérica", () => {
  const triar = navigablePages.find(page => page.href === "/filtro-escalas");
  assert.ok(triar && isMenuVisible(triar));
  assert.equal(search("triar sem cadastrar").shown[0]?.href, "/filtro-escalas");
  assert.deepEqual(search("filtro de escalas").shown.filter(page => ["/filtro", "/filtro-escalas"].includes(page.href)).map(page => page.href), ["/filtro"]);
});
