import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

/**
 * Trava o conteúdo clínico da Oficina de Descobertas 2–6: missões, instruções, limites, guia e
 * referências da aplicadora. A interface pode mudar; estes trechos não. Se um deles mudar,
 * a mudança precisa de revisão clínica e de novo registro aqui, não só de atualização do teste.
 */
const FILE = "shared/superpowers/content/Oficina-de-Descobertas-2-a-6.html";
const html = readFileSync(FILE, "utf8");
const sha = (text: string) => createHash("sha256").update(text).digest("hex");

const contentBlock = html.slice(html.indexOf("// Arte vetorial"), html.indexOf("const $=id=>")).trimEnd();
const decodeBlock = html.slice(html.indexOf("function decode(code)"), html.indexOf("const metas=")).trimEnd();
const guideBlock = html.match(/<details class="guide">[\s\S]*?<\/details>/)?.[0] ?? "";

// Impressões digitais do conteúdo aprovado no PR #1873 (head 250e12b), antes do piloto.
// Ficam em docs/audits (registro de proveniência), não no código do teste.
const EXPECTED = Object.fromEntries(
  readFileSync("docs/audits/oficina-2-6-impressoes.sha256", "utf8")
    .trim()
    .split("\n")
    .map((line) => line.split("  ").reverse()),
) as Record<"content" | "guide" | "decode", string>;

test("missões, instruções, guia e helpers clínicos permanecem byte a byte", () => {
  assert.ok(contentBlock.includes("const tasks=["), "bloco de missões não encontrado");
  assert.ok(guideBlock.includes("WISC‑V da Pearson"), "guia da aplicadora não encontrado");
  assert.equal(sha(contentBlock), EXPECTED.content, "missões, limites ou instruções mudaram");
  assert.equal(sha(guideBlock), EXPECTED.guide, "guia “Como aplicar” mudou");
  assert.equal(sha(decodeBlock), EXPECTED.decode, "desenho dos cartões mudou");
});

test("faixas de idade e rótulos de faixa seguem o contrato de 24 a 83 meses", () => {
  assert.match(html, /<select id="band">/);
  assert.equal((html.match(/<option value="\d">/g) ?? []).length, 5);
  assert.match(html, /id="age"[^>]*min="24"[^>]*max="83"/);
  assert.match(html, /bandFor=n=>Number\.isInteger\(n\)&&n>=24&&n<=83\?Math\.floor\(\(n-24\)\/12\):null/);
});

test("a oficina não usa rede, armazenamento do navegador nem fontes externas", () => {
  for (const forbidden of [/\bfetch\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /<script[^>]+src=/i, /<link[^>]+href=/i, /<img[^>]+src=/i]) {
    assert.doesNotMatch(html, forbidden, `proibido: ${forbidden}`);
  }
});

test("contrato de interface usado pelo teste de ponta a ponta e pela guarda de saída", () => {
  for (const id of ["returnAdult", "childTitle", "practice", "open", "add", "discard", "restart", "pause", "clearSelection", "listen", "phase", "finish", "copy", "reset", "report", "copyStatus", "missing", "counts", "presentState", "draftState", "ageHint", "closing"]) {
    assert.equal((html.match(new RegExp(`id="${id}"`, "g")) ?? []).length, 1, `id ${id} deve existir uma vez`);
  }
  assert.match(html, /<button id="returnAdult" class="exit">Voltar à aplicadora<\/button>/);
  // Ações só do adulto dentro da tela da criança exigem segurar (opt-in do guard compartilhado).
  assert.match(html, /<button id="finish" data-adult-hold="encerrar">/);
  assert.match(html, /<button id="phase" data-adult-hold="alternar o modelo" hidden>/);
});
