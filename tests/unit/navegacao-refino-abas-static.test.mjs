// Refino das abas (11/12/2026): legibilidade sem mudar a navegação.
// Prova estática de que o dock móvel mantém os mesmos quatro destinos, na
// mesma ordem e com os mesmos nomes, e que o rótulo das abas não volta a
// ficar abaixo de 11px (antes: .57rem = 9,1px no acabamento App Store).
import assert from "node:assert/strict";
import fs from "node:fs";

const dock = fs.readFileSync("client/src/components/MobilePrimaryDock.tsx", "utf8");
const finishCss = fs.readFileSync("client/src/styles/app-store-finish.css", "utf8");

const items = [...dock.matchAll(/label: "([^"]+)",\s*href: "([^"]+)"/g)].map(
  ([, label, href]) => `${label}→${href}`,
);
assert.deepEqual(
  items,
  ["Início→/", "Prontuário→/pacientes", "Clínica→/filtro", "Agenda→/agenda"],
  "o dock mantém os mesmos destinos, nomes e ordem",
);

function px(value) {
  const m = /^([\d.]+)(px|rem)$/.exec(value.trim());
  assert.ok(m, `unidade não reconhecida: ${value}`);
  return m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
}

const componentSize = /text-\[([\d.]+(?:px|rem))\] font-semibold leading-none/.exec(dock);
assert.ok(componentSize, "classe de tamanho do rótulo do dock");
assert.ok(px(componentSize[1]) >= 11, `rótulo do dock no componente com ${componentSize[1]}`);

const block = /\[data-testid='mobile-primary-dock'\] button \{([^}]*)\}/.exec(finishCss);
assert.ok(block, "bloco de acabamento dos botões do dock");
const finishSize = /font-size:\s*([^;!]+)/.exec(block[1]);
assert.ok(finishSize, "font-size do acabamento do dock");
assert.ok(px(finishSize[1]) >= 11, `rótulo do dock no acabamento com ${finishSize[1]}`);

console.log("PASS: dock com os mesmos destinos e rótulos legíveis (>= 11px)");
