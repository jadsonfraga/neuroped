// Área da família, envio de arquivo: falha visível, sem envio duplo,
// acessível por teclado e coerente com o limite do servidor (1 MB).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("client/src/pages/area-familia.tsx", "utf8");
const shared = readFileSync("shared/family-access.ts", "utf8");

assert.match(shared, /maxUploadBytes: 1_000_000/, "limite do servidor abaixo do teto de linha do D1");
assert.doesNotMatch(page, /até 10 MB/, "a tela não promete 10 MB");
assert.match(page, /prepareFamilyUpload\(\s*file,\s*FAMILY_ACCESS_LIMITS\.maxUploadBytes/, "o cliente usa o mesmo limite do servidor");
assert.doesNotMatch(page, /type="file"[^>]*className="hidden"/s, "input de arquivo não pode ser display:none");
assert.match(page, /className="sr-only"/, "input de arquivo visualmente oculto, mas focável");
assert.match(page, /aria-label="Tipo de arquivo"/, "select do tipo com nome acessível");
assert.match(page, /input\.value = ""/, "mesmo arquivo pode ser escolhido de novo");
const upload = page.slice(page.indexOf("async function onUploadFile"), page.indexOf("if (!token) {"));
assert.match(upload, /try \{[\s\S]*catch \(e\)[\s\S]*setError/, "falha do envio aparece para a família");
assert.match(upload, /setUploadBusy\(true\)[\s\S]*finally \{\s*setUploadBusy\(false\)/, "sem envio duplo enquanto sobe");
assert.match(page, /role="status" aria-live="polite"/, "sucesso anunciado");
assert.equal((page.match(/\{error && <p role="alert"/g) ?? []).length, 2, "erros da área anunciados a leitores de tela");
console.log("✓ área da família: envio de arquivo com limite coerente, erro visível e acessível");
