import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const about = readFileSync("client/src/pages/sobre.tsx", "utf8");
for (const literal of [
  "CRM-PE", "25227", "17756", "33.158.207/0001-48",
  "(87) 9 9109-7371",
  "drjadsonfraga@proton.me", "@drjadsonfraganeuroped",
  "tel:+5587991097371", "https://wa.me/5587991097371",
]) assert.ok(about.includes(literal), "dados públicos devem ser visíveis: " + literal);
// WhatsApp da recepção confirmado pelo Dr. Jadson em 12/12/2026: (87) 99109-7371.
// O número antigo não pode voltar à página Sobre.
assert.ok(!about.includes("9105-5790") && !about.includes("5587991055790"), "número antigo de WhatsApp não pode voltar");
console.log("✓ Identificação e contatos institucionais explícitos na página Sobre");
