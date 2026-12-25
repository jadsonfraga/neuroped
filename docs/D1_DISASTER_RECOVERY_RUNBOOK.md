# NeuroPed — D1 Disaster Recovery Runbook

**Data de revisão:** 23 de agosto de 2026  
**Runtime canônico:** Cloudflare Pages Functions + D1 (`neuroped-db`)  
**Estado desta revisão:** `BLOCKER_PRODUCTION` — procedimento definido, mas restore controlado ainda não foi executado com credencial provider nesta sessão.

## 1. Objetivo

Provar que o NeuroPed consegue recuperar o estado persistido de D1 após uma mutação destrutiva, migration defeituosa ou corrupção lógica **sem experimentar na base de produção** e sem expor PHI em logs/artefatos.

Backup somente não satisfaz este gate. O critério é **restauração executada + invariantes validadas** em ambiente isolado.

## 2. Mecanismos suportados pelo provider

Cloudflare D1 Production possui Time Travel / point-in-time recovery sempre ativo. O provider permite obter bookmark e restaurar a base para um bookmark/timestamp dentro da janela de retenção aplicável ao plano. A restauração Time Travel sobrescreve a base-alvo in-place; portanto **nunca deve ser ensaiada diretamente em `neuroped-db`**.

Wrangler também suporta export SQL remoto e import via `d1 execute --file`. Como Time Travel ainda não cria clone/fork diretamente, o rehearsal isolado deve usar **um D1 temporário criado exclusivamente para DR**, alimentado por export controlado ou por um snapshot sanitizado aprovado.

Comandos de referência atuais:

```bash
npx wrangler d1 info neuroped-db
npx wrangler d1 time-travel info neuroped-db --json
npx wrangler d1 export neuroped-db --remote --output=/tmp/neuroped-dr.sql
npx wrangler d1 execute <TEMP_DB> --remote --yes --file=/tmp/neuroped-dr.sql
npx wrangler d1 time-travel info <TEMP_DB> --json
npx wrangler d1 time-travel restore <TEMP_DB> --bookmark=<BOOKMARK>
```

> O arquivo `/tmp/neuroped-dr.sql` pode conter PHI. Ele deve existir somente no runner efêmero aprovado, com `set +x`, nunca ser impresso, anexado como artifact ou enviado a storage não aprovado, e deve ser apagado no `finally`/trap.

## 3. RPO e RTO

### RPO

- **Mecanismo:** D1 Time Travel.
- **Granularidade operacional documentada pelo provider:** restauração para um minuto/ponto no tempo dentro da janela de Time Travel.
- **RPO técnico esperado:** <= 1 minuto dentro da janela de retenção do plano.
- **RPO comprovado no NeuroPed:** **verificado no mecanismo** em 05/09/2026
  (run `33999561301`). O bookmark tomado imediatamente após a escrita da
  sentinela restaurou exatamente o estado COM a sentinela: a mutação
  destrutiva posterior foi desfeita e `SELECT COUNT(*)` voltou `1`.
  Isso comprova que o ponto de restauração é preciso o suficiente para não
  perder a última escrita antes dele. **Não** comprova a granularidade sob
  escrita concorrente e volume real.

### RTO

