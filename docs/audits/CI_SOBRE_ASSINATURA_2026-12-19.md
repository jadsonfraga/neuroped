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
