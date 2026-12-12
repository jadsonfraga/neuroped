# Conciliação de agenda futura e proveniência do histórico

Etapas independentes da virada: (1) virar a agenda futura e (2) aposentar o
BoaConsulta. A segunda é decisão do Dr. Jadson e não decorre da primeira.
Nada aqui importa dado real, copia banco real ou envia aviso a família.

## 1. Conferência da agenda futura (simulação, sem escrita)

`shared/agenda-reconciliation.ts` → `reconcileFutureAgenda(origem, destino, { cutoffLocal })`
compara somente agendamentos com data-hora local (America/Recife) a partir do
corte, pelos campos: ID de origem, profissional, local, data-hora local,
duração, modalidade, situação e vínculo de paciente **comprovado**
(`provenPatientId`, resolvido antes por ID exato/conferência humana).
Nome e telefone nunca são chave de junção.

Classificações do relatório determinístico (`mode: "simulation"`, `writes: 0`):

- **igual** — mesmo ID de origem e todos os campos conferem;
- **ausente no destino** — vínculo comprovado, sem correspondente (candidato a importar);
- **ausente na origem** — existe no destino com ID de origem, não veio na exportação;
- **duplicado** — ID de origem repetido na origem ou no destino;
- **cancelado** — cancelado na origem e ausente/cancelado no destino;
- **divergente** — mesmo ID, campos diferentes (lista campo a campo), incluindo
  cancelado na origem mas ativo no destino;
- **sem correspondência** — sem ID de origem ou vínculo não comprovado;
- **fora do recorte** — antes do corte; contado, não conciliado.

Reexecutar a simulação não modifica entradas nem destino e produz o mesmo
relatório (coberto por `tests/unit/conciliacao-virada.test.ts`).

## 2. Importador autorizado (plano, idempotência, retorno)

`planAgendaImport` apenas planeja: criações somente para ausentes no destino
com vínculo comprovado, chave de idempotência `sistema:idOrigem` — aplicar o
plano e replanejar gera zero criações. Em **produção**, sem aprovação
registrada de lote + corte + reversão, o plano vem bloqueado e vazio.
`rollbackAgendaImportPlan` lista os IDs criados pelo lote somente em
homologação; em produção não apaga nada — retorno é decisão do Dr. Jadson
pelo procedimento de retorno, sem apagar nem mover prontuário.
A execução da importação real (escrita na agenda) não existe ainda e exige
essa aprovação; não presumir que a prévia/Bridge sincroniza agenda.

## 3. Histórico original: proveniência e separação

`shared/history-provenance.ts` separa cadastro, responsável, atendimento,
agendamento, prescrição histórica e anexo, cada um com sistema e ID de
origem. Junção só pelo ID de paciente da origem, exato e único no cadastro;
cadastro ausente/repetido não libera histórico. ID de origem repetido com
tipo/data conflitantes e registro sem vínculo vão para **revisão**.
Prescrição antiga é `historicalOnly` e nunca medicação em uso. Anexo que não
veio na exportação é contado como **indisponível**, nunca omitido.
A prévia local ZIP/XLSX (`client/public/historico-boaconsulta/`) e o Bridge
de importação continuam como estão: nenhum dos dois sincroniza com o
prontuário ativo, e histórico persistente segue decisão separada.

O arquivo original guardado pelo Bridge agora é recuperável pelo dono do
lote: `GET /api/integrations/boaconsulta/import?batch=<id>&download=original`
— origem visível (`X-NeuroPed-Source-System: boaconsulta` + fingerprint),
SHA-256 conferido antes de entregar, auditoria registrada, `no-store`.
Outro usuário recebe 404 (anti-enumeração); integridade quebrada responde
409 sem entregar bytes parciais.

## 4. Backup/restauração — o que está e o que não está provado

Provado (sintético, isolado): `scripts/value_restore_verifier.py` faz backup
SQLite real de fixture sintética (2 tabelas, 3 linhas), restaura isolado e
verifica integridade, chaves estrangeiras, schema, contagens por tabela e
checksums de conteúdo; perda/tempo medidos são só do laboratório
(`syntheticRpoSeconds`/`syntheticRtoSeconds`).
**Não provado**: backup de produção, D1 Time Travel, custódia/recuperação de
chaves, descriptografia clínica, RPO/RTO de produção
(`productionRecoveryVerified: false`). Sintético, `/api/health` ou presença
de workflow não declaram conformidade LGPD nem restauração de produção.
Procedimento técnico: `docs/D1_DISASTER_RECOVERY_RUNBOOK.md`.

## 5. GO/NO-GO (separados)

- **Virada da agenda futura: NO-GO hoje.** Condições: fechamento do
  autoagendamento público publicado e validado; conciliação simulada sobre
  exportação real autorizada com divergências zeradas ou aceitas por escrito;
  importador executável aprovado com lote/corte/reversão; 5 dias úteis de
  paralelo com BoaConsulta como fonte oficial e checklist diário assinado;
  treinamento da recepção concluído.
- **Aposentadoria do BoaConsulta: NO-GO e decisão reservada.** Só após a
  virada estável, histórico/anexos com destino deliberado, retenção e acesso
  ao original garantidos sem o BoaConsulta, e decisão expressa do Dr. Jadson.
  Cancelar a assinatura é ato dele, não consequência automática da virada.
