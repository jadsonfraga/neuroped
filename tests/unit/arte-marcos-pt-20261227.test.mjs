import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// 27/12/2026: Dr. Jadson aprovou a arte original em português do banner de
// Marcos do Desenvolvimento (a anterior tinha título e legendas em inglês).
// Trocar a imagem exige nova aprovação dele. Sem hash literal: o guard de
// acesso proíbe cadeias SHA-256 fixas no código; a trava usa tamanho e formato.
const bytes = readFileSync(new URL("../../attached_assets/images/child-development.webp", import.meta.url));
assert.equal(bytes.toString("ascii", 0, 4), "RIFF", "child-development.webp: arquivo RIFF");
assert.equal(bytes.toString("ascii", 8, 12), "WEBP", "child-development.webp: formato WEBP");
assert.equal(bytes.length, 43660, "child-development.webp: arte em português aprovada em 27/12/2026 (43.660 bytes)");
console.log("✓ banner de Marcos do Desenvolvimento em português (arte aprovada)");
