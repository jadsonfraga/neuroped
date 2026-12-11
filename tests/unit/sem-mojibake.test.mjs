/**
 * Falha se algum arquivo de texto versionado tiver mojibake (UTF-8 lido como
 * Latin-1/Windows-1252 e regravado) ou o caractere de substituição U+FFFD.
 * Também falha se um arquivo de código ou texto não for UTF-8 válido.
 * Detector em scripts/lib/mojibake.mjs.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname } from "node:path";
import { test } from "node:test";
import { findMojibake } from "../../scripts/lib/mojibake.mjs";

const TEXT_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".json", ".md", ".css", ".html",
  ".yml", ".yaml", ".txt", ".csv", ".py", ".sql", ".sh", ".toml", ".svg",
]);

function trackedFiles() {
  return execFileSync("git", ["ls-files", "-z"], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 })
    .split("\0")
    .filter(Boolean);
}

test("detector acusa mojibake real e poupa português e IPA legítimos", () => {
  const latin1 = (value) => Buffer.from(value, "utf8").toString("latin1");
  for (const original of ["Clínico", "Correções", "AVALIAÇÃO", "— travessão", "🧠 Fluxograma", "→", "nº 5"]) {
    assert.equal(findMojibake(latin1(original)).length, 1, `${original} lido como Latin-1 é acusado`);
  }
  assert.equal(findMojibake("Hist\u00C3\u00B3rico").length, 1);
  assert.equal(findMojibake("\u00F0\u0178\u201D\u00B4 CR\u00C3\u008DTICO").length, 1, "emoji lido como Windows-1252");
  assert.equal(findMojibake("valor inv\uFFFDlido").length, 1, "caractere de substituição");
  for (const legit of ["AVALIAÇÃO", "ÂNGULO", "Ângela", "fricativa /ð/ em \"ðə\"", "nº 5 · 30 °C", "à vista", "ação, emoção"]) {
    assert.deepEqual(findMojibake(legit), [], `${legit} é texto legítimo`);
  }
});

test("nenhum arquivo de texto versionado contém mojibake ou UTF-8 inválido", () => {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const offenders = [];
  for (const file of trackedFiles()) {
    let bytes;
    try {
      bytes = readFileSync(file);
    } catch {
      continue; // submódulo, link ou arquivo removido na árvore de trabalho
    }
    const isText = TEXT_EXTENSIONS.has(extname(file).toLowerCase());
    if (!isText && bytes.subarray(0, 8000).includes(0)) continue; // binário
    let text;
    try {
      text = decoder.decode(bytes);
    } catch {
      if (isText) offenders.push(`${file}: não é UTF-8 válido`);
      continue;
    }
    for (const hit of findMojibake(text)) offenders.push(`${file}:${hit.line} ${hit.sample}`);
  }
  assert.deepEqual(offenders, [], `mojibake encontrado:\n${offenders.join("\n")}`);
});
