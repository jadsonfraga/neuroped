# Evolução — Lote 2: robustez da Agenda

Auditoria de 10/12/2026 (base publicada `6dbe3d4`), achado P1: "uma resposta
de formato inesperado na Recepção derruba o app inteiro para a tela de erro
geral". Reproduzido na HEAD `f92a22c1bf0bcf892d7fcd1521c422e0ea088ec0` antes de
qualquer correção, com o teste desta branch rodando sobre o código da `main`.

Todas as provas usam build autenticado (perfil igual ao de produção), API
sintética local, dados 100% fictícios, pedidos para fora do servidor local
bloqueados e qualquer pedido não-GET reprovando a execução (nenhum ocorreu).
Não houve deploy, envio, reserva nem uso de conta real. Nenhum texto clínico,
escala, dose, faixa ou regra PANT/PANTY foi tocado.

## Reprodução na HEAD

A PR #1628 (`91c9ef6a`, posterior à base auditada) já tinha contido o caso
exato da Recepção aberta com resposta malformada. O mesmo defeito continuava
nas outras abas e nos outros modos de falha:

Na `main` (`f92a22c1`), com o mesmo teste final: 315 cenários, 254 falhas e 61 aprovados. Sem escrita, sem requisição não-GET, sem requisição externa e sem erro de página. Log: `scratchpad/lote2/red-final3.log`.

## Correção

Regra única para as 11 abas:

| Falha | O que a tela faz |
| --- | --- |
| Formato inesperado (JSON torto, campo de tipo errado, dia diferente do pedido) | A parte afetada **não é exibida**, nem como lista vazia; aviso na própria aba com o motivo e "Tentar novamente". |
| Transporte (prazo de 20 s, rede caída, 5xx) | A **última leitura válida continua na tela**, marcada "Abaixo, a última leitura bem-sucedida.", com o motivo e "Tentar novamente". Sem leitura anterior, só o aviso. |
| Recusa (401/403/409: sessão, permissão, escolha de agenda) | Comportamento anterior da página: pedir acesso ou a escolha da agenda, sem manter dados que talvez não valham mais. |
| Exceção ao desenhar uma aba | Limite de erro **da aba**: aviso local e "Tentar novamente", que refaz a leitura e remonta só a aba. O resto da Agenda segue de pé. |

- `client/src/lib/agendaResponses.ts`: leitura com prazo (`AbortController`,
  repassando o cancelamento do react-query) e esquemas zod para o painel
  (núcleo `profile`/`metrics`/`access` e nove seções), recepção do dia, agenda
  da clínica, relatório financeiro e lista de pacientes para vínculo. Conferem
  o que a tela lê e do jeito que lê: texto exibido pode ser nulo; datas,
  estados e números usados em contas não. Campos extras passam. No painel, uma
  seção malformada é marcada como inválida sem derrubar as outras abas.
- `client/src/components/AgendaTabGuard.tsx`: aviso de aba, limite de erro por
  aba e a moldura das abas do painel (lido às HH:MM, "Atualizar", avisos). O
  conteúdo da aba é passado como função e desenhado **dentro** do limite: antes,
  o JSX das abas era avaliado no corpo de `AgendaPage`, e uma exceção ali (por
  exemplo, ao formatar uma data) escapava de qualquer limite filho e chegava à
  tela de erro geral. O limite registra só o tipo do erro e a pilha de
  componentes, nunca dados.
- `networkMode: "always"` nas leituras da Agenda: no modo padrão do react-query
  (`online`), uma leitura sem rede fica **pausada em silêncio**, e a aba
  carregava para sempre. Agora ela falha com o aviso "sem conexão".
- Recepção do dia: o validador local do #1628 (`isUsableReceptionDay`) foi
  substituído pelo mesmo contrato, com os mesmos campos.
- Estado preservado: rascunho do agendamento manual, data escolhida na
  Recepção e na agenda da clínica, serviço em rascunho, nome público, e-mail da
  equipe e período do financeiro sobrevivem à falha e ao "Tentar novamente"; a
  aba ativa não muda. Nada disso é gravado no navegador.

O servidor não mudou. Os esquemas não concedem acesso: o servidor continua
sendo a autoridade.

## Provas

`tests/e2e/agenda-robustez-abas.mjs` (`npm run test:e2e:agenda-robustez`; no
CI, no workflow "LIVE browser persistence guard"): para cada uma das 11 abas,
em 360, 390, 820 e 1440 px:

- primeira abertura com resposta malformada;
- recarga (botão "Atualizar") com resposta malformada, prazo esgotado (relógio
  simulado), HTTP 500 e rede caída (navegador offline);
- em cada falha: aviso dentro da aba com "Tentar novamente", abas e cabeçalho
  de pé, nenhuma tela de erro geral, falha nunca vira "vazio", leitura
  malformada nunca exibida, última leitura válida exibida e marcada nas falhas
  de transporte, recuperação na mesma aba com data e rascunhos mantidos;
- axe sem violação séria/crítica na Agenda saudável e com o aviso;
- em 390 px: núcleo do painel malformado na carga (aviso da própria Agenda,
  não a tela geral), exceção de desenho dentro da aba Atividade (contida pela
  aba) e recarga da página (estado limpo, nenhum rascunho no navegador).

`tests/unit/agenda-responses-contract.test.ts` (em `npm run test:operations`):
o handler real (`db/schema.d1.sql` + todas as migrações, middleware e handler
reais, SQLite em memória) produz o painel do profissional e o da recepção
delegada com as nove seções preenchidas e com os nulos reais do servidor, a
recepção do dia, a agenda da clínica e o relatório financeiro; todas as
respostas passam no contrato sem seção inválida. Depois: cada seção corrompida
sozinha (só ela marcada), núcleo corrompido, dia trocado, lista de pacientes
ilegível (não vira "nenhum paciente") e classificação de prazo, rede, JSON
ilegível, 5xx, recusa e cancelamento com `fetch` simulado.

No branch do lote 2, com o mesmo teste final: 315 cenários, 0 falhas, 0 escritas, 0 requisições não-GET, 0 requisições externas bloqueadas e 0 erros de página, nas larguras 360, 390, 820 e 1440 px. Gates com rc=0: `check`, `lint`, `build`, `test:quick-wins`, `test:operations`, governança de workflow, contexto clínico, abas, multi-provider, clínica, página pública, persistência e isolamento de tenant.

## Não executado / limites

- `tests/e2e/live-agenda.mjs`, `live-agenda-operator-draft.mjs` e
  `live-consulta-hoje.mjs` exigem ambiente publicado e credenciais
  (`LIVE_DISCOVERY_*`); nenhum workflow os roda e a regra do lote veda conta
  real. Não executados.
- O prazo de 20 s por leitura é um parâmetro de produto, não medido contra a
  latência real de produção.
- Escritas (agendar, mudar estado, pagamento) não mudaram: continuam com os
  avisos que já tinham.
- Consulta de Hoje, laudo e resumo de pré-consulta leem a agenda por outra
  chave e não passaram por este contrato.
- Chromium emulado; sem dispositivo físico nem leitor de tela.

**Rollback:** reverter o merge desta PR. Sem migração, mudança de servidor,
dado, segredo ou configuração de deploy.
