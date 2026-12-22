import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote C, formulários: a sonda de formulários mediu em
// /verificar um campo sem rótulo acessível — o <label> "Hash esperado" não
// tinha htmlFor e o Input não tinha id (o campo vizinho, do PDF, já usa o
// par id/htmlFor). Contrato: o campo do hash usa o mesmo par
// id="verificar-hash-esperado" + htmlFor, sem mudar texto, placeholder nem
// comportamento.

const page = fs.readFileSync("client/src/pages/verificar.tsx", "utf8");

assert.match(
  page,
  /<label htmlFor="verificar-hash-esperado"/,
  "verificar: label 'Hash esperado' associada via htmlFor",
);
assert.match(
  page,
  /<Input\s+id="verificar-hash-esperado"/,
  "verificar: Input do hash com id associado",
);
assert.match(page, /data-testid="input-expected-hash"/, "verificar: testid preservado");

console.log("visual-v2-lote-c-verificar-static: OK");
