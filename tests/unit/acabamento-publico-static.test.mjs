// Acabamento de páginas públicas: título da aba volta ao normal depois da
// barreira de acesso; /verificar avisa quando não lê o arquivo e anuncia o
// resultado; /exclusao-de-conta envia por Enter e anuncia a resposta.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const gate = readFileSync("client/src/components/PrivateGate.tsx", "utf8");
assert.match(gate, /const previousTitle = document\.title;\s*document\.title = "NeuroPed — área médica \(acesso restrito\)";\s*return \(\) => \{\s*document\.title = previousTitle;/, "título restaurado ao sair da barreira");

const verificar = readFileSync("client/src/pages/verificar.tsx", "utf8");
assert.match(verificar, /\} catch \{\s*setReadError\(/, "falha de leitura do PDF aparece");
assert.match(verificar, /role="alert"[^>]*>\{readError\}/);
assert.match(verificar, /<div aria-live="polite"/, "resultado anunciado");

const exclusao = readFileSync("client/src/pages/exclusao-de-conta.tsx", "utf8");
assert.match(exclusao, /onSubmit=\{\(event\) => \{\s*event\.preventDefault\(\);\s*if \(canSubmit\) void submit\(\);/, "Enter envia só quando pode");
assert.equal((exclusao.match(/role=\{message\.kind === "ok" \? "status" : "alert"\}/g) ?? []).length, 2, "respostas anunciadas");
console.log("✓ acabamento público: título restaurado, /verificar com erro e aviso vivo, exclusão por Enter");
