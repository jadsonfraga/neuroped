// Comandos da aplicadora (pausar, desfazer, encerrar, reiniciar) exigem o gesto de adulto
// compartilhado (useAdultHold): um toque de criança não apaga registro nem encerra a partida.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const page = readFileSync("client/src/pages/super-neuropad-game.tsx", "utf8");
const hud = page.slice(page.indexOf("function Hud("), page.indexOf("function RepeatToggle"));

test("HUD: pausar, desfazer, encerrar e reiniciar usam AdultHoldButton", () => {
  for (const handler of ["onPause", "onUndo", "onFinish", "onRestart"]) {
    assert.match(hud, new RegExp(`<AdultHoldButton[^>]*onHold=\\{${handler}\\}`), `${handler} sem gesto de adulto`);
  }
  assert.doesNotMatch(hud, /<ArcadeButton[^>]*onClick=\{(onUndo|onFinish|onRestart)\}/);
});

test("AdultHoldButton reaproveita useAdultHold (sem lógica de segurar duplicada)", () => {
  const body = page.slice(page.indexOf("function AdultHoldButton"), page.indexOf("function ShapeArt"));
  assert.match(page, /import \{ adultHoldHint, useAdultHold \} from "@\/hooks\/useAdultHold"/);
  assert.match(body, /useAdultHold\(onHold, true\)/);
  assert.doesNotMatch(body, /setTimeout/);
});

const read = (path: string) => readFileSync(path, "utf8");

test("outras telas da criança: Encerrar partida (dislexia), busca visual e pausa dos opcionais exigem segurar", () => {
  const dys = read("client/src/features/dyslexia-risk/game/DyslexiaGame.tsx");
  assert.match(dys, /<AdultHoldButton[^>]*onHold=\{[^]*?Encerrar partida<\/AdultHoldButton>/);
  const vs = read("client/src/features/super-neuropad/VisualSearchBonusPanel.tsx");
  assert.match(vs, /<AdultHoldButton[^>]*onHold=\{\(\) => setRunning\(false\)\}>Encerrar sem registro<\/AdultHoldButton>/);
  assert.match(vs, /<AdultHoldButton[^>]*onHold=\{\(\) => setPaused/);
  assert.match(page, /<AdultHoldButton[^>]*onHold=\{\(\) => \{ softTap\(\); setPausado\(true\)/);
  assert.match(read("client/src/components/AdultHoldButton.tsx"), /useAdultHold\(onHold, true\)/);
});
