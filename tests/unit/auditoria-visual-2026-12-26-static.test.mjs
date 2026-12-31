import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Auditoria visual de 26/12/2026 (itens 1 a 4): travas contra regressão.
const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// 1. Pré-retorno: nada pré-preenchido vira relato da família no resumo.
// O texto do resumo mora em lib/preRetornoResumo.ts desde 30/12/2026; a página continua sendo lida.
const pre = read("client/src/pages/pre-retorno.tsx") + "\n" + read("client/src/lib/preRetornoResumo.ts");
for (const setter of ["Anos", "Meses", "Evolucao", "Sono", "Comportamento", "Escola", "Alimentacao", "Comunicacao", "Crises", "Medicacao"]) {
  assert.match(pre, new RegExp(`set${setter}\\] = useState\\(""\\)`), `pré-retorno: ${setter} deve começar em branco`);
}
assert.match(pre, /<option value="">Não informado<\/option>/, "pré-retorno: seletores têm opção em branco");
for (const field of ["evolucao", "sono", "comportamento", "escola", "alimentacao", "comunicacao", "crises", "medicacao"]) {
  assert.match(pre, new RegExp(`\\$\\{record\\.${field} \\|\\| "Não informad[oa]"\\}`), `pré-retorno: resumo mostra ${field} vazio como não informado`);
}

