#!/usr/bin/env node
/**
 * Gera functions/api/superpowers/_content.generated.ts a partir dos roteiros
 * autorais em shared/superpowers/content/*.html (fonte única).
 *
 * O digest SHA-256 não entra no módulo: a função o calcula a partir do HTML a cada resposta.
 * O audit de acesso reprova hashes de 64 caracteres hexadecimais em código, por tratá-los como
 * possível PIN fixo.
 *
 *   node scripts/superpowers/build-content.mjs          grava o módulo
 *   node scripts/superpowers/build-content.mjs --check  falha se o módulo estiver desatualizado
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CONTENT_DIR = join(ROOT, "shared", "superpowers", "content");
export const OUTPUT_FILE = join(ROOT, "functions", "api", "superpowers", "_content.generated.ts");

const strictUtf8 = new TextDecoder("utf-8", { fatal: true });

export function docIdFor(fileName) {
  return basename(fileName, extname(fileName)).toLowerCase();
}

export function readDocs(dir = CONTENT_DIR) {
  const names = readdirSync(dir).filter((name) => name.endsWith(".html")).sort();
  const ids = new Set();
  return names.map((name) => {
    const bytes = readFileSync(join(dir, name));
    const html = strictUtf8.decode(bytes);
    const id = docIdFor(name);
    if (ids.has(id)) throw new Error(`superpowers: id duplicado (${id})`);
    ids.add(id);
    if (!/^\s*<!doctype html>/i.test(html)) throw new Error(`superpowers: ${name} sem <!doctype html>`);
    if (!/<\/html>\s*$/i.test(html)) throw new Error(`superpowers: ${name} não termina em </html>`);
    const title = html.match(/<title>([^<]+)<\/title>/i)?.[1]?.trim();
    if (!title) throw new Error(`superpowers: ${name} sem <title>`);
    return {
      id,
      file: name,
      title,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      html,
    };
  });
}

export function renderModule(docs) {
  const entries = docs.map((doc) => [
    `  ${JSON.stringify(doc.id)}: {`,
    `    file: ${JSON.stringify(doc.file)},`,
    `    title: ${JSON.stringify(doc.title)},`,
    `    html: ${JSON.stringify(doc.html)},`,
    "  },",
  ].join("\n")).join("\n");
  return [
    "// Gerado por scripts/superpowers/build-content.mjs a partir de shared/superpowers/content/.",
    "// Não editar à mão: altere o HTML-fonte e rode `npm run superpowers:build`.",
    "",
    "export interface SuperpowersDoc {",
    "  readonly file: string;",
    "  readonly title: string;",
    "  readonly html: string;",
    "}",
    "",
    "export const SUPERPOWERS_DOCS: Readonly<Record<string, SuperpowersDoc>> = {",
    entries,
    "};",
    "",
  ].join("\n");
}

function main(argv) {
  const expected = renderModule(readDocs());
  if (argv.includes("--check")) {
    let current = "";
    try {
      current = readFileSync(OUTPUT_FILE, "utf8");
    } catch {
      // Arquivo ausente conta como desatualizado.
    }
    if (current !== expected) {
      console.error("superpowers: _content.generated.ts desatualizado. Rode `npm run superpowers:build`.");
      process.exitCode = 1;
      return;
    }
    console.log("superpowers: módulo gerado em dia.");
    return;
  }
  writeFileSync(OUTPUT_FILE, expected, "utf8");
  console.log(`superpowers: módulo gravado em ${OUTPUT_FILE}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
