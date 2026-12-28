import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote C, formulários: a sonda de formulários mediu em
// /pacientes o campo de busca sem rótulo acessível (só o placeholder
// "Buscar paciente..."). Placeholder não é rótulo: some ao digitar e não é
// anunciado de forma confiável. Contrato: o Input de busca
// (data-testid="input-search-patients") carrega aria-label próprio, sem
// mudar placeholder, valor nem comportamento da busca.

const page = fs.readFileSync("client/src/pages/pacientes.tsx", "utf8");

const testidAt = page.indexOf('data-testid="input-search-patients"');
assert.ok(testidAt > 0, "pacientes: Input de busca localizado");
const inputStart = page.lastIndexOf("<Input", testidAt);
const inputBlock = page.slice(inputStart, testidAt);
assert.match(inputBlock, /aria-label="Buscar paciente"/, "pacientes: busca com aria-label");

console.log("visual-v2-lote-c-pacientes-static: OK");
