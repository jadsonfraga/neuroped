# BrincaMente — banco e interface mediada

Esta fatia entrega atividades autorais em português, sem copiar arte, texto ou gabarito de aplicativos comerciais. A dificuldade muda pela tarefa e o número de escolhas, não por classificação da criança. A faixa é uma sugestão de disponibilidade para liberação humana, não norma de desenvolvimento. Não há autoavanço por desempenho. As opções da criança não são persistidas ou enviadas pelo componente: somente o adulto preenche o relato final e, se quiser, informa o tempo observado.

O catálogo traz duas atividades por objetivo, duas rodadas por atividade e guia breve em primeira pessoa ou tom de consulta, com alternativa sem tela. O texto pode ser lido pelo adulto. Nenhum áudio, clonagem ou fornecedor de voz foi habilitado.

## Prova reproduzível

```sh
npm ci
node --import tsx --test tests/unit/brincamente-{catalog.test.mjs,boundary.test.ts}
npm exec -- vite build --config tests/fixtures/brincamente/vite.config.mjs
npx playwright install chromium
node tests/e2e/brincamente.mjs
```

A entrada da demonstração mora em `tests/fixtures`: não é uma rota do aplicativo, não usa autenticação real e não integra o build do portal. O teste confere flag desligada, filtragem, navegação por teclado, alvos de toque, ocultação do modelo, taxonomia e preservação do relato se o envio falhar. O callback da demonstração guarda apenas um registro fictício na memória da página.

## Integração entregue (conclusão da frente, sobre esta mesma PR)

A interface recebe somente IDs já liberados para a criança, idade em meses, flag e callback de gravação. O filtro visual de faixa **não** substitui autorização — o servidor revalida tudo.

- **Aba real:** rota `/portal-familia/brincamente` (página `brincamente-familia.tsx`), registrada em `publicRoutes.ts` e `knownRoutes.ts`, com cartão no Portal das Famílias. Sem sessão familiar, a página só orienta o acesso; com a flag desligada, mostra o aviso de indisponibilidade. Nenhum menu inferior, nenhuma rota pela área da criança.
- **Host autenticado:** `functions/api/public-brincamente.ts` resolve a sessão familiar canônica (`resolveFamilySession`) — clinic_id + patient_id vêm da sessão, nunca do corpo. `BRINCAMENTE_ENABLED === "true"` é exigido em TODA operação (família e equipe); ausente ou outro valor, tudo responde 503.
- **Liberação pela recepção:** `functions/api/live/brincamente.ts` com a permissão nova `brincamente.release` (owner, clinic_admin, professional e **assistant**) — a recepção libera/revoga brincadeiras por criança, sem ganhar leitura de relatos nem de notas clínicas (a leitura dos relatos exige `clinical.read`). O middleware ganhou exceção estreita, no precedente dos recibos do Seguimento: papel global `operator` pode POST/PATCH só nesta rota, e o gate de membership da rota decide. O entitlement de assinatura no escopo "clinical" (que exclui assistant por desenho) é exigido na leitura clínica; na liberação, o gate de tenant (membership ativa) falha fechado para clínica suspensa/encerrada. Liberações e revogações entram na trilha `saas_audit_log` sem texto clínico.
- **Persistência validada:** migração `0056_brincamente.sql` (versionada, NÃO aplicada em produção — aplicar antes de ligar a flag). O servidor valida: atividade do catálogo, liberação ativa daquela criança, faixa etária recalculada da data de nascimento do prontuário, taxonomia literal, tempo 0–3600 s, observação ≤ 500 caracteres **cifrada** (nunca em claro). Deduplicação por `client_request_id` único por criança: reenvio após timeout devolve o registro já gravado (200, `deduplicated: true`), e a confirmação à família só sai depois de reler a linha gravada e conferir o conteúdo.
- **Painel profissional:** `BrincaMentePanel` no prontuário, ao lado do painel do Seguimento Online (visível com `VITE_BRINCAMENTE_ENABLED=true`, mesma convenção do Seguimento), listando apenas relatos da mesma criança e clínica, rotulados **“registro da família”**, sem misturar fontes e sem inferir desempenho.
- **Prova:** `tests/unit/brincamente-api.test.ts` (script `test:brincamente`) com banco descartável e duas crianças fictícias da mesma clínica: liberar para uma, registrar pela família dela, o relato aparece no painel dela e **não** no da outra; reenvio idêntico não duplica; revogação encerra na hora; sem a flag, tudo falha fechado.

## Política LGPD de retenção e exclusão (definida antes de qualquer ativação)

- **O que existe:** liberações (metadados: atividade, quem liberou, quando, status) e relatos da família (taxonomia, tempo opcional e observação **cifrada** com a chave clínica da clínica). Nenhum dado do BrincaMente fica em claro além de metadados de acesso.
- **Retenção:** liberações e relatos seguem o ciclo de vida do prontuário da criança na clínica — enquanto o paciente existir na clínica, o histórico de brincadeiras e relatos é parte do acompanhamento. Não há prazo de expiração próprio nem coleta para outra finalidade.
- **Exclusão:** a exclusão do paciente apaga liberações e relatos **em cascata** (FK composta com `ON DELETE CASCADE`, mesmo padrão das tabelas da família na 0053). A revogação de uma liberação encerra novas brincadeiras sem apagar o histórico já registrado. A exclusão da credencial da família não apaga relatos já feitos (o vínculo é `ON DELETE SET NULL`, como nas demais tabelas da família).
- **Acesso:** a família só vê as brincadeiras liberadas para a própria criança (sessão) e não lê relatos de volta pelo BrincaMente; a equipe clínica lê os relatos no prontuário; a recepção gerencia liberações sem ler relatos.
- **Ativação:** a flag `BRINCAMENTE_ENABLED` permanece **desligada** ao fim desta entrega. Ligar exige, antes: aplicar a migração 0056 no ambiente, revisar o conteúdo do guia com a coordenação e validar o resultado no navegador móvel.

Reversão: reverter este PR remove a aba, os endpoints, o painel, a permissão `brincamente.release`, a exceção do middleware e os testes. A migração 0056 é aditiva e versionada: se já tiver sido aplicada num ambiente, o rollback dela é o DROP documentado no cabeçalho do arquivo; nenhum dado de outra frente é tocado.

## Liberação operacional na Agenda

Na Agenda delegada, em **Próximas consultas**, a recepção abre **BrincaMente** na consulta já vinculada à criança e escolhe **Liberar**. A opção depende do recurso ativo, da identidade da recepção e da permissão existente na mesma clínica ativa. Sem vínculo clínico da consulta, a ação não aparece. O painel operacional consulta apenas liberações. Não solicita relatos, não abre prontuário e não emite credenciais da família.

O teste de integração em Chromium e D1 isolado vincula uma consulta sintética e confere a autoria da liberação, a ausência de consulta a relatos pela recepção e o reenvio da família após perda de resposta. A reversão deste ajuste remove a entrada na Agenda e conserva os dados e as permissões.
