import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — H2 do /portal-familia: a medição-base e o Lote B
// registraram H2 = NÃO porque o hero (PremiumVisualPanel + foto) não
// tem nenhuma ação principal no primeiro viewport; as ações da página
// vivem nos cards de "Como acessar", abaixo. Contrato desta frente:
// o painel premium aceita UMA ação opcional, e o Portal a usa uma única
// vez — o mesmo destino e o mesmo rótulo já consagrados para entrar na
// área da família ("/area-familia", "Entrar na área da família", como
// nas páginas BrincaMente e Inventário TEA) — sem remover nem mover os
// cards de "Como acessar" e sem texto novo de marketing.

const panel = fs.readFileSync("client/src/components/PremiumVisualPanel.tsx", "utf8");
const page = fs.readFileSync("client/src/pages/portal-familia.tsx", "utf8");

assert.match(panel, /action\?: React\.ReactNode/, "painel: prop opcional `action` (ReactNode)");
assert.match(panel, /\{action\}/, "painel: a ação é renderizada na coluna de texto do hero");
assert.match(
  panel,
  /mt-4 flex flex-wrap items-center gap-2/,
  "painel: a ação entra em fileira própria sob o subtítulo, sem disputar com o selo do rodapé",
);

const hero = page.slice(page.indexOf("<PremiumVisualPanel"), page.indexOf("/>", page.indexOf("<PremiumVisualPanel")));
assert.match(hero, /action=\{/, "portal: o hero recebe a ação (CTA no primeiro viewport — H2)");
assert.match(hero, /href="\/area-familia"/, "portal: destino é a área da família (/area-familia)");
assert.match(hero, /Entrar na área da família/, "portal: rótulo consagrado, sem texto novo de marketing");
assert.match(hero, /data-testid="portal-familia-hero-entrar"/, "portal: CTA do hero tem testid próprio");
assert.match(hero, /<Button asChild/, "portal: CTA reusa o componente Button do sistema");

assert.match(page, /Como acessar/, "portal: a seção 'Como acessar' permanece (cards não removidos)");
assert.match(page, /portal-familia-novo-link/, "portal: o card de novo link permanece intocado");
assert.equal(
  (page.match(/Entrar na área da família/g) ?? []).length,
  1,
  "portal: exatamente UM CTA primário de hero — nada duplicado na página",
);

console.log("visual-v2-portal-familia-cta-static: OK");
