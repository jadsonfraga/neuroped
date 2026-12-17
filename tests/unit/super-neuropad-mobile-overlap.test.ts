// Auditoria de 21/10/2026: no celular o botão de ajuda cobria os controles de resposta (a barra inferior do app foi removida em 16/12/2026)
// durante a partida, e o cabeçalho fixo cobria o topo da tela depois de rolar até o jogo.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("client/src/pages/super-neuropad-game.tsx", "utf8");
// Consolidação B1 (2026-12-17): flow-os.css virou seção de
// styles/signature-shell.css, sem alteração de conteúdo; o teste lê a seção.
const shellCssAll = readFileSync("client/src/styles/signature-shell.css", "utf8");
const flowMarker = "/* ===== origem: flow-os.css ===== */";
const flowStart = shellCssAll.indexOf(flowMarker);
assert.ok(flowStart >= 0, "seção flow-os ausente em signature-shell.css");
const flowNext = shellCssAll.indexOf("/* ===== origem:", flowStart + flowMarker.length);
const css = shellCssAll.slice(flowStart, flowNext === -1 ? undefined : flowNext);

test("partida: o botão de ajuda sai enquanto o jogo está em andamento e volta depois (a barra inferior foi removida em 16/12/2026)", () => {
  assert.match(page, /classList\.toggle\("np-task-running", screen === "play"\)/);
  assert.match(page, /return \(\) => document.body\.classList\.remove\("np-task-running"\)/);
  const block = css.slice(css.indexOf("body.np-task-running"));
  assert.match(block, /body\.np-task-running \[data-testid="button-floating-help"\]/);
  assert.match(block, /display: none !important/);
  assert.doesNotMatch(css, /mobile-primary-dock/, "sem regras da barra inferior removida");
  // Só no shell compacto (até 1023 px); a regra mora dentro do @media do celular.
  const media = css.slice(0, css.indexOf("body.np-task-running"));
  assert.ok(media.lastIndexOf("@media screen and (max-width: 1023px)") > media.lastIndexOf("@media print"), "regra dentro do @media do celular");
});

test("tela: rolar até o jogo deixa o topo abaixo do cabeçalho fixo do celular (4 rem)", () => {
  const root = /data-testid="super-neuropad-game"/.exec(page);
  assert.ok(root);
  const tag = page.slice(page.lastIndexOf("<div", root.index), root.index);
  assert.match(tag, /scroll-mt-20/);
  assert.match(tag, /lg:scroll-mt-4/);
});
