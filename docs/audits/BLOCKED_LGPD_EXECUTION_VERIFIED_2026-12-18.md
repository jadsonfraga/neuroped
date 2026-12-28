# LGPD — `lgpdExport.executionVerified=false`: investigação e bloqueio externo (18/12/2026)

Frente 8 da missão de avaliação 7,5 → 9,0. Conclusão: **não há defeito de
código**. O indicador é uma prova operacional fail-closed, e ela só vira
`true` depois que um procedimento de operador é executado EM PRODUÇÃO.
Registrar como `BLOCKED_EXTERNAL_LGPD_SMOKE_NOT_RUN`.

## Como o indicador funciona (código lido na main 177ec679)

- `functions/api/health.ts`: `executionVerified` só é calculado quando
  `exportConfigured` é verdadeiro (live ligado, core pronto, cripto pronta,
  schema LGPD pronto, binding de storage presente) — em produção todos
  esses itens estão verdadeiros e o health responde `configured: true`,
  `storageBindingPresent: true`, `blockers: []`.
- O valor vem de `verifyLgpdProductionHealth(db, bucket)`
  (`functions/api/live/governance/_productionProof.ts`), que lê o recibo
  `lgpd/proofs/v1/latest.json` no bucket R2 privado e o valida contra o
  ledger do D1 (`live_export_requests`, `live_lgpd_worker_jobs`,
  `saas_audit_log`) e contra o HEAD dos dois artefatos `.enc`.

## O que o recibo exige (e por que ele não existe)

O recibo só pode nascer do procedimento de fumaça de produção
(`scripts/ops/lgpd-production-smoke.mjs`; workflows
`lgpd-smoke-provision.yml` / `lgpd-production-smoke.yml`): provisionar
duas clínicas sintéticas reservadas (`lgpd-smoke-red-<nonce>` e
`lgpd-smoke-blue-<nonce>`, um paciente sintético cada), executar a
exportação real das duas pelo worker, conferir a negação cross-tenant e
gravar o recibo com commit, nonce, digests e etags. Sem essa execução, a
verificação devolve `false` — por desenho, sem erro e sem atalho: nenhuma
rota pública escreve o recibo e forçá-lo falsearia uma prova de LGPD.

## Por que é externo a esta missão

Executar a fumaça exige acesso de operador ao ambiente de produção
(bindings D1/R2 e credenciais da conta Cloudflare) e disparo dos
workflows de provisionamento/smoke — fora das ferramentas e das
permissões desta frente (o conector GitHub não tem Actions; nenhuma
credencial Cloudflare está disponível neste ambiente). Nenhum arquivo de
código precisa mudar.

## Desbloqueio (uma ação do operador)

Rodar o workflow `lgpd-production-smoke` (ou o script de ops com as
credenciais de produção) e confirmar em seguida:
`GET /api/health` → `readiness.lgpdExport.executionVerified: true`.
O script de ops já valida exatamente isso
(`scripts/ops/lgpd-production-smoke.mjs`, HEALTH_PROOF_NOT_VERIFIED).
