# BLOCKED_EXTERNAL_LGPD_SMOKE_NOT_RUN

Base 9543607802de. Complementa BLOCKED_LGPD_EXECUTION_VERIFIED_2026-12-18.
Em Pages compilado, a etapa FOREIGN_TENANT do procedimento oficial encontrou
409 BILLING_CLINIC_CONTEXT_REQUIRED antes do handler. A negação era efetiva,
mas incompatível com o 403 exigido. Mantido o procedimento sem alterações.

Para POST run-export com clínica explícita e sem associação ativa, devolver
403 genérico tanto para clínica inexistente como alheia, sem chegar ao
executor. A ambiguidade sem cabeçalho continua em 409. Reverter o commit
restaura o status anterior e o bloqueio da prova.

Base verde em live-e2e-reserved-identity e saas-billing-production-wiring.
Novo teste live-export-context em Node 24 com tsx falhou 409 !== 403.
Após correção, os três mais live-read-audit-policy e
live-clinical-write-membership-authorization passaram (5/5, exit 0).
Miniflare isolado, duas clínicas sintéticas, gestor sem vínculo recebeu 403.
O gestor autorizado obteve o JSON síncrono como anexo. Separadamente, o
worker gravou o objeto cifrado em R2 local, com releitura, digest e tamanho
conferidos contra a resposta e chave contra o ledger. A leitura do bucket
foi do operador de teste, sem comprovar download do mesmo objeto pelo gestor.

Produção requer autorização explícita para escrever, operador habilitado
em GitHub Actions, ambiente protegido lgpd-production-smoke e acesso a D1/R2.
Executar provisionamento sintético e smoke conforme LGPD_PRODUCTION_PROOF_V1,
validar recibo e health nos dois domínios. Sem isso, execução e entrega
em produção ficam sem prova.
