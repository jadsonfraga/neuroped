// Navegação por tarefa (13/12/2026): nomes das abas dizem a tarefa que a
// pessoa veio fazer, sem mudar URL, permissão ou destino. Nomes antigos
// continuam encontráveis como aliases de busca (label+descrição+aliases
// entram no texto pesquisado do CommandPalette e da Home).
import assert from "node:assert/strict";
import fs from "node:fs";

const nav = fs.readFileSync("client/src/data/navigation.ts", "utf8");
const palette = fs.readFileSync("client/src/components/CommandPalette.tsx", "utf8");
const home = fs.readFileSync("client/src/pages/home.tsx", "utf8");

// --- Rótulos por tarefa (href preservado) ---
const expected = [
  ["/agenda", "Agenda da clínica"],
  ["/pacientes", "Prontuários"],
  ["/amanda", "Amanda 60 · Circuito de observação"],
  ["/avaliar-direto", "Escolher atividade por idade"],
  ["/por-faixa-etaria", "Leitura e ditado"],
  ["/marcacao", "Contato e lista de espera"],
  ["/laudo-neuroped", "Editor de laudos"],
  ["/laudo-um-clique", "Montar rascunho de laudo"],
  ["/renderizador", "PANT Studio · Gerar PDF"],
  ["/neuroacompanhamento", "Acompanhamento"],
];
for (const [href, label] of expected) {
  const re = new RegExp(`href: "${href}"[^}]{0,240}label: "${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"|label: "${label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"[^}]{0,240}href: "${href}"`);
  assert.match(nav, re, `${href} deve se chamar "${label}"`);
}

// Nomes antigos não voltam como rótulo de navegação.
for (const old of ["Secretaria IA", "Agenda & Gestão", "Pacientes / Prontuário"]) {
  assert.ok(!new RegExp(`label: "${old}"`).test(nav), `rótulo antigo "${old}" fora do menu`);
}

// --- Aliases: nome antigo segue como termo de busca ---
assert.match(nav, /aliases\?: string\[\]/, "NavItem declara aliases de busca");
for (const alias of ["Secretaria IA", "Por faixa etária", "Avaliar direto", "Agenda & Gestão"]) {
  assert.ok(nav.includes(`"${alias}"`), `alias "${alias}" preservado para busca`);
}
// Busca (palette e Home) pesquisa também os aliases.
assert.match(palette, /page\.aliases/, "CommandPalette inclui aliases no texto de busca");
assert.match(home, /page\.aliases/, "busca da Home inclui aliases");

// --- Mesma ferramenta, um ponto principal no menu ---
// /filtro-escalas abre a mesma FiltroPage (modo efêmero): some do menu,
// mas a rota e o item de busca continuam existindo.
assert.match(nav, /href: "\/filtro-escalas"[^}]*menuHidden: true|menuHidden: true[^}]*href: "\/filtro-escalas"/, "/filtro-escalas fora do menu, rota preservada");
assert.match(nav, /href: "\/filtro",\s*\n?\s*label: "Filtro de Escalas"/, "/filtro segue como ponto principal");

// --- Diferenciação por finalidade (descrições) ---
assert.match(nav, /href: "\/social-mind"[^}]*description: "[^"]*situações sociais/i, "Social Mind: situações sociais");
assert.match(nav, /href: "\/caa"[^}]*description: "[^"]*recurso de comunicação/i, "CAA apresentada como recurso de comunicação, não teste");
assert.match(nav, /href: "\/marcacao"[^}]*description: "[^"]*sem reserva/i, "contato/lista de espera sem reserva de horário");

console.log("PASS: navegação por tarefa — rótulos, aliases de busca e ponto principal único");
