// Item 20 (dossiê 11/12): a busca global abria ~400 itens sem termo e não
// explicava o que alcança em cada rota. Contrato: sem termo, nada de lista
// completa; escopo visível e coerente entre rota pública e clínica.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const palette = readFileSync("client/src/components/CommandPalette.tsx", "utf8");

test("paleta: escalas, páginas e 'nenhum resultado' só aparecem com termo de busca", () => {
  assert.match(palette, /privateToolsAllowed && queryReady && \(\s*<CommandGroup heading="Escalas">/);
  assert.match(palette, /\{queryReady && <CommandGroup heading="Páginas">/);
  assert.match(palette, /\{queryReady && <CommandEmpty>/);
  assert.doesNotMatch(palette, /^\s*<CommandEmpty>/m, "estado vazio sem termo não pode dizer 'nenhum resultado'");
});

test("paleta: escopo explicado e ligado ao campo de busca", () => {
  assert.match(palette, /aria-describedby="command-palette-scope"/);
  assert.match(palette, /id="command-palette-scope"[\s\S]{0,200}\{scopeText\}/);
});

test("escopo: texto por superfície e limiar único", async () => {
  const scope = await import("../../client/src/lib/commandPaletteScope.ts");
  assert.equal(scope.COMMAND_PALETTE_MIN_QUERY, 2);
  assert.equal(scope.commandPaletteQueryReady(""), false);
  assert.equal(scope.commandPaletteQueryReady("a"), false);
  assert.equal(scope.commandPaletteQueryReady("ad"), true);
  const pub = scope.commandPaletteScopeText({ publicSurface: true, canOpenPatients: true });
  assert.match(pub, /páginas públicas/);
  assert.doesNotMatch(pub, /desta clínica/, "rota pública não promete pacientes");
  const clinic = scope.commandPaletteScopeText({ publicSurface: false, canOpenPatients: true });
  assert.match(clinic, /páginas, escalas e pacientes desta clínica/);
  const noPatients = scope.commandPaletteScopeText({ publicSurface: false, canOpenPatients: false });
  assert.match(noPatients, /Pacientes não estão disponíveis para este perfil/);
  for (const text of [pub, clinic, noPatients]) assert.match(text, /ao menos 2 letras/);
});
