// Antes (18/12/2026) este teste garantia o tratamento da assinatura
// decorativa no modo escuro. Desde 30/12/2026 a assinatura saiu da Sobre por
// decisão do Dr. Jadson; o contrato passa a ser que nenhuma regra de estilo
// nem imagem de assinatura volte à página, em nenhum dos dois temas.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const sobre = read("client/src/pages/sobre.tsx");
assert.doesNotMatch(sobre, /np-signature-decorative|drJadsonSignatureDecorative/, "a Sobre não tem imagem de assinatura");
const css = read("client/src/styles/signature-shell.css");
assert.doesNotMatch(css, /np-signature-decorative/, "sem regra de estilo para assinatura, nem no claro nem no escuro");

console.log("✓ Sobre sem assinatura nos dois temas");
