# CI — Incidente de rede e re-run integral — Camada C (PR #1957)

Data: 2026-12-18
Branch: `feat/camada-c-premium-20261218`
Head reconciliado: `be7fc342` (base `main` em `42886f45`)

## O que aconteceu

Na rodada de CI sobre o head reconciliado `be7fc342`:

- **Verify: verde completo.**
- **"Backup cifrado no navegador": verde** (o re-run curou o vermelho herdado da rodada anterior).
- **superpowers-proof: verde.**
- A correção da frente da galeria está no head: commit `5f93c01ab` (comentário CSS "(#1945)" corrigido + guarda de regressão).

Sobraram **5 checks vermelhos**, todos com a mesma causa provada pelas anotações públicas dos jobs: **morte de rede do executor na etapa de checkout**, sem qualquer relação com o conteúdo da Camada C:

| Job | Anotação |
|---|---|
| 155416319885 | `Failed to connect to github.com port 443` |
| 155416319064 | `RPC failed; curl 92 HTTP/2 stream ... CANCEL` |
| 155416318744 | `early EOF` / `fetch-pack: invalid index-pack output` |
| 155416319156 | `Failed to connect to github.com port 443` |
| 155416318984 | git exit 128 no checkout |

Nenhum dos 5 vermelhos é falha de teste, lint, build ou conteúdo: os jobs morreram antes de executar qualquer verificação, ao baixar o repositório.

## Este commit

Este arquivo é **somente documentação do incidente**. Ele não altera nenhum arquivo da Camada C (CSS, testes ou componentes). Sua única função operacional é disparar uma **rodada integral nova de CI** sobre o head da PR #1957, para que os 5 checks mortos por rede sejam reexecutados.

Critério de aceite da rodada: 100% verde no head final. Vermelho de rede/checkout = novo re-run. Vermelho de conteúdo = parar e diagnosticar pela anotação exata, sem tocar no conteúdo da Camada C.