// 2. Pré-retorno: vincular a paciente só com sessão da equipe.
assert.match(pre, /ageValidation\.isValid && canSaveToProntuario && \(\s*<div className="space-y-2" data-testid="pre-retorno-salvar-prontuario">/, "pré-retorno: SaveToPatient só com permissão de gravar");
  assert.match(pre, /const canSaveToProntuario = isAuthenticated && \(/, "pré-retorno: exige sessão");
  assert.match(pre, /roleHasPermission\(activeClinic\.role, "clinical\.write"\)/, "pré-retorno: exige clinical.write no modo remoto");

// 3a. Verificação de documento com acentos.
const ver = read("client/src/pages/verificar.tsx");
for (const ok of ["Verificação de documento", "Validação recomendada para farmácia", "Documento íntegro", "Não confere", "impressão digital"]) {
  assert.ok(ver.includes(ok), `verificar: falta "${ok}"`);
}
assert.doesNotMatch(ver, />[^<{]*\b(Verificacao|Validacao|farmacia|tambem|possivel|comparacao|juridica|integro|Nao)\b/, "verificar: texto visível sem acento");

// 3b. Piso de 44px não deforma checkbox/radio/switch Radix.
const shell = read("client/src/styles/signature-shell.css");
const floors = shell.match(/:where\(#main-content\) button:where\([^{]*\),/g) || [];
assert.equal(floors.length, 2, "duas seções com o piso de 44px");
for (const f of floors) {
  for (const role of ["checkbox", "radio", "switch"]) assert.ok(f.includes(`:not([role="${role}"])`), `piso de 44px não pode atingir role=${role}`);
}

// 4. Área da família: Enter envia, erro anunciado, volta ao portal.
const area = read("client/src/pages/area-familia.tsx");
const loginBranch = area.slice(area.indexOf("Área da família</h1>"), area.indexOf("Voltar ao Portal da família") + 40);
assert.match(loginBranch, /<form[\s\S]*onSubmit=/, "área da família: login dentro de <form>");
assert.match(loginBranch, /type="submit"/, "área da família: botão Entrar é submit");
assert.match(loginBranch, /role="alert"/, "área da família: erro anunciado");
assert.match(loginBranch, /href="#\/portal-familia"/, "área da família: volta ao portal");
const portal = read("client/src/pages/portal-familia.tsx");
assert.match(portal, /login e código na consulta/, "portal explica o acesso por login e código");

// 6. Área da família sem <main> aninhado; selo do PageHero livre do guia flutuante no xl.
assert.doesNotMatch(area, /<main[\s>]/, "área da família: não abre outro <main> dentro do app");
const hero = read("client/src/components/PageHero.tsx");
assert.match(hero, /xl:mr-24 xl:flex"\s*aria-label="Identidade institucional NeuroPed SDG"/, "PageHero: selo afastado do guia flutuante");

// Lote 2 (26/12, "Implemente"): textos públicos, busca, páginas de link e tour.
const lgpd = read("client/src/pages/lgpd-consent.tsx");
assert.doesNotMatch(lgpd, /\bbackend\b/, "consentimento: sem jargão backend no texto público");
const missao = read("client/src/pages/missao-saude.tsx");
assert.doesNotMatch(missao, /à qualquer/, "Missão Saúde: sem crase antes de qualquer");
const ajuda = read("client/src/pages/ajuda.tsx");
assert.match(ajuda, /data-testid="ajuda-aviso-login"/, "ajuda: avisa que ferramentas clínicas pedem login");
assert.match(ajuda, /Android \(Chrome\)/, "ajuda: ensina instalar no Android");
assert.match(ajuda, /iPhone \(Safari\)/, "ajuda: mantém a instrução do iPhone (só por soma)");
const orient = read("client/src/pages/orientacao-parental.tsx");
assert.match(orient, /id: "epilepsia",\s*title: "Epilepsia",\s*emoji: "🧠"/, "orientação: Epilepsia com ícone próprio, diferente do TDAH");
const palette = read("client/src/components/CommandPalette.tsx");
assert.match(palette, /\{hasQuery && <CommandEmpty>Nenhum resultado encontrado\.<\/CommandEmpty>\}/, "busca: sem 'nenhum resultado' antes de digitar");
const portalHtml = read("client/public/portal.html");
assert.match(portalHtml, /id="error-help"[^>]*>Se o link chegou incompleto ou expirou, peça um novo à recepção/, "portal.html: link inválido orienta pedir novo");
const presenca = read("client/public/presenca.js");
assert.match(presenca, /Se ele chegou incompleto, peça um novo à recepção\./, "presença: link incompleto orienta pedir novo");
const app = read("client/src/App.tsx");
assert.match(app, /showOnboarding && isRootRoute && !coverVisible &&\s*professionalSignedIn;/, "entrada: tour espera a capa fechar e só abre com sessão profissional (31/12)");
assert.match(app, /<AuthProvider>\s*<ProfessionalSessionBridge onChange=\{setProfessionalSignedIn\} \/>/, "entrada: a sessão profissional chega ao App pela ponte");

// 29/12/2026, decisão dele ("Esconder preço"): /planos sem preço nem Criar conta até os termos finais.
const planos = read("client/src/pages/planos.tsx");
assert.match(read("client/src/lib/vendaAberta.ts"), /export const VENDA_ABERTA = false;/, "venda fechada até os termos finais");
assert.match(planos, /import \{ VENDA_ABERTA \} from "@\/lib\/vendaAberta";/, "planos: usa a chave única da venda");
assert.match(planos, /\{VENDA_ABERTA \? \(<>[\s\S]*data-testid="plan-price"[\s\S]*data-testid="plan-coming-soon"/, "planos: preço só com venda aberta");
assert.match(planos, /\{VENDA_ABERTA && \([\s\S]{0,80}<Link href="\/cadastro" data-testid="link-signup">/, "planos: Criar conta só com venda aberta");

// 30/12/2026, decisão dele (opção 2): definição única "ferramenta clínica de apoio" nas telas do app.
// Textos jurídicos (termos, termos de uso versionados) não foram reescritos aqui.
const gate = read("client/src/components/AvisoLegalGate.tsx");
assert.match(gate, /ferramenta clínica de apoio/, "aviso de entrada: definição única");
assert.doesNotMatch(gate, /exclusivamente educativa\n\s*<\/strong>/, "aviso de entrada: sem 'exclusivamente educativa'");
const layoutSrc = read("client/src/components/Layout.tsx");
assert.match(layoutSrc, /"Ferramenta clínica de apoio — não substitui avaliação, diagnóstico ou conduta profissional\."/, "aviso do rodapé: definição única");
assert.doesNotMatch(layoutSrc, /"Uso educativo — /, "aviso do rodapé: sem 'Uso educativo'");
assert.match(read("client/src/pages/acessibilidade.tsx"), /NeuroPed — ferramenta clínica de apoio em neuropediatria\./, "acessibilidade: definição única");
assert.match(read("client/src/pages/sobre-neuroped.tsx"), /<strong>ferramenta clínica de apoio<\/strong>/, "como funciona: definição única");

console.log("✓ auditoria visual 26/12: pré-retorno em branco, bloco de equipe protegido, acentos, checkbox login da família, sem main aninhado e selo livre");
