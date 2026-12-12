// Comandos da aplicadora (pausar, desfazer, encerrar, reiniciar) exigem segurar o botão:
// um toque de criança não apaga registro nem encerra a partida.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("client/src/pages/super-neuropad-game.tsx", "utf8");
const hud = page.slice(page.indexOf("function Hud("), page.indexOf("function RepeatToggle"));

test("HUD: pausar, desfazer, encerrar e reiniciar usam AdultHoldButton", () => {
  for (const handler of ["onPause", "onUndo", "onFinish", "onRestart"]) {
    assert.match(hud, new RegExp(`<AdultHoldButton[^>]*onHold=\\{${handler}\\}`), `${handler} sem gesto de adulto`);
    assert.doesNotMatch(hud, new RegExp(`<ArcadeButton[^>]*onClick=\\{${handler}\\}[^>]*>\\s*<(Undo2|Flag|RotateCcw)`), `${handler} ainda dispara por toque`);
  }
});

test("AdultHoldButton: ação só após o tempo, toque rápido apenas orienta, teclado também segura", () => {
  const body = page.slice(page.indexOf("function AdultHoldButton"), page.indexOf("function ShapeArt"));
  assert.match(page, /export const ADULT_HOLD_MS = 1000/);
  assert.match(body, /window\.setTimeout\(\(\) => \{[^}]*onHold\(\)/);
  assert.match(body, /onClick=\{\(event\) => event\.preventDefault\(\)\}/);
  assert.match(body, /onPointerLeave=\{cancel\}/);
  assert.match(body, /event\.key === "Enter" \|\| event\.key === " "/);
  assert.match(body, /aria-description=\{holdLabel\}/);
});
