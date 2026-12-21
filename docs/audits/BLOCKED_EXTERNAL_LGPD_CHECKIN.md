# Manifesto LGPD do Seguimento Online

Base 9543607802de. O programa e a resposta da migração 0055 não fazem
parte do payload. Mesmo com uma resposta cifrada, o manifesto declarava
complete=true. Isso permite uma prova enganosa para uma clínica com
seguimento. Não se deve confundir com os Combinados da mesma criança.

O registro de tabelas não cobertas passa a incluir as duas tabelas.
A contagem é por clínica no snapshot existente. O mesmo bloqueio de
eliminação usado para o BrincaMente protege o escopo do paciente.
Não há nova entrega de informações clínicas nem inclusão de access_proof.
A exportação integral assíncrona fica bloqueada com linhas não cobertas.

Base verde em brincamente-governance. Em followup-checkin-governance
o teste novo retornou true !== false. Após o ajuste, exit 0 em
node --import tsx --test com os sete arquivos de tests/unit terminados
em .test.ts para followup-checkin-governance, brincamente-governance,
lgpd-run-export-endpoint, lgpd-purge-executor, lgpd-purge-atomicity,
saas-tenant-lifecycle e followup-checkin-api. check:functions passou.
Rollback por reversão deste commit reabre a falsa declaração.

## BLOCKED_EXTERNAL_LGPD_CHECKIN_SCOPE

Proposta para os responsáveis por privacidade e pela clínica — avaliar a inclusão
dos campos e a retenção em Governança. Ainda falta implementar a coleta. Validar o
arquivo com uma resposta sintética e um segundo tenant, ausência de provas
de acesso e aplicação dos limites de linhas e bytes. Não habilitar expurgo
com base no resultado de um teste de exportação.
