# Homologação privada LGPD — contrato de evidência v1

## Pré-condições (sem fallback)

- Revisar e aprovar este PR antes de publicar. O gate antigo permanece fechado na ausência de prova.
- Configurar um ambiente GitHub `lgpd-production-smoke` protegido, restrito à main revisada, com aprovação de operador.
- Provisionar **duas clínicas exclusivamente sintéticas novas**, sem qualquer dado de pacientes reais, com entitlement de teste ativo e dois profissionais distintos verificados, cada qual titular único e sem outras clínicas. Não iniciar checkout, cobrança, convite real ou usar ADMIN_* / a identidade técnica E2E. Não reutilizar clínicas reais nem um par já exercitado.
- Usar um nonce alfanumérico minúsculo de 8–24 caracteres; slugs `lgpd-smoke-red-<nonce>` e `lgpd-smoke-blue-<nonce>`; nomes `LGPD Smoke RED <nonce>` e `LGPD Smoke BLUE <nonce>`. Configurar `LGPD_SMOKE_NONCE`, `LGPD_SMOKE_RED_CLINIC_ID`, `LGPD_SMOKE_BLUE_CLINIC_ID`, `LGPD_SMOKE_RED_EMAIL`, `LGPD_SMOKE_RED_PASSWORD`, `LGPD_SMOKE_BLUE_EMAIL`, `LGPD_SMOKE_BLUE_PASSWORD` no ambiente protegido. Não colocar valores em código, issue ou log. Reutilizar as credenciais Cloudflare autorizadas já presentes, sem ampliar escopo.
- Confirmar publicação canônica da main, bucket privado e binding D1/R2 exato. O script faz essa checagem e testa a ausência de linhas em domínios tenant-scoped não administrativos antes de gravar.
- Executar manualmente a jornada com `LGPD_SMOKE_CONFIRM=RUN_SYNTHETIC_R2`, `GITHUB_REF=refs/heads/main` e `GITHUB_SHA` da release publicada. Com a workflow protegida, usar seu input de confirmação.

## Provisionamento das fixtures com o cadastro fechado

Com `SAAS_SIGNUP_ENABLED` desligado (`POST /api/auth/signup` → `503 SIGNUP_DISABLED`) não há como criar as contas pelo app. O workflow manual `LGPD synthetic fixtures provisioning` (`.github/workflows/lgpd-smoke-provision.yml`, script `scripts/ops/lgpd-smoke-provision.ts`) cria exatamente as duas clínicas sintéticas, sem abrir cadastro, sem checkout e sem convite:

- Mesmo ambiente protegido, mesmos secrets/variables do smoke; aprovação do operador a cada execução; somente na `main` publicada.
- Duas execuções, nesta ordem: `mode=check` (não grava nada: confere release, schema, plano, gatilho do trial e que nenhum alvo existe) e depois `mode=apply`.
- Grava somente `users`, `clinics`, `clinic_memberships` e `saas_audit_log` (`clinic_create` e marcador de proveniência). O trial de 14 dias vem do gatilho `trg_clinic_create_billing_trial` (migração 0015), como em qualquer clínica real; o script exige o gatilho e prova o resultado.
- Não afirma verificação de e-mail (`email_verified_at` permanece NULL; o app só a exige na criação de clínica pela API) e não grava aceite legal.
- Os UUIDs das clínicas são derivados do nonce, para que nunca sejam impressos em log. Para preencher `LGPD_SMOKE_RED_CLINIC_ID` e `LGPD_SMOKE_BLUE_CLINIC_ID`, rode localmente `LGPD_SMOKE_NONCE=<nonce> node --import tsx scripts/ops/lgpd-smoke-provision.ts --print-ids`. Se as variáveis já existirem, o script recusa valor divergente.
- Recusa qualquer alvo já existente e nunca limpa nada. Em falha: nonce novo e duas clínicas novas.

O teste `tests/unit/lgpd-smoke-provision.test.ts` executa o SQL gerado sobre o schema real e prova, com handlers reais, as pré-condições do smoke (login, clínica única, titular único, escrita clínica liberada, tabelas clínicas vazias e exportação completa aceita por `syntheticFixtureProof`).

## Aceite

Duas identidades de gestor distintas; solicitações ainda não aprovadas recusadas; aprovações pelos fluxos oficiais; tentativas RED→BLUE e BLUE→RED e troca de request ID recusadas sem criar job; duas exportações oficiais completadas. O próprio executor confere readback byte a byte e SHA-256. Um marcador sintético no audit é calculado sobre o payload coletado, sem devolvê-lo ao CI. O script consulta exclusivamente contagens/metadados D1, relê somente os dois ciphertexts sintéticos no R2 e confirma digest, tamanho e envelope cifrado. Nenhuma chave clínica é lida pelo workflow.

O recibo privado `lgpd/proofs/v1/latest.json` é gravado somente após todos os checks. Health valida versão, par distinto, vínculo com ledger/auditoria e HEAD dos objetos privados (ETag/tamanho/metadados). Não publica chaves, hashes, IDs nem conteúdo. Ausência de recibo, inconsistência, storage/ledger indisponível ou objeto perdido mantêm executionVerified=false. O recibo é prova histórica do contrato v1, não certificação de cada commit posterior. Não confundir isolamento da fixture sintética com prova para todos os possíveis dados e tenants.

O health retorna `executionVerified=false` após aguardar 750 ms pela prova. A avaliação do núcleo continua independente, e cada confirmação positiva é revalidada. Após gravar o recibo, o workflow aguarda a confirmação pública em tentativas limitadas.

O relatório de CI contém apenas resultado agregado e commit. Guardar registros sintéticos e objetos conforme política de retenção aprovada; o smoke não executa purge, remove bucket ou encerra clínica. Em caso de falha, não automatizar limpeza ou reutilizar o par; reconciliar somente fixtures identificadas pelo operador. Após sucesso, reexecutar auditoria clínica/LGPD atual e comparar os sentinelas Cloudflare/Vercel. Não desabilitar gates nem publicar commit antigo.

## Cobertura de Combinados no exportador

O exportador síncrono e o assíncrono incluem `followupAgreements` (pergunta, entrega, resposta, recebimento e revisão) e `followupTimelineChanges` (alterações, data informada, fonte e autoria). As leituras são limitadas à clínica autorizada. O payload exclui `access_proof`, que protege o acesso ao convite.

Esquema, contagem e registros de Combinados são conferidos no mesmo snapshot. Uma lacuna de leitura ou decifra interrompe a exportação sem entregar arquivo. Tabelas ainda ausentes em esquemas anteriores às respectivas migrações produzem listas vazias, com confirmação de ausência no snapshot. Combinados entra nos limites síncronos de linhas e bytes.

A cobertura de exportação independe das flags de criação. Mantenha a criação clínica desativada até validar retenção, expurgo e homologação em produção. O executor de eliminação recusa concluir enquanto houver Combinados no escopo do pedido. Os testes de exportação e eliminação usam duas clínicas fictícias e SQLite local com as migrações reais. A verificação publicada em `executionVerified` exige uma execução separada no R2 de produção. [Auditoria de produção](https://github.com/jadsonfraga/neuroped/actions/runs/46720278525)
