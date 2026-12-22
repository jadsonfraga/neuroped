import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote C, causa S2/prontuario: a expansão da auditoria de
// contraste em pixel real mediu o placeholder "Selecionar..." dos selects do
// prontuário a 3,47:1 (mínimo AA 4,5:1) no tema claro. Causa no componente
// compartilhado: o SelectTrigger pinta o placeholder com
// text-muted-foreground/75 — o token de texto secundário a 75% de opacidade
// sobre o fundo do card cai abaixo do AA. Contrato: placeholder de select
// usa o token cheio (text-muted-foreground), sem modificador de opacidade.

const select = fs.readFileSync("client/src/components/ui/select.tsx", "utf8");

assert.doesNotMatch(
  select,
  /data-\[placeholder\]:text-muted-foreground\/\d+/,
  "select: placeholder não pode usar muted-foreground com opacidade reduzida (< AA)",
);
assert.match(
  select,
  /data-\[placeholder\]:text-muted-foreground(?![\w/-])/,
  "select: placeholder usa text-muted-foreground cheio",
);

console.log("visual-v2-lote-c-select-static: OK");
