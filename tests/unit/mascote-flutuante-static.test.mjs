// Frente "mascote cortado" (avaliação 7,5→9,0, 18/12/2026): o mascote
// flutuante (Nino) nascia com deslocamento negativo à direita (-right-1)
// e a animação de entrada partia de x=14 — nas capturas da inspeção ao
// vivo ele aparecia cortado pela borda da tela. Contrato: nenhum
// deslocamento negativo, entrada sem overshoot para fora, mascote mantido.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../../client/src/components/PageMascotDecor.tsx", import.meta.url), "utf8");

assert.match(src, /np-mascot-nino/, "o mascote flutuante continua existindo");
assert.doesNotMatch(src, /np-mascot-nino fixed -right-/, "o mascote não pode nascer com deslocamento negativo para fora da tela");
assert.match(src, /np-mascot-nino fixed right-2/, "o mascote deve ficar ancorado dentro da tela (right-2 na base)");
assert.doesNotMatch(src, /initial=\{reduceMotion \? false : \{ opacity: 0, x: 14/, "a entrada não pode partir de x=14 (overshoot para a borda)");

// Auditoria 23/12/2026, P2: na CAA o guia flutuante cobria o aviso de sessão.
assert.match(src, /routesWithoutFloatingGuide = \["\/caa"\]/, "a CAA não mostra o guia flutuante");
assert.match(src, /!routesWithoutFloatingGuide\.includes\(pathname\)/, "showGlobalNino respeita a lista sem guia");

console.log("✓ mascote flutuante: ancorado dentro da tela, sem deslocamento negativo nem overshoot de entrada");
