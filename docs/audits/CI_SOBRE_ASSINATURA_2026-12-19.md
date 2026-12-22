# Registro de CI — frente 3, assinatura no modo escuro (PR #1970, 19/12/2026)

## Rodada 1 (head 69609c1f, base d7c2405) — 28/28 verde

- Todos os 28 checks concluídos com sucesso, incluindo Build & Lint,
  Verify e Production Readiness. A frente, isolada, está verde.

## Reconciliação (main avançou com a Camada Escola, PR #1972)

- `update_pull_request_branch`: head 69609c1f → 388d339f (merge da main
  78553762 na branch), sem conflito.
- Os três arquivos desta frente (`client/src/pages/sobre.tsx`,
  `client/src/styles/signature-shell.css`, `package.json`) foram
  conferidos byte a byte: idênticos entre a base antiga (d7c2405) e a
  main nova (78553762) — a Camada Escola não os tocou.

## Rodada 2 (head 388d339f) — Build & Lint falhou, todo o resto verde

- `Build & Lint` (pr-check.yml): failure, job 155723641033,
  09:04:39Z → 09:06:44Z. Demais checks verdes (25 success; Production
  Readiness ainda em execução na última leitura).
- Fatos que enquadram a falha: o mesmo job passou na rodada 1 desta PR
  (head sem a Camada Escola) e passou na PR #1972 (Camada Escola,
  08:23:31Z → 08:25:28Z, success). Os dois lados, isolados, estão verdes;
  a falha aparece na árvore combinada.
- Reprodução local tentada e bloqueada pela checagem de risco de
  execução do ambiente sobre a árvore clonada (regra do ambiente, não
  contornada). O conector GitHub não expõe logs de jobs do Actions.
- Este commit de registro re-dispara a rodada completa: se Build & Lint
  voltar verde, a falha da rodada 2 foi transitória; se repetir, é
  determinística na árvore combinada e o passo exato será lido no log
  do job (navegador logado) antes de qualquer correção.

## Rodada 3 (head 212917ee) — 28/28 verde; Build & Lint verde

- A única mudança entre as rodadas 2 e 3 é este documento: Build & Lint
  voltou verde e a rodada fechou 28/28. A falha da rodada 2 foi,
  portanto, transitória (infra), não da árvore combinada.

## Rodadas 4–5 — reconciliações sobre mains de outras frentes

- Rodada 4 (head 844ace4e, base b6ef6ba6 — fix do espelho Vercel):
  28/28 verde.
- Antes da rodada 5, a main avançou com merges de executores paralelos:
  BrincaMente (6cbd7010), Android TWA (78e91deb) e a ATIVAÇÃO do
  Seguimento Online (795d86c5 — migração 0055 + flag, executor de
  ativações, ordem expressa do usuário de 19/12 06:44).
  `package.json` reconciliado preservando os dois lados (conferido:
  `test:brincamente` deles + `test:loose-ends` desta frente com os
  testes das frentes 1, 2 e 3).
- Rodada 5 (head 7bd4eec0, base 795d86c5): único vermelho =
  **Zero PHI browser-side in LIVE** (failure, 11:30:56Z → 11:33:48Z);
  todo o resto verde ou em execução na última leitura.
  Registro de causa, conforme a orientação da coordenação: este check
  inspeciona o app AO VIVO (produção), que uma PR não mergeada não
  altera; ele estava verde nas rodadas 1–4 (bases sem a ativação) e
  virou vermelho na primeira rodada cuja base inclui a ativação do
  Seguimento em produção. NÃO é regressão desta frente (que só muda
  classe CSS da assinatura na Sobre); a causa provável está no estado
  ao vivo pós-ativação, campo do executor de ativações. Sem merge
  enquanto houver qualquer vermelho, pela regra da casa.
- Este adendo re-dispara a rodada: se o estado ao vivo for corrigido
  pelo executor responsável, a rodada volta a 100% verde sem nenhuma
  mudança desta frente.
