# BrincaMente · integração autenticada (sem rollout)

Empilhada no banco/guia e na interface do PR 1969. Não disponibiliza a instalação em produção: a flag BRINCAMENTE_ENABLED permanece ausente/desligada; a migração 0056 deve ser aprovada separadamente. Nenhum usuário, sessão ou banco de produção foi usado na prova.

## Contrato de segurança
- O prontuário usa o mesmo contexto clínico em que aparece o Seguimento. Exige membership ativa com escrita clínica e entitlement vigente. A recepção não ganha acesso a notas; atribuição pela recepção não está implementada quando essa permissão não existe.
- A família usa a credencial já definida pela clínica; o handler verifica Family session, credencial ativa, idade em meses completos calculada do perfil, autorização da atividade e vínculo final no SQL. A flag só encaminha no middleware login/área/saída familiares já implementados e os dois métodos do novo endpoint; não abre os demais métodos/ações. Sem flag, não há novo acesso.
- D1 confirma o registro na mesma transação com recibo de auditoria. A observação é cifrada, e o relato exibido pode ser verificado pela releitura. A mesma chave com o mesmo payload retorna o mesmo ID. Sem telas de nota e sem gravação de escolhas da criança.

## Execução verificável
O workflow dedicado compila Pages com Wrangler 4.168.0, inicia Miniflare com D1 separado, aplica a migração, abre o app no Chromium e cobre três crianças fictícias de duas clínicas. Perda de resposta é injetada só na ponte de transporte do teste, depois da confirmação da escrita real. O teste inspeciona o banco, valida o rótulo do relato no prontuário e produz prints sem pacientes reais.

## Limites de ativação
- Governança LGPD: até integrar e provar exportação íntegra e expurgo/retenção com o executor oficial, o domínio novo consta da lista de cobertura pendente; a exportação não se declara completa com linhas do BrincaMente fora do payload, e as guardas de eliminação recusam cascata silenciosa nesse caso. Isso não é comprovação de exportação ou expurgo final. Manter a flag desligada.
- Não há novo privilégio de recepção. Se a coordenação desejar liberação administrativa, desenhar um fluxo que permita atribuir sem abrir leitura de prontuário; não ampliar papel clínico para isso.
- Reversão de código: flag desligada, revert do PR aprovado. Se a migração já tiver sido aplicada num futuro rollout, manter tabelas/recibos e jamais apagar dados para desfazer código. Validar governança e fazer rollout em decisão distinta.

## Reconciliação sobre a #1969 (19/12/2026, executor único da fila)

A #1969 entrou primeiro (squash `6cbd7010`) com a implementação completa:
aba no portal, host autenticado, permissão `brincamente.release` (recepção
libera/revoga sem ler relatos; leitura exige `clinical.read`), painel
profissional e a migração 0056 no modelo `live_brincamente_releases` +
`live_brincamente_sessions (release_id, credential_id, client_request_id)`.
Esta PR foi reconciliada sobre essa entrega — onde as duas desenhavam a
mesma superfície, vale a implementação da #1969; onde esta PR adicionava o
que faltava (governança LGPD e a prova de navegador/D1), ela foi mantida e
adaptada ao schema vigente. Registro arquivo a arquivo:

**Mantidos/adaptados desta PR**
- `functions/api/tenant/_exportPayload.ts` — tabelas do BrincaMente na
  lista de cobertura pendente do export (fail-closed), com os nomes
  vigentes: `live_brincamente_releases`, `live_brincamente_sessions`
  (a tabela `live_brincamente_family_audit` não existe no schema vigente;
  a auditoria vai para `saas_audit_log`).
- `functions/api/live/governance/_purge.ts` — as duas tabelas vigentes em
  `UNREACHABLE_PATIENT_TABLES` (sem cascata silenciosa).
- `tests/unit/brincamente-governance.test.ts` — mesmo contrato, sobre
  `live_brincamente_releases` (insert com `released_by_user_id`/`status`).
- `tests/e2e/brincamente-live.mjs` + `.github/workflows/brincamente-integracao.yml`
  — prova de navegador e D1 descartável portada ao contrato vigente
  (liberação com `activityIds`, `view=releases|reports`, submissão com
  `clientRequestId`, flag desligada = 503, sessão expirada = 410).

**Substituídos pela entrega da #1969 (conteúdo desta branch igualado ao da main)**
- `functions/api/brincamente/_shared.ts`, `functions/api/live/brincamente.ts`,
  `functions/api/public-brincamente.ts` — API vigente da #1969.
- `shared/brincamente/index.ts` — versão vigente (inclui
  `validateBrincaSessionInput` e `brincaAgeMonths`).
- `client/src/components/family/BrincaMente.tsx` — componente vigente; o
  prop `freezeUnconfirmed` desta PR não tem consumidor no host vigente
  (a página trata o reenvio pelo `clientRequestId` pendente).
- `client/src/pages/prontuario.tsx` — monta o `BrincaMentePanel` vigente.
- `client/src/pages/area-familia.tsx` — sem montagem própria; a entrada é o
  cartão no portal + rota `/portal-familia/brincamente` da #1969.
- `functions/api/_middleware.ts` — sem o desvio de transporte desta PR:
  o desenho vigente resolve a rota pública pelo contrato de superfície
  (`validate-public-split`) e a exceção de escrita da recepção, ambos já
  na main e verdes na bateria de acesso.
- `docs/audits/brincamente-banco-mediado.md` — versão vigente da #1969.

**Removidos (módulos/testes da implementação substituída)**
- `functions/api/brincamente/_storage.ts` — camada sobre o schema
  `assignments`, que não entra; o armazenamento vigente é o da #1969.
- `client/src/components/followup/BrincaMenteStaff.tsx` — painel paralelo;
  o vigente é o `BrincaMentePanel`.
- `client/src/components/family/BrincaMenteFamily.tsx` e
  `client/src/components/family/brincamente-transport.ts` — host/transporte
  paralelos; o vigente é a página `brincamente-familia.tsx`.
- `tests/unit/brincamente-storage.test.ts` — testava o `_storage`
  removido; os comportamentos (liberação idempotente, deduplicação,
  revogação, isolamento) são cobertos por
  `tests/unit/brincamente-api.test.ts` (vigente) e pelo e2e acima.
- `tests/unit/brincamente-input.test.ts` — testava helpers da API
  substituída; a validação vigente (`validateBrincaSessionInput`) é
  exercida pelo `brincamente-api.test.ts` (taxonomia, tetos, 400s).
- `tests/unit/brincamente-transport.test.ts` — testava o desvio de
  middleware removido; o transporte vigente é coberto pelo e2e e pela
  bateria de acesso da main.
- `tests/unit/brincamente-ui-contract.test.ts` — testava o transporte
  removido; o parsing fail-closed vigente é o da página, exercido no e2e.

**Estado final**: nenhum comportamento duplicado; migração 0056 é somente
a da #1969 (a desta PR foi removida na reconciliação); flag
`BRINCAMENTE_ENABLED` segue desligada — publicar o código não é ativar.
