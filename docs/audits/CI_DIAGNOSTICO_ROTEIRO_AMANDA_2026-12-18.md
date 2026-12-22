# Diagnóstico de CI — frente Roteiro da Amanda no Filtro (PR #1963)

Data: 18/12/2026 · Branch: `feat/roteiro-amanda-filtro-20261218`

## Rodada 1 — head `d68444fd` (base main `7e50f0c5`)
**28/28 checks verdes.** Nenhum vermelho.

## Rodada 2 — head `ece9b13a` (reconciliação com a main `42886f45`, merge da Camada B #1944)
8 vermelhos em áreas não relacionadas entre si nem com o diff desta frente
(diff vs. main = exatamente os 4 arquivos da frente; a Camada B não tocou
`package.json` nem `filtro-engine.tsx`):

- Build & Lint · DrJadsoneye shortcut contract · Filter, scales, PDF and
  lifecycle contracts · integrity-and-synthetic-application · axe-rotas
  (390x844) · controles-e-textos · Production Readiness · require-checks
  (vermelho por consequência).

Assinatura: mortes rápidas (1–3 min) em jobs que, saudáveis, levam 10–50 min
(npm ci, instalação de Chromium, builds completos, E2E) — padrão de
instabilidade de executor/setup já documentado nesta fila (frentes Fotos e
Seguimento), não de defeito de conteúdo.

## Prova local sobre a árvore EXATA do head `ece9b13a`
- `tests/unit/roteiro-amanda-filtro-static.test.mjs` ✓
- `tests/unit/filter-search-v2-static.test.mjs` ✓
- `node --test tests/unit/drjadsoneye-shortcut.test.mjs` ✓ (0 falhas)
- `tests/unit/route-guard-policy.test.ts` ✓
- `tests/clinical/test-filter-age-complaint.mjs` ✓ (711 verificações)
- `npm run test:filter` (cadeia inteira, incluindo o teste novo) — **exit 0** ✓

## Conduta
Instabilidade = re-run, nunca enfraquecer teste. Este commit (só este
documento) dispara a rodada 3 sobre o mesmo conteúdo. Merge somente com
100% verde no head final reconciliado.