- **RTO alvo operacional:** <= 60 minutos para incidente de corrupção lógica isolado em D1.
- **RTO estimado antes do rehearsal:** 30–60 minutos, incluindo decisão, criação/validação do alvo isolado, restore/import, migrations e smoke.
- **RTO medido do MECANISMO:** 05/09/2026, run
  [`33999561301`](https://github.com/jadsonfraga/neuroped/actions/runs/33999561301),
  em D1 isolado com dados sintéticos (1,17 MB):

  | Etapa | Medido |
  | --- | --- |
  | Criar o alvo isolado (B) | 8 s |
  | Aplicar schema base + 26 migrações (C) | 82 s |
  | `d1 time-travel restore` (F) | **4 s** |
  | Validar que a sentinela voltou (G) | 2 s |
  | Ensaio completo, ponta a ponta | **118 s** |

  A sentinela sintética foi criada, um bookmark foi tomado, a linha foi
  apagada e o restore a trouxe de volta: `{"sentinelas": 1}`. O mecanismo de
  recuperação do provedor funciona nesta conta, e o comando de restore não é
  o gargalo do RTO.

- **RTO evidenciado para produção:** `AINDA DESCONHECIDO`.

  Atualização de 25/12/2026 (run 51854343117): o backup mais recente de
  produção foi restaurado numa cópia separada e conferido em **14 s** (103
  tabelas, 7.766 linhas, igual à produção). Isso mede a etapa de restaurar o
  volume real; o RTO completo continua em aberto porque ainda inclui
  detecção, decisão humana e apontar a aplicação para o banco restaurado.

  O que o número acima NÃO autoriza a concluir: 4 segundos é o tempo do
  comando sobre um banco de 1,17 MB recém-criado, sem tráfego. O RTO real de
  produção inclui o que este ensaio não mede — detecção, decisão humana,
  validação de que o ponto escolhido é o certo, e o restore sobre o volume
  real. Os 82 s de migrações, esses sim, são um piso realista para a etapa de
  reconstrução de schema e tendem a crescer com o número de migrações.

Continua valendo: não declarar RTO de produção cumprido com base neste
ensaio. O que mudou é que a linha "mecanismo funciona?" deixou de ser uma
suposição — foi medida, com a sentinela voltando como critério de aceite.

## 4. Pré-condições

1. `main` e SHA de produção identificados.
2. Incident commander nomeado.
3. Nenhuma restauração apontando para `neuroped-db` durante rehearsal.
4. Credencial Cloudflare com acesso mínimo necessário a D1.
5. Nome do D1 temporário explicitamente contendo `dr-rehearsal` e data.
6. Nenhum paciente real criado pelo teste.
7. Logs em modo metadata-only; não usar `cat`, `head`, `grep` ou debug sobre export de dados.
8. `CLINICAL_DATA_KEY`, `CLINICAL_INDEX_KEY` e versões necessárias disponíveis apenas como secrets do ambiente aprovado, nunca copiadas para relatório.

## 4-bis. Ensaio do mecanismo, automatizado

`.github/workflows/dr-mechanism-rehearsal.yml` executa as Etapas B, C
(variante sintética), D, E, F, G e I abaixo em um D1 temporário, medindo a
duração do restore. É `workflow_dispatch` com confirmação digitada — nunca
roda sozinho, porque cria e destrói banco.

O que ele prova: o Time Travel restaura estado neste provedor, a sentinela
volta, e quanto tempo o comando leva.

O que ele **não** prova, e por isso o RTO de produção continua aberto: o
tempo de um restore de produção com volume real. Ele usa dados sintéticos
porque a Etapa C exige aprovação explícita de governança para copiar PHI
para um alvo temporário — aprovação que não existe. Enquanto essa decisão
não for tomada, o resultado é **mechanism rehearsal**, não restore integral.

Produção não é lida nem escrita em passo algum do workflow; o alvo é criado
pelo próprio job com a marca `dr-rehearsal` no nome, e um guard recusa
qualquer alvo sem essa marca — inclusive no `d1 delete` final.
`tests/unit/dr-rehearsal-safety.test.mjs` trava essas invariantes na CI.

## 4-ter. Restaurar o backup de produção numa cópia separada (roteiro)

Aprovação do controlador: em 17/12/2026 o titular da clínica aprovou provar a
restauração do backup de produção ("Sim, começar"), o que inclui copiar os
dados reais para um D1 temporário da própria conta Cloudflare, destruído ao
fim. Essa aprovação cobre `.github/workflows/dr-production-restore-drill.yml`
e nada além dele.

### Passo a passo

1. GitHub → Actions → **DR — restaurar o backup de produção numa cópia
   separada (D1)** → *Run workflow* em `main`, digitando `RESTAURAR-COPIA`.
   Pela API: `POST repos/jadsonfraga/neuroped/actions/workflows/dr-production-restore-drill.yml/dispatches`
   com `{"ref":"main","inputs":{"confirmar":"RESTAURAR-COPIA"}}`.
2. O job executa, nesta ordem:
   - **A.** metadados de produção: `d1 info` (tamanho, nº de tabelas) e
     `d1 time-travel info` (o ponto de restauração contínuo existe);
   - **B.** `d1 export` de produção para arquivo efêmero `chmod 600`;
   - **C.** carrega o arquivo num SQLite em memória no runner e conta as
     linhas de cada tabela e o inventário do esquema (referência exata);
     conta também a produção viva logo depois (informativo, pois há escrita);
   - **D.** cria `neuroped-dr-rehearsal-prodcopy-<data>-<run>` e importa o
     backup nele;
   - **E.** conta a cópia e compara com o backup: qualquer tabela com
     contagem diferente ou esquema diferente reprova o run;
   - **F.** destrói a cópia e apaga o arquivo, mesmo em falha.
3. O *Summary* do run traz o tempo de cada etapa e o total, os dois
   relatórios de reconciliação e o SHA-256 do backup. Copie esses números
   para a tabela de resultados abaixo.

### Cuidados

- O `d1 export` bloqueia outras consultas ao banco enquanto roda. Com o
  volume atual leva segundos; prefira rodar fora do horário de atendimento.
- Em produção o workflow só roda `export`, `info`, `time-travel info` e
  `SELECT COUNT`. `tests/unit/dr-production-restore-safety.test.mjs` reprova
  qualquer `--file`, `--yes`, `restore`, `delete` ou migração em produção.
- Nada de conteúdo de linha sai do runner: só nomes de tabela, contagens,
  tamanhos, tempos e hashes.

### Incidente real (restaurar sobre produção)

Este drill nunca escreve em produção. Num incidente, siga a seção 7: o
caminho é `d1 time-travel restore neuroped-db --timestamp=<antes do dano>`,
que guarda o `previous_bookmark` para desfazer. Rode este drill antes, sobre
uma cópia, quando houver tempo, para ver o estado do backup que será usado.

### Resultados

| Data | Run | Backup (bytes) | Tabelas | Linhas | Restauração total | Cópia × backup |
| --- | --- | --- | --- | --- | --- | --- |
| 22/12/2026 01h51 (Petrolina) | 50975688149 | não medido | — | — | não chegou à cópia | export ok em 3 s; conferência local recusou o arquivo (chave estrangeira ligada por padrão no `node:sqlite` + ordem de criação do export). Corrigido na #1939. |
| 22/12/2026 19h06 (Petrolina) | 51182178276 | não medido | — | — | não chegou à cópia | export ok em 2 s; consulta de contagem recusada pelo D1 (limite de 100 colunas por resultado). Corrigido com contagem em lotes de 50. |
| 22/12/2026 20h35 (Petrolina) | 51199114480 | não medido | 103 | 7.623 | não chegou ao fim | export ok em 3 s; backup × produção viva: esquema igual, 0 divergência. O import na cópia foi recusado pelo D1 (provável tabela-filha antes da mãe no export, reproduzido em D1 local). Corrigido regravando o backup na ordem das chaves estrangeiras antes do import. |
| 23/12/2026 19h01 (Petrolina) | 51448361385 | 3.734.407 | 103 | 7.726 | não chegou ao fim | export ok em 3 s; backup × produção viva: esquema igual, 0 divergência; backup regravado na ordem das chaves estrangeiras sem erro. O import na cópia foi recusado com motivo fora da lista segura, sem detalhe no log. Próximo run: erro com trechos entre aspas ocultos, tamanho da maior instrução e linhas acima de 90 KB gravadas em partes (limite de 100 KB por instrução no D1). |
| 25/12/2026 02h25 (Petrolina) | 51731691816 | não medido | 103 | 7.749 | não chegou ao fim | export ok em 3 s; esquema igual, 0 divergência; regravação com 8.121 instruções, a maior com 2.479 bytes (nenhuma linha grande). O D1 desfez o import no fim: **vínculos órfãos entre tabelas** (linhas cuja chave estrangeira aponta para linha-mãe inexistente). A rotina passa a listar tabela, tabela-mãe e quantidade e para antes de criar a cópia. Tratar os órfãos em produção é decisão do titular. |
| 25/12/2026 02h57 (Petrolina) | 51735677004 | não medido | 103 | 7.733 | não chegou ao fim | export ok; esquema igual, 0 divergência; **0 vínculos órfãos** no backup (corrige a leitura da tentativa anterior: os dados estão íntegros). 8.105 instruções, maior 2.479 bytes. O D1 desfez o import pela mesma chave estrangeira: confere as chaves por trechos do arquivo, e tabelas com auto-referência (ex.: sessão que aponta para a que a substituiu, criada depois) quebram no meio. A regravação passa a inserir esses vínculos vazios e refazê-los no fim. |
| 25/12/2026 03h33 (Petrolina) | 51740284387 | não medido | 103 | 7.742 | não chegou ao fim | 0 órfãos; 9.338 instruções, 1.224 auto-referências adiadas: a falha por chave estrangeira sumiu. O D1 parou em outra: `foreign key mismatch - "live_followup_programs" referencing "live_patients"`, porque a chave aponta para (clinic_id, id), cujo índice UNIQUE só era criado no fim. A regravação passa a criar os índices UNIQUE logo após a tabela, antes das linhas. |
| 25/12/2026 19h01 (Petrolina) | 51854343117 | **14 s** (export 3 s, criar cópia e importar 5 s, conferir 3 s; job inteiro 35 s) | 103 | 7.766 | **sim** | Primeira restauração completa do backup de produção numa cópia separada. Cópia, backup e produção viva iguais: 103 tabelas, 7.766 linhas, esquema igual, 0 divergência, 0 órfãos. 9.362 instruções, 1.224 auto-referências adiadas. Cópia destruída e backup apagado ao fim; produção só lida. |

## 5. Rehearsal seguro — procedimento obrigatório

### Etapa A — verdade de produção, somente metadata

Registrar sem segredos:

- SHA do `main`;
- SHA publicado no Cloudflare;
- D1 database name/id;
- `wrangler d1 info` com `version` e tamanho, redigindo qualquer campo desnecessário;
- bookmark atual do Time Travel;
- lista das migrations 0001–0015 esperadas pelo código.

Não executar mutação.

### Etapa B — criar alvo isolado

Criar banco temporário, por exemplo:

```text
neuroped-dr-rehearsal-20260823-<suffix>
```

O alvo não pode ser referenciado por Pages/Workers/domínios de produção.

### Etapa C — popular o alvo

Opção preferida quando aprovada pela governança:

1. export remoto de `neuroped-db` para arquivo efêmero no runner;
2. importar diretamente no D1 temporário;
3. apagar o arquivo imediatamente após import.

Se a cópia de PHI para D1 temporário não estiver explicitamente aprovada, usar snapshot sanitizado/sintético e marcar o resultado como **mechanism rehearsal**, não como restore integral de produção.

### Etapa D — medir baseline sem PHI

Capturar apenas invariantes/contagens:

- lista de tabelas/triggers/indexes;
- contagem por tabela clínica e operacional;
- checksums de metadata não clínica quando disponíveis;
- contagem por `clinic_id`, sem nomes/payloads;
- número de linhas cifradas e número de linhas com formato de envelope esperado;
- zero payload clínico selecionado em claro.

Salvar somente os números/checksums necessários.

### Etapa E — criar ponto de restauração

No D1 temporário:

1. obter bookmark `B0`;
2. inserir **somente sentinelas sintéticas** em tabelas de teste/tenant sintético;
3. obter bookmark `B1`;
4. executar uma mutação destrutiva controlada apenas sobre sentinelas sintéticas;
5. confirmar que as sentinelas foram alteradas/removidas.

### Etapa F — restaurar

Executar Time Travel **somente no D1 temporário** para `B1` ou timestamp correspondente.

Registrar:

- início/fim monotônico;
- bookmark restaurado;
- `previous_bookmark` retornado pelo provider para undo;
- status do comando.

Nunca registrar payload de linha.

### Etapa G — validação pós-restore

1. sentinelas sintéticas retornaram exatamente;
2. contagens/checksums metadata-only retornaram ao baseline;
3. schema esperado continua presente;
4. rodar migrations idempotentes aplicáveis;
5. executar suíte `tenant isolation RED x BLUE` contra o alvo isolado;
6. executar smoke de autenticação em ambiente isolado quando configurável;
7. validar que envelopes clínicos continuam cifrados;
8. validar que blind indexes continuam consultáveis sem revelar plaintext;
9. confirmar nenhuma migration pendente/inconsistente.

### Etapa H — undo do próprio restore

Quando tecnicamente seguro no D1 temporário, usar `previous_bookmark` para provar reversibilidade da restauração. Validar novamente sentinelas/contagens.

### Etapa I — destruição do ambiente de rehearsal

Somente após evidência concluída:

- remover o D1 temporário;
- apagar qualquer export efêmero;
- confirmar que nenhum Pages/Worker ficou vinculado ao alvo;
- manter apenas relatório metadata-only.

A exclusão do D1 temporário é permitida porque contém exclusivamente a cópia controlada de rehearsal e não é produção; se houver qualquer dúvida sobre o alvo, **não excluir** até revisão humana.

## 6. Critérios de sucesso

O rehearsal é `PASS` somente se todos forem verdadeiros:

- restore executado em D1 isolado;
- duração medida;
- sentinelas recuperadas;
- contagens/checksums reconciliados;
- migrations idempotentes;
- tenant isolation pós-restore verde;
- criptografia continua legível apenas pelas chaves corretas;
- nenhum log/artifact contém PHI;
- undo/reversibilidade documentados ou justificativa técnica explícita;
- alvo de produção jamais foi alterado.

## 7. Rollback de incidente real

Em incidente real, antes de qualquer restore in-place:

1. congelar writes no runtime quando possível;
2. registrar bookmark atual `B_current`;
3. identificar timestamp/bookmark saudável `B_good`;
4. validar decisão por duas pessoas autorizadas;
5. executar restore para `B_good`;
6. guardar o `previous_bookmark` retornado;
7. rodar smoke de health/auth/tenant isolation;
8. se inválido, usar `previous_bookmark` para desfazer;
9. somente então reabrir writes.

## 8. Quem precisa agir

- **Engenharia/operador Cloudflare:** executar comandos e capturar metadata.
- **Responsável clínico/controlador:** aprovar qualquer rehearsal que copie dados reais para um D1 temporário.
- **Incident commander:** autorizar restore em produção em incidente real.

## 9. Evidência faltante em 23/08/2026

Nesta sessão não existe ferramenta Cloudflare autenticada capaz de criar um D1 temporário e executar Time Travel. O GitHub contém secrets usados pelos workflows de deploy/migration, mas o conector disponível não oferece `workflow_dispatch` nem acesso aos valores dos secrets — corretamente.

Portanto:

```text
D1_RESTORE_REHEARSAL = NOT_PROVEN
BLOCKER_PRODUCTION = YES
PILOT_READY contribution = FAIL
```

A próxima ação externa única é executar este runbook com credencial provider em ambiente isolado e anexar somente evidência metadata-only (durations, bookmarks truncados/IDs não secretos, contagens e resultados dos gates).