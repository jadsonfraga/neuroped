// Tour dos pais (Espaço das Famílias) — contrato estático executável sem dependências.
// Garante: 6 passos espelhando a série aprovada "App NeuroPed para pais",
// travas comerciais/clínicas (sem promessa de agendamento online, diagnóstico,
// escore ou resultado automático; sem EEG/Nesplora) e o comportamento de
// primeira visita / pular / fechar / rever.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const data = read("client/src/data/parentTour.ts");
const component = read("client/src/components/ParentTour.tsx");
const css = read("client/src/components/ParentTour.css");
const familia = read("client/src/pages/familia.tsx");
const all = `${data}\n${component}`;

// --- Estrutura: exatamente 6 passos, cada um com título, benefício, cena e destino ---
const stepIds = [...data.matchAll(/id: "(boas-vindas|faixas|escalas-casa|documentos|evolucao|recepcao)"/g)].map((m) => m[1]);
assert.deepEqual(
  stepIds,
  ["boas-vindas", "faixas", "escalas-casa", "documentos", "evolucao", "recepcao"],
  "a tour precisa ter os 6 passos da série, nesta ordem",
);
for (const field of ["title:", "benefit:", "scene:", "href:"]) {
  assert.equal(
    (data.match(new RegExp(field, "g")) || []).length >= 6,
    true,
    `cada passo precisa de ${field}`,
  );
}

// --- Travas: nada de promessa proibida em nenhum texto da tour ---
const forbidden = [
  /agend\w* (online|pelo app|aqui)/i,
  /reserve (seu|um|o) hor[aá]rio/i,
  /marque sua consulta (aqui|pelo app|online)/i,
  /resultado (autom[aá]tico|imediato) da escala/i,
  /diagn[oó]stico (garantido|autom[aá]tico|pelo app)/i,
  /\bEEG\b/,
  /Nesplora/i,
  /eletroencefalograma/i,
];
for (const pattern of forbidden) {
  assert.ok(!pattern.test(all), `texto proibido na tour: ${pattern}`);
}

// --- Travas positivas: os limites certos aparecem em linguagem simples ---
assert.match(data, /recep[çc][ãa]o/i, "a tour precisa apontar a recepção como canal de agendamento");
assert.match(data, /WhatsApp/, "o passo da recepção precisa citar o WhatsApp da recepção");
assert.match(data, /quem (interpreta|avalia|conversa)/i, "escalas: a interpretação é do médico, não do app");
assert.match(data, /n[ãa]o substitui/i, "a tour precisa declarar que não substitui a consulta");

// --- Comportamento: primeira visita, pular, fechar sem reabrir, rever ---
assert.match(data, /np_tour_pais_v1_done/, "chave de 'já viu' versionada");
assert.match(component, /Pular/, "precisa ter botão Pular");
assert.match(component, /Próximo/, "precisa ter botão Próximo");
assert.match(component, /Começar a explorar/, "o último passo fecha explorando o espaço");
assert.match(component, /aria-label/, "controles com rótulo acessível");
assert.match(css, /prefers-reduced-motion/, "animação precisa respeitar prefers-reduced-motion");
assert.match(familia, /ParentTour/, "a página das famílias precisa montar a tour");
// Decisão do autor (30/12/2026): a tour só abre quando a família pede.
assert.doesNotMatch(familia, /setTimeout\(\(\) => setTourOpen\(true\)/, "a tour não abre sozinha na primeira visita");
assert.match(familia, /hasSeenParentTour/, "o rótulo do botão depende de já ter visto");
assert.match(familia, /Ver o tour do app/, "quem nunca viu tem o botão para ver a tour");
assert.match(familia, /Rever o tour/, "precisa existir o botão de rever a tour");
assert.match(familia, /markParentTourSeen/, "fechar/pular/concluir marca como vista");

// --- Vídeo/cena: cada passo tem cena animada própria e a marca do Dr. Jadson aparece ---
for (const scene of ["welcome", "growth", "checklist", "documents", "chart", "chat"]) {
  assert.match(component, new RegExp(`case "${scene}"`), `cena animada ausente: ${scene}`);
}
assert.match(component, /neuroped-logo/, "a logo do Dr. Jadson Fraga aparece nas cenas da tour");
assert.match(component, /mascot/i, "o mascote aparece nas cenas da tour");
// O <image> do SVG não tem papel ARIA: rótulo nele é atributo proibido
// (axe aria-prohibited-attr). O nome acessível fica no <svg role="img">.
assert.doesNotMatch(component, /<image\b[^>]*aria-label/, "<image> dentro do SVG não pode levar aria-label");

console.log("parent-tour-static: OK (6 passos, travas e comportamento conferidos)");
