# Exportação dos relatos da família

Relacionado a #685 e #2006. Base 9543607802de. A exportação da clínica
podia declarar o arquivo completo sem incluir o programa de seguimento
e as respostas da família. Liberações e sessões do BrincaMente já eram
contadas como pendências.

A coleta básica mantém as quatro pendências. As duas rotas de exportação
autorizadas solicitam os quatro conjuntos em um único snapshot. A opção
é interna e independe do corpo da requisição. O manifesto exige que as
contagens coincidam e que as respostas possam ser decifradas. As travas
de expurgo continuam ativas. Nenhuma mudança de acesso, flag ou migração.

O JSON do gestor e o conteúdo do objeto privado incluem followupPrograms,
followupCheckins, brincamenteReleases e brincamenteSessions. As associações
de programa e liberação são verificadas por criança e clínica. Não entram
provas de acesso, chaves de reenvio nem identificadores de credencial.
O recibo da prova sintética exige os quatro conjuntos vazios.

## Verificação

Em a440c98, as quatro suítes de base passaram. O novo caso em
tests/unit/lgpd-run-export-endpoint.test.ts falhou na exigência de
manifesto completo. Após a mudança, conferiu dados de dois tenants
sintéticos, conteúdo de ambos os arquivos, contagem divergente, limite
de bytes e cifra corrompida. O teste runtime-readiness recusa a prova
reservada quando qualquer um dos quatro conjuntos contém dados.

Com Node 24, 24 arquivos passaram com exit 0 em Bash.

```bash
node --import tsx --test tests/unit/{lgpd-*,runtime-readiness,brincamente-*,followup-*,saas-tenant-lifecycle,live-clinical-write-membership-authorization}.test.ts
```

Prova complementar local com #2004 e #2005 aplicados, Chromium, Pages
compilado, D1 e R2 do Miniflare. Recepção liberou atividade, A enviou o
relato e o primeiro check-in, a equipe releu ambos após recarga e B teve
leitura negada. O gestor recebeu o anexo JSON pelo endpoint síncrono.
O teste comparou os quatro conjuntos com o conteúdo decifrado do objeto R2
após conferir tamanho, digest e ledger. Uma linha por conjunto, todas de A.
Não demonstra download do objeto R2 pelo gestor.

Rollback pela reversão do último commit mantém os bloqueios conservadores
de a440c98 e interrompe a entrega integral desses registros.

## BLOCKED_EXTERNAL_LGPD_PRODUCTION

A escrita em produção depende de autorização expressa e operador habilitado
em GitHub Actions, no ambiente lgpd-production-smoke. Seguir o procedimento
LGPD_PRODUCTION_PROOF_V1.md e verificar o recibo e o health. Sem essa
etapa a execução em produção permanece sem comprovação.
