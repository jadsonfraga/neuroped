// Camada B do Dossiê Visual Premium (2026-12-17) — contrato estático (B2/B3/B4).
// Garante os refinamentos médios sem tocar em rotas, fluxos ou conteúdo clínico:
// B2 cabeçalho-assinatura (PageHero) + estados vazios com mascote (EmptyState)
// nas telas clínicas principais · B3 ilustração contextual por área-mãe com o
// inventário existente, fora das telas proibidas · B4 ritmo na escala de tokens.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const page = (name) => read(`client/src/pages/${name}.tsx`);

// ── B2a · PageHero nas telas clínicas principais ─────────────────────────
// documentos.tsx e evolucao-escalas.tsx já usavam PageHero na base (pulados,
// registrados aqui para o contrato continuar cobrindo as sete telas-alvo).
const telasComPageHero = [
  "pacientes",
  "escalas-neuropsiquiatria",
  "biblioteca-instrumentos",
  "agenda",
  "documentos",
  "evolucao-escalas",
  "recepcao",
];
for (const tela of telasComPageHero) {
  const src = page(tela);
  assert.ok(
    src.includes('from "@/components/PageHero"') && src.includes("<PageHero"),
    `B2: ${tela}.tsx adota o PageHero (eyebrow + filete dourado)`,
  );
  assert.ok(src.includes("eyebrow="), `B2: ${tela}.tsx usa eyebrow no PageHero`);
}

// Título reaproveitado da própria tela (nada de texto novo inventado).
assert.ok(page("pacientes").includes('title="Meus Pacientes"'), "B2: pacientes mantém o título atual");
assert.ok(
  page("escalas-neuropsiquiatria").includes("escalas de neuropsiquiatria infantil"),
  "B2: escalas mantém o título atual (dinâmico)",
);
assert.ok(page("biblioteca-instrumentos").includes('title="Biblioteca de Instrumentos"'), "B2: biblioteca mantém o título atual");
assert.ok(page("agenda").includes('title="Agenda & Gestão"'), "B2: agenda mantém o título atual");
assert.ok(page("recepcao").includes('title="Painel da recepção"'), "B2: recepção mantém o título atual");

// ── B2b · EmptyState com mascote nos vazios das mesmas telas ─────────────
for (const tela of ["pacientes", "escalas-neuropsiquiatria", "biblioteca-instrumentos", "agenda", "recepcao"]) {
  const src = page(tela);
  assert.ok(
    src.includes('from "@/components/ui/VisualStates"') && src.includes("EmptyState"),
    `B2: ${tela}.tsx usa o EmptyState do sistema de estados`,
  );
  assert.ok(src.includes('mascot="vazio"') || src.includes('mascot={'), `B2: ${tela}.tsx usa o mascote no estado vazio`);
}
assert.ok(
  !page("biblioteca-instrumentos").includes("Nenhum instrumento corresponde aos filtros selecionados.</CardContent>") &&
    page("biblioteca-instrumentos").includes("Nenhum instrumento corresponde aos filtros selecionados."),
  "B2: biblioteca troca o texto seco pelo EmptyState mantendo a frase original",
);
assert.ok(
  page("recepcao").includes("Nenhuma pré-consulta salva neste dispositivo."),
  "B2: recepção mantém a frase original do vazio dentro do EmptyState",
);

// ── B3 · Ilustração contextual por área-mãe ──────────────────────────────
const areaIllustration = read("client/src/components/AreaIllustration.tsx");
assert.ok(existsSync(join(root, "client/src/components/AreaIllustration.css")), "B3: CSS escopado do componente existe");
assert.ok(areaIllustration.includes('aria-hidden="true"'), "B3: faixa é decorativa (aria-hidden)");
assert.ok(areaIllustration.includes('alt=""'), "B3: imagem decorativa com alt vazio");
assert.ok(areaIllustration.includes("brandAssets.illustrations"), "B3: usa somente o inventário de ilustrações existente");
for (const ativo of ["childAssessment", "heroBrain", "teamMultiprofessional", "childDevelopment", "mentalHealthChild"]) {
  assert.ok(areaIllustration.includes(ativo), `B3: inventário inclui ${ativo}`);
}
const areaCss = read("client/src/components/AreaIllustration.css");
assert.ok(areaCss.includes("object-fit: cover"), "B3: imagem em object-cover");
assert.ok(!areaCss.includes("@import"), "B3: CSS escopado não reimporta folhas globais");

const aplicacoesB3 = {
  "escalas-neuropsiquiatria": 'area="escalas"',
  neuropsicologia: 'area="neuropsicologia"',
  "avaliacao-multiprofissional": 'area="multiprofissional"',
  "marcos-desenvolvimento": 'area="marcos"',
  familia: 'area="familia"',
};
for (const [tela, uso] of Object.entries(aplicacoesB3)) {
  const src = page(tela);
  assert.ok(
    src.includes('from "@/components/AreaIllustration"') && src.includes(`<AreaIllustration ${uso}`),
    `B3: ${tela}.tsx aplica a faixa da sua área-mãe`,
  );
}

// Telas proibidas para a faixa: criança/resposta, trabalho denso e Sobre.
for (const proibida of [
  "brincando-e-aprendendo",
  "missao-saude",
  "neuropad-arena",
  "caa",
  "eye-lab",
  "prontuario",
  "paciente-detalhe",
  "sobre",
]) {
  const path = join(root, "client/src/pages", `${proibida}.tsx`);
  if (!existsSync(path)) continue;
  assert.ok(
    !readFileSync(path, "utf8").includes("AreaIllustration"),
    `B3: ${proibida}.tsx está fora da faixa ilustrativa`,
  );
}

// ── B4 · Ritmo de respiro na escala de tokens ────────────────────────────
// Nenhum valor arbitrário de espaçamento (px/rem solto) nos arquivos tocados.
const tocados = [
  ...telasComPageHero,
  "neuropsicologia",
  "avaliacao-multiprofissional",
  "marcos-desenvolvimento",
  "familia",
];
for (const tela of tocados) {
  const src = page(tela);
  assert.ok(
    !/(?:p|m|gap|space)(?:x|y|t|b|l|r|s|e)?-\[\d+(?:\.\d+)?(?:px|rem)\]/.test(src),
    `B4: ${tela}.tsx sem espaçamento arbitrário fora da escala de tokens`,
  );
}

// ── Travas ───────────────────────────────────────────────────────────────
const mainTsx = read("client/src/main.tsx");
assert.ok(!mainTsx.includes("AreaIllustration"), "Trava: main.tsx intocado (sem o componente novo)");
assert.ok(!mainTsx.includes("area-illustration"), "Trava: main.tsx intocado (sem o CSS novo)");

// Zero emoji novo nos arquivos tocados e no componente novo.
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
for (const tela of tocados) {
  assert.ok(!emojiRe.test(page(tela)), `Trava: ${tela}.tsx sem emoji`);
}
assert.ok(!emojiRe.test(areaIllustration), "Trava: AreaIllustration sem emoji");

console.log("camada-b-visual-static: OK");
