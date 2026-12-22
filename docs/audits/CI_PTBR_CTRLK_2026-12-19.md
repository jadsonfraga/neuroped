# CI da PR #1977 (Missão 9,0 — frente 4: pt-BR "Ctrl+K") — 2026-12-19

## Rodada 1 (head 1563c376, base f9218ebf)

- Único vermelho: **game-proof** (failure, 13:53:39Z → 13:55:09Z,
  ~90 s). Todo o restante verde ou em execução na última leitura
  (26 success de 29).
- `game-proof` NÃO existia nas rodadas das frentes 3 e 5 desta missão
  (27 checks na PR #1976); apareceu nesta base (29 checks), trazido por
  merges paralelos posteriores à base da frente 5 (BrincaMente #1971,
  Android #1973, Novidades MeSH) — é check da área de jogos, fora do
  escopo desta frente.
- Esta frente muda apenas 3 linhas de texto ("Ctrl K" → "Ctrl+K" em
  Layout/FloatingHelp), um teste estático novo e o encadeamento dele em
  `test:loose-ends`: nenhuma interseção com jogos, catálogo ou API.
  Registro de causa: a falha NÃO é regressão desta frente; a origem
  exata (passo do job) exige o log, acessível pelo navegador logado
  (rota do agente pai) — se repetir na rodada 2, o diagnóstico segue
  por lá antes de qualquer correção, e a frente dona do check é a
  responsável pela causa raiz.
- Sem merge enquanto houver qualquer vermelho, pela regra da casa.
  Este registro re-dispara a rodada: se `game-proof` voltar verde, era
  transitório/estado; se repetir, é determinístico na base atual e o
  log decide o próximo passo.
