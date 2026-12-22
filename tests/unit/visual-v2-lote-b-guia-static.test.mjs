import assert from "node:assert/strict";
import fs from "node:fs";

// Missão Visual V2 — Lote B, causa (b): guia fixo × ferramenta no /filtro.
// Na medição-base, o Roteiro da Amanda aberto ocupava 1.554 px em 1440
// (4.010 px em 360) ANTES da ferramenta: as métricas do filtro só apareciam
// em y≈1.862 (y≈4.518 no celular) e nenhuma ação principal dominava o
// primeiro viewport (H2 = NÃO). Contrato: o guia nasce RECOLHIDO por padrão
// (useState(false)) — conteúdo, posição, portão de perfil e o botão de
// alternância intactos; um toque em "Mostrar roteiro" abre o guia inteiro.
// Reversível por uma linha (voltar o default para true).

const panel = fs.readFileSync("client/src/components/RoteiroAmandaPanel.tsx", "utf8");

assert.match(
  panel,
  /useState\(false\)/,
  "guia: deve nascer recolhido por padrão (a ferramenta vem primeiro — H2)",
);
assert.doesNotMatch(
  panel,
  /useState\(true\)/,
  "guia: o default aberto empurrava a ferramenta para fora do primeiro viewport",
);

// O guia continua inteiro e a um toque: alternância com aria-expanded e os
// dois rótulos preservados.
assert.match(panel, /data-testid="roteiro-amanda-toggle"/, "guia: botão de alternância preservado");
assert.match(panel, /aria-expanded={open}/, "guia: aria-expanded ligado ao estado");
assert.match(panel, /"Recolher"/, "guia: rótulo 'Recolher' preservado");
assert.match(panel, /"Mostrar roteiro"/, "guia: rótulo 'Mostrar roteiro' preservado");
for (const title of [
  "Regra de bolso",
  "A rotina de 5 minutos",
  "Alertas (fora da fila, sempre)",
  "Limites (não negociáveis)",
]) {
  assert.ok(panel.includes(title), `guia: seção preservada: ${title}`);
}

// Portão de perfil intacto: papéis de condução + modo local, nada fora dele.
assert.match(
  panel,
  /const ROTEIRO_ROLES = \["admin", "professional", "operator"\] as const;/,
  "guia: portão de perfil preservado",
);
assert.match(panel, /return null/, "guia: fora do portão o painel não renderiza");

console.log("✓ Visual V2 Lote B (b): guia recolhido por padrão, conteúdo e portão preservados");
