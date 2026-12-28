# Registro de CI — frente /qualidade pública (PR #1967, 18–19/12/2026)

## Rodada 1 (head e3b1c581) — uma falha REAL desta frente + mortes precoces

- O portão "Acesso fail-closed" do PR Check reprovou de verdade:
  `route-guard-policy.test.ts:212` — a branch partira de uma cópia de
  `routeGuardPolicy.ts` anterior ao merge da frente Novidades (#1966) e
  recolocava `/novidades-neuropediatria` na lista clínica de leitor,
  enquanto a rota já era pública na main. Reproduzido localmente e
  corrigido na causa: arquivo reconstruído da main atual, removendo
  SOMENTE `/qualidade`; o teste de política roda verde de ponta a ponta
  contra os arquivos corrigidos.
- Na mesma rodada, 9 jobs morreram juntos em ≤2 min 37 s (início no mesmo
  minuto, cargas incompatíveis com a duração): DrJadsoneye shortcut,
  guided-activities, LGPD atomic, direct5-browser, superpowers-proof,
  Build & Test, tenant-isolation, Verify, require-checks (agregador).
  Assinatura de incidente de runner, sem relação com a frente.

## Rodada 2 (head 760bf26d) — 32 verdes, 1 cancelado

- `tenant-isolation` foi CANCELADO após 25 min de execução
  (02:33:11Z → 02:58:13Z), sem conclusão de falha. Todos os demais
  checks verdes, incluindo Verify e Production Readiness.
- Este commit de registro re-dispara a rodada completa; merge somente
  com 100% verde no head final, conforme a regra da casa.
