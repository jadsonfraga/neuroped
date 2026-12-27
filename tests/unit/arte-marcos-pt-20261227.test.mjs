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
// 27/12/2026 (pedido dele: "Mostrar a imagem inteira"): a arte não é recortada.
const read = (rel) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
assert.match(read("client/src/pages/marcos-desenvolvimento.tsx"), /<AreaIllustration area="marcos" full \/>/, "Marcos: faixa mostra a arte inteira");
const css = read("client/src/components/AreaIllustration.css");
assert.match(css, /\.np-area-illustration\.np-area-illustration--full \{[^}]*aspect-ratio: 960 \/ 536;/, "faixa inteira segue a proporção da arte");
assert.match(css, /\.np-area-illustration--full \.np-area-illustration-img \{\s*object-fit: contain;/, "faixa inteira sem recorte");
assert.match(read("client/src/pages/plano-intervencao.tsx"), /aspect-\[960\/536\][^"]*"[\s\S]{0,80}object-contain/, "Plano de intervenção: arte inteira");
console.log("✓ banner de Marcos do Desenvolvimento em português (arte aprovada)");
