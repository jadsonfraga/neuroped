# Lote C — Formulários, tabelas, estados e contraste S2 (Missão Visual V2)

Base deste lote: main `5f6fbc8bc` (#2012). Método por causa: reproduzir →
causa → teste vermelho → correção mínima → regressão verde. Nenhuma
baseline de auditoria foi elevada. Revisão independente: **não houve nesta
rodada** — declarado, não afirmado.

## 1. S2 — expansão do contraste em pixel real (causa nomeada)

A medição-base deixou o item **A1** como NV fora de 6 superfícies.
A auditoria (`scripts/guards/audit-surface-contrast.mjs`) foi expandida com
o mesmo método (landmark `<main>`, pixel real sob a linha de texto, WCAG AA
4,5:1 / 3:1):

- **Superfícies distintas medidas: 6 → 32** (casos 12 → 50, temas
  claro/escuro onde a tela tem tema);
- **Linhas de texto medidas: 556 → 1.952, todas AA** (exit 0 na árvore com
  as correções deste lote empilhadas).

Novas superfícies: `/sobre`, `/planos`, `/novidades-neuropediatria`,
`/familia`, `/qualidade`, `/acessibilidade`, `/privacidade`, `/glossario`,
`/sessao-expirada`, `/portal-familia` (+mobile), `/area-familia`, `/login`,
`/agendar`, `/verificar`, `/brincando-e-aprendendo`, `/missao-saude`,
`/filtro`, `/prontuario`, `/pacientes`, `/agenda`, `/recepcao`,
`/pre-consulta`, `/documentos`, `/configuracoes`, `/snap`, `/diario-sono`.

### Sonda vermelha da expansão — 30 linhas abaixo do AA, 3 causas

1. **`/familia` (26 linhas, 1,03–4,46:1) — artefato de medição, não
   defeito da página.** A Tour dos Pais abre sozinha na primeira visita e o
   scrim do diálogo escurecia a página inteira na foto sem texto: a sonda
   media a página **através do scrim**. Correção no setup da auditoria: os
   casos de `/familia` semeiam a tour como vista
   (`np_tour_pais_v1_done=1`, por caso — a tour tem auditoria própria).
   Re-medido: pior linha 5,94:1 (claro) e 6,62:1 (escuro).
2. **`/prontuario` — "Selecionar..." a 3,47:1 (2 linhas, claro).** Causa no
   componente compartilhado `ui/select`: placeholder com
   `text-muted-foreground/75`. Correção (PR irmã): token cheio. Re-medido:
   pior linha da tela 5,57:1.
3. **`/brincando-e-aprendendo` — "✦" a 2,81:1 e 4,21:1 (2 linhas).**
   Glifos decorativos puros expostos como texto. Correção (PR irmã):
   `aria-hidden` nos 6 spans — fora da árvore de acessibilidade e da
   medição, sem mudar posição/cor/estímulo. Re-medido: 45 linhas, pior
   4,55:1.

## 2. Formulários, tabelas e estados — sonda com causa nomeada

Sonda de DOM (h1, rótulo acessível por campo, tabelas) em 12 rotas de
formulário/lista. Resultado: campos rotulados em `/login`, `/area-familia`,
`/agendar`, `/filtro`, `/snap`, `/diario-sono`, `/prontuario`, `/agenda`,
`/pre-consulta`, `/configuracoes`. Duas causas nomeadas, duas PRs irmãs:

- **`/verificar`**: campo "Hash esperado" sem rótulo acessível (label sem
  `htmlFor`, Input sem `id`) → par `id`/`htmlFor` `verificar-hash-esperado`,
  mesmo padrão do campo de PDF vizinho. Re-sonda: 0 campos sem rótulo.
- **`/pacientes`**: busca só com placeholder → `aria-label="Buscar
  paciente"`. Re-sonda: 0 campos sem rótulo.

Declarado, **sem correção neste lote** (sem causa nova nomeada ou fora de
escopo):

- `/area-familia` segue com **zero `h1`** na main atual — a correção é da
  PR #2009 (Fase 1/âncoras, na fila); não duplicar.
- Nenhuma rota sondada usa `<table>` (listas são cards/divs); nenhum
  defeito de tabela com causa nomeada foi encontrado — nada "corrigido".
- Estados (vazio/carregando/erro) sem NÃO nomeado na medição-base além do
  que `audit:visual-proof` já cobre (15/15 nesta árvore).

## 3. Delta na Régua V2 (item A1, base deste lote)

A1 sai de NV (0) para SIM (+7 em D4) em 6 das 8 telas medidas. Notas
recalculadas **sobre a medição-base, sem os ganhos dos Lotes A/B** (na
fila; a consolidação é após os merges — esta média não se compara à de
75,5 do Lote B, de outra base):

| Tela | Antes (base) | Depois (A1 medido) |
|---|---|---|
| `/novidades-neuropediatria` | 54,1 | **61,4** |
| `/planos` | 63,7 | **71,4** |
| `/sobre` | 56,0 | **63,0** |
| `/portal-familia` | 70,0 | **77,0** |
| `/area-familia` | 69,7 | **77,0** |
| `/filtro` | 59,3 | **66,6** |
| `/` home | 81,2 | 81,2 (A1 já era SIM) |
| BrincaMente | 95,6 | 95,6 (A1 já era medido) |

**Média das 8 telas (base deste lote): 68,7 → 74,1. Pior tela:
`/novidades-neuropediatria` 61,4** — segue rebaixada por A2/A3/A4 ainda NV
(Lote D), não por defeito visto. As 24 superfícies novas têm A1 medido,
mas nota completa segue parcial (demais itens NV, no denominador).

## 4. Regressões (árvore com as 5 frentes do lote empilhadas)

- `audit:contrast` expandido → exit 0 (1.952 linhas AA);
- `npm run check` → exit 0 · ESLint dos arquivos tocados → exit 0;
- `audit:design` 214≤214 → exit 0 · `audit:color` → OK;
- `audit:visual-proof` → 15/15, exit 0;
- testes estáticos novos (5) → exit 0, cada um vermelho na base sem a
  correção correspondente.

## 5. O que resta para o Lote D

- Itens **A2/A3/A4** ainda NV em `/planos`, `/sobre`, `/novidades`
  (foco/`h1` por sonda completa, alvos, zoom 200% e movimento reduzido nas
  fixtures) e estados globais NV (acesso negado por papel, ErrorBoundary);
- nota completa das 24 superfícies que ganharam A1 neste lote;
- decisão do titular sobre o CTA no hero do `/portal-familia` (fora deste
  lote por ordem expressa);
- consolidação da régua após os merges da fila (#2009, #2010, #2013,
  #2014 e as PRs deste lote).
