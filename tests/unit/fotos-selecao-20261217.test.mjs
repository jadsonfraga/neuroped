// Seleção profissional de fotos de 17/12/2026 — contrato estático.
//
// Cinco fotos escolhidas pelo Dr. Jadson para posições nomeadas. Três são
// novas no acervo (jaleco/escudo, diplomas, terno cinza) e viajam no envelope
// SVG com WebP embutido, padrão das levas de 12–13/12/2026. Duas das fotos
// reenviadas em 17/12 são as MESMAS já publicadas em 13/12 (polo gesticulando
// = scrubMarinho; escrevendo = escrevendoMarinho): nada de duplicar arquivo
// nem registro — as posições novas (boas-vindas da /familia e cabeçalho do
// Editor de Laudos) reaproveitam os assets existentes.
//
// Rodar: node --test tests/unit/fotos-selecao-20261217.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const read = (rel) => readFileSync(join(root, rel), "utf8");

const NOVAS = [
  {
    file: "attached_assets/images/dr-jadson-capa-jaleco-escudo.svg",
    key: "capaJalecoEscudo",
    id: "dr-capa-jaleco-escudo",
  },
  {
    file: "attached_assets/images/dr-jadson-sobre-diplomas.svg",
    key: "sobreDiplomas",
    id: "dr-sobre-diplomas",
  },
  {
    file: "attached_assets/images/dr-jadson-editorial-terno-cinza.svg",
    key: "editorialTernoCinza",
    id: "dr-editorial-terno-cinza",
  },
];

const DUPLICADAS = [
  "attached_assets/images/dr-jadson-familias-polo.svg",
  "attached_assets/images/dr-jadson-clinica-escrevendo.svg",
];

test("os três arquivos novos existem como envelope SVG com WebP embutido e peso enxuto", () => {
  for (const foto of NOVAS) {
    const abs = join(root, foto.file);
    assert.ok(existsSync(abs), `arquivo ausente: ${foto.file}`);
    const svg = read(foto.file);
    assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), `${foto.file}: envelope SVG inválido`);
    assert.ok(svg.includes('href="data:image/webp;base64,'), `${foto.file}: sem WebP embutido`);
    assert.ok(svg.trimEnd().endsWith("</svg>"), `${foto.file}: envelope não fecha`);
    const bytes = statSync(abs).size;
    assert.ok(bytes <= 90_000, `${foto.file}: ${bytes} bytes, acima do teto de 90 KB`);
  }
});

test("as fotos reenviadas NÃO viraram arquivo nem chave duplicados", () => {
  for (const file of DUPLICADAS) {
    assert.ok(!existsSync(join(root, file)), `duplicata criada: ${file}`);
  }
  const brand = read("client/src/components/BrandAssets.tsx");
  assert.ok(!brand.includes("familiasPolo"), "chave duplicada familiasPolo em BrandAssets");
  assert.ok(!brand.includes("clinicaEscrevendo"), "chave duplicada clinicaEscrevendo em BrandAssets");
});

test("BrandAssets registra as três fotos novas (import, photography e registry com legenda)", () => {
  const brand = read("client/src/components/BrandAssets.tsx");
  for (const foto of NOVAS) {
    assert.ok(brand.includes(`from "@assets/images/${foto.file.split("/").pop()}"`), `import ausente: ${foto.key}`);
    assert.ok(brand.includes(`${foto.key}:`), `chave photography ausente: ${foto.key}`);
    assert.ok(brand.includes(`id: "${foto.id}"`), `registry sem id: ${foto.id}`);
  }
  assert.ok(brand.includes('group: "Fotografia aprovada 2026-12-17"'), "grupo 2026-12-17 ausente no registry");
});

test("capa de entrada mostra a foto do jaleco com escudo, com alt em pt-BR", () => {
  const cover = read("client/src/components/EntryCover.tsx");
  assert.ok(cover.includes("brandAssets.photography.capaJalecoEscudo"), "EntryCover sem a foto da capa");
  assert.ok(cover.includes("martelo de reflexos"), "alt da capa sem descrição da foto");
  const css = read("client/src/components/EntryCover.css");
  assert.ok(css.includes(".entry-cover__photo"), "EntryCover.css sem o estilo da foto");
});

test("Sobre: foto principal é a do jaleco/escudo e a segunda é a dos diplomas", () => {
  const sobre = read("client/src/pages/sobre.tsx");
  assert.ok(sobre.includes("brandAssets.photography.capaJalecoEscudo"), "Sobre sem a foto principal nova");
  assert.ok(sobre.includes("brandAssets.photography.sobreDiplomas"), "Sobre sem a foto dos diplomas");
  assert.ok(sobre.includes("Formação e credibilidade"), "legenda da foto dos diplomas ausente");
});

test("Espaço das Famílias: boas-vindas com a foto do polo (asset scrubMarinho reaproveitado)", () => {
  const familia = read("client/src/pages/familia.tsx");
  assert.ok(familia.includes("brandAssets.photography.scrubMarinho"), "/familia sem a foto do polo");
  assert.ok(familia.includes("gesticulando em conversa"), "alt da foto das famílias ausente");
});

test("Editor de Laudos: foto do escrevendo (asset reaproveitado) só na interface, nunca no documento", () => {
  const laudo = read("client/src/pages/laudo-neuroped.tsx");
  assert.ok(laudo.includes("brandAssets.photography.escrevendoMarinho"), "laudo sem a foto do cabeçalho");
  assert.ok(laudo.includes('data-testid="laudo-autor"'), "byline do autor ausente no Editor de Laudos");
  // A foto é da interface: o miolo de geração/PDF não pode referenciá-la.
  const gerador = read("client/src/lib/laudo/gerador.ts");
  assert.ok(!gerador.includes("escrevendoMarinho"), "foto vazou para o gerador do laudo");
});

test("qualidade: a seção de destaque cita a seleção de 17/12/2026", () => {
  const qualidade = read("client/src/pages/qualidade.tsx");
  assert.ok(qualidade.includes("seleção de 17/12/2026"), "/qualidade sem a menção à seleção nova");
});

test("nenhuma das três fotos novas aparece em tela de tarefa da criança (features)", () => {
  const featuresDir = join(root, "client/src/features");
  if (!existsSync(featuresDir)) return;
  const keys = NOVAS.map((f) => f.key);
  const stack = [featuresDir];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) stack.push(p);
      else if (/\.(tsx?|css)$/.test(entry.name)) {
        const txt = readFileSync(p, "utf8");
        for (const key of keys) {
          assert.ok(!txt.includes(key), `${p} referencia ${key} — foto fora do lugar (tela da criança)`);
        }
      }
    }
  }
});
