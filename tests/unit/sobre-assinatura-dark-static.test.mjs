// Frente "assinatura no modo escuro" (avaliação 7,5→9,0, 18/12/2026): a
// assinatura decorativa da Sobre é um JPEG de tinta escura sobre fundo
// branco. No modo claro o fundo se funde ao cartão; no escuro virava um
// bloco branco destoante (confirmado na inspeção ao vivo). Contrato: a
// imagem ganha tratamento SOMENTE no escuro (inversão + mistura screen,
// que dissolve o branco e deixa o traço claro), no mesmo lugar, com a
// legenda intacta — e nada muda no modo claro.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

const sobre = read("client/src/pages/sobre.tsx");
assert.match(sobre, /drJadsonSignatureDecorative/, "a assinatura decorativa deve continuar na Sobre");
assert.match(sobre, /np-signature-decorative/, "a imagem da assinatura precisa da classe de tratamento do modo escuro");
assert.match(sobre, /Assinatura decorativa, sem validade para documentos\./, "a legenda da assinatura não pode mudar");

const css = read("client/src/styles/signature-shell.css");
const darkRule = css.match(/\.dark \.np-signature-decorative\s*\{([^}]*)\}/);
assert.ok(darkRule, "falta a regra .dark para a assinatura decorativa");
assert.match(darkRule[1], /invert\(1\)/, "o tratamento do escuro precisa inverter a imagem (o branco sai, o traço fica)");
assert.match(darkRule[1], /mix-blend-mode:\s*screen/, "a mistura screen dissolve o fundo invertido sobre o cartão escuro");
const lightRules = [...css.matchAll(/(^|\n)\.np-signature-decorative\s*\{([^}]*)\}/g)];
for (const rule of lightRules) {
  assert.doesNotMatch(rule[2], /invert|mix-blend-mode/, "o modo claro não pode ganhar filtro nem mistura");
}

console.log("✓ assinatura decorativa da Sobre: tratamento só no modo escuro, legenda e lugar intactos");
