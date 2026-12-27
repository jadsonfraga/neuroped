import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

// 27/12/2026: Dr. Jadson aprovou a arte original em português do banner de
// Marcos do Desenvolvimento (a anterior tinha título e legendas em inglês).
// Trocar a imagem exige nova aprovação dele.
const file = new URL("../../attached_assets/images/child-development.webp", import.meta.url);
const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
assert.equal(hash, "f6450f45e2c27d8f4e27ecdc0e0c60ec81cadc651140dbb5732641bae936ad1f", "child-development.webp: arte em português aprovada em 27/12/2026");
console.log("✓ banner de Marcos do Desenvolvimento em português (arte aprovada)");
