# Diagnóstico de CI — frente Fotos (PR #1956, ex-#1945/#1930) — 2026-12-18

## Sintoma
O job Verify ("TypeScript, catalog, access, identity, assets, clinical tests and
build") morreu em ~2min15s–2min39s em 6 heads consecutivos desta frente
(8849725c, 6dad9ef4, 942d8b46 ×2, f8c77877), sempre com Production Readiness e
require-checks vermelhos por consequência. Todos os demais checks passam,
incluídos Build & Test e Build & Lint no mesmo head.

## Prova local (árvore = base + os 11 arquivos da frente, 2026-12-18 14:21–14:24Z)
Passos do verify.yml executados na ordem, todos verdes:
- clinical-crypto-rotation-readiness.test.mjs — exit 0 (3s)
- npm-audit-gate — exit 0 (6s)
- validate:safety — exit 0 (340 escalas íntegras)
- validate:licenses — exit 0
- validate:canonical-duplicates — exit 0
- validate:domains — exit 0
- guard:previsit-coverage — exit 0
- tests/unit/fotos-selecao-20261217.test.mjs — exit 0 (9/9)
- lint (eslint --max-warnings=0) — exit 0 (99s)

package.json / package-lock.json / verify.yml: byte-idênticos aos da main.

## Conclusão
Nenhum passo de conteúdo falha. Somando checkout + setup-node + npm ci
(~1–2 min), a morte aos ~2min15s ocorre nos passos de infraestrutura/rede do
job (npm ci ou "Install Chromium for mandatory browser smoke"), antes de
qualquer verificação de conteúdo. Falha de infraestrutura do executor, não
defeito da frente. Conduta: re-run da rodada (este registro dispara a nova
rodada via synchronize).
