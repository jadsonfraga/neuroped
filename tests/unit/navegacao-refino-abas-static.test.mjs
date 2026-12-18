// Refino das abas (11/12/2026) provava os destinos e a legibilidade da
// barra inferior. Ordem do titular de 16/12/2026: a barra saiu
// definitivamente — "deixe tudo só na sidebar". O contrato novo é a
// ausência da barra e os mesmos quatro destinos vivos na sidebar.
import assert from "node:assert/strict";
import fs from "node:fs";

assert.ok(
  !fs.existsSync("client/src/components/MobilePrimaryDock.tsx"),
  "a barra de navegação inferior não pode voltar",
);
const app = fs.readFileSync("client/src/App.tsx", "utf8");
assert.ok(!app.includes("MobilePrimaryDock"), "o app não pode montar a barra inferior");

const navigation = fs.readFileSync("client/src/data/navigation.ts", "utf8");
for (const [label, href] of [
  ["Início", "/"],
  ["Prontuários", "/pacientes"],
  ["Filtro de Escalas", "/filtro"],
  ["Agenda da clínica", "/agenda"],
]) {
  assert.match(
    navigation,
    new RegExp(`href: "${href}"[^}]*label: "${label}"|label: "${label}"[^}]*href: "${href}"`),
    `a sidebar mantém o destino ${label} (${href})`,
  );
}

const finishCss = fs.readFileSync("client/src/styles/app-store-finish.css", "utf8");
assert.ok(!finishCss.includes("mobile-primary-dock"), "acabamento sem regras da barra removida");

console.log("PASS: sem barra inferior; destinos Início/Prontuário/Clínica/Agenda vivos na sidebar");
