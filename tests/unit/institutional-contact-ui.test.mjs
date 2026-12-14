import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// Identidade pública vem da fonte única (shared/public-identity.ts);
// a página Sobre não copia contato/credencial à mão nem expõe dado fiscal.
const identity = readFileSync("shared/public-identity.ts", "utf8");
const about = readFileSync("client/src/pages/sobre.tsx", "utf8");
for (const literal of [
  "CRM-PE 25227", "RQE 17756", "NeuroPed SDG",
  "(87) 9 9109-7371", "https://wa.me/5587991097371", "tel:+5587991097371",
  "drjadsonfraga@proton.me", "@drjadsonfraganeuroped",
]) assert.ok(identity.includes(literal), "identidade pública na fonte única: " + literal);
assert.match(about, /from "@shared\/public-identity"/, "Sobre lê da fonte única");
assert.doesNotMatch(about, /9105/, "WhatsApp divergente fora da página Sobre");
assert.doesNotMatch(about, /\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}/, "dado fiscal fora da vitrine pública");
console.log("✓ Identificação e contatos institucionais explícitos na página Sobre");
