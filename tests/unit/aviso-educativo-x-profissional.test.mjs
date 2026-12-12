import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Dossiê 11/12/2026: "Uso educativo" só nas áreas públicas e educativas;
// a área profissional tem aviso próprio, que não se diz educativo.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const layout = readFileSync(resolve(root, "client/src/components/Layout.tsx"), "utf8");
const css = readFileSync(resolve(root, "client/src/styles/visual-reset.css"), "utf8");

assert.match(layout, /const showEducationalNotice = !isAuthenticated \|\| isVisitor \|\| isPublicRoute\(location\);/);
assert.match(layout, /\{showEducationalNotice \? \(/);
const edu = layout.slice(layout.indexOf('data-testid="aviso-uso-educativo"'), layout.indexOf('data-testid="aviso-uso-profissional"'));
const pro = layout.slice(layout.indexOf('data-testid="aviso-uso-profissional"'), layout.indexOf("</aside>", layout.indexOf('data-testid="aviso-uso-profissional"')));
assert.match(edu, /Uso educativo — não substitui avaliação/);
assert.match(pro, /aria-label|Ferramenta de apoio ao profissional de saúde/);
assert.doesNotMatch(pro, /educativ|educação/i, "o aviso profissional não pode se dizer educativo");
assert.match(pro, /Termos de Uso e Aviso Legal/);
assert.match(css, /aside\[aria-label="Aviso de uso profissional"\],\s*#main-content aside\[aria-label="Aviso de finalidade educativa"\] \{/);
console.log("✓ aviso educativo nas áreas públicas e aviso profissional na área autenticada");
