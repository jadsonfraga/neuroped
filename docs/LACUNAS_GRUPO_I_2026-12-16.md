# Lacunas do grupo (i) — matriz de 16/12/2026

Implementação incremental dos itens viáveis dentro das regras do titular.
Cada item entra em PR própria, **desligado por padrão em produção**. Ligar
qualquer flag é decisão do Dr. Jadson.

Regras que nenhum item pode quebrar:

- paciente nunca agenda, remarca ou cancela sozinho;
- família nunca recebe resultado ou escore automático de escala;
- nada de diagnóstico, corte, escore, dose ou referência criados aqui;
- textos para a família ou para outros profissionais só saem após liberação médica;
- dados de teste sempre fictícios; e-mails com o mínimo necessário (LGPD).

## Lacuna 8 — Confirmação de presença pelo lembrete

- **Flag (servidor):** `ATTENDANCE_CONFIRMATION_ENABLED="true"` (ausente = desligada).
- **Com a flag desligada:** o texto do lembrete, a agenda, a Recepção do dia e
  a caixa de saída ficam idênticos; `/api/public-attendance` responde 404 sem
  tocar no banco.
- **Com a flag ligada:** o lembrete de consulta **confirmada** ganha um link
  `presenca.html#<token>`. A página só tem o botão "Confirmo que vou". Pedido
  ainda não confirmado não ganha link. Remarcar ou cancelar continua com a
  recepção (a página diz isso e não oferece outra ação).
- A agenda e a Recepção do dia mostram "Família confirmou presença". A
  confirmação vale só para o horário atual: remarcar ou cancelar invalida o link.
- Banco: migração aditiva `0049_attendance_confirmations.sql` (token só como
  hash; nenhum dado de paciente ou responsável), aplicada fail-closed no deploy.
- Teste: `tests/unit/operations-confirmacao-presenca.test.ts` (em `npm run test:operations`).
- **Rollback:** remover a flag (efeito imediato no próximo deploy). A tabela
  pode ficar; nada a lê sem a flag.

## Lacuna 7 — Lembrete por e-mail de questionário remoto pendente

- **Flag (servidor):** `SCALE_INVITE_REMINDER_ENABLED="true"` (ausente = desligada).
- **Com a flag desligada:** o convite remoto funciona como antes (link copiado
  pela equipe); o campo de e-mail não aparece e, se enviado por cliente antigo,
  é ignorado sem gravar nada.
- **Com a flag ligada:** ao criar convite para **família**, a equipe pode
  digitar um e-mail (opcional, cifrado por clínica). Se não houver resposta até
  a metade da validade, sai **um único** e-mail. Ele não leva link, token, nome
  da criança, nome da escala nem resultado; só avisa que há questionário
  pendente e até quando vale o link já recebido.
- Autorrelato do paciente (adolescente) não recebe lembrete por e-mail.
- **Gatilho:** o Cloudflare Pages não tem agendador. O lembrete vencido sai
  quando alguém da clínica abre a agenda ou a lista de questionários remotos
  (até 5 por vez, fora do caminho da resposta na agenda).
- Sem reenvio: a linha é reservada antes do provedor; recusa vira `failed`,
  incerteza vira `uncertain`. Convite respondido, revogado ou vencido cancela o
  lembrete. Sem transporte de e-mail configurado nada é gasto.
- Banco: migração aditiva `0050_scale_invitation_reminders.sql`, aplicada fail-closed no deploy.
- Teste: `tests/unit/remote-scale-reminder.test.ts` (em `npm run test:operations`).
- **Rollback:** retirar a flag.

## Lacuna 4 — Idade corrigida nos marcos e no Filtro

- **Flag (build do frontend):** `VITE_IDADE_CORRIGIDA="1"` no passo de compilação do deploy (ausente = desligada).
- **Com a flag desligada:** a página de marcos e o Filtro de Escalas ficam idênticos.
- **Marcos do desenvolvimento (família):** a família informa a data de nascimento
  e, se nasceu antes de 37 semanas, as semanas de gestação. Até os 24 meses a
  idade corrigida conta a partir da data em que a gestação completaria 40
  semanas. A tela sugere a faixa de marcos (a maior que não passa da idade).
  Nada é guardado nem enviado; não avalia, não pontua, não classifica.
- **Filtro de Escalas (equipe):** campo opcional de semanas ao nascer. Com idade
  exata menor que 24 meses e menos de 37 semanas, a idade corrigida
  **aproximada** passa a ser a usada nos resultados; a tela mostra as duas.
  Semanas inválidas falham fechado. Não cria corte nem norma.
- Regra de 24 meses: mesma convenção já usada no OBS-10 deste repositório.
- Teste: `tests/unit/idade-corrigida.test.ts` (em `npm run test:filter`).
- **Rollback:** retirar a flag do build.

## Lacunas 5 e 19 — Resumo para outros profissionais e versão família da revisão

- **Flag (build do frontend):** `VITE_CIRCUITO_COMPARTILHAVEL="1"` (ausente = desligada).
- **Com a flag desligada:** a tela de revisão do Circuito Amanda 60 fica idêntica.
- **Com a flag ligada:** abaixo da "Revisão de uma página para o médico" aparece
  o painel "Textos para entregar". Primeiro o médico aprova a revisão; a
  aprovação fica presa ao texto exato, e qualquer registro novo a desfaz.
  Depois nascem dois rascunhos, derivados dos mesmos registros:
  - **Versão para a família** (lacuna 19): linguagem simples ("fez sozinha",
    "fez com ajuda", "vamos observar de novo"), sem nota e sem conclusão;
  - **Resumo para outros profissionais** (lacuna 5): neutro, com a ressalva
    de roteiro autoral não validado e "ausência de registro não é ausência
    de habilidade".
- Cada texto passa por rascunho → revisão → aprovação → liberação
  (`consultaProsa`). Editar volta a rascunho e desfaz a aprovação. O
  validador de textos entregues barra diagnóstico, classificação, escore,
  promessa e dose. Título de estação com termo barrado precisa ser reescrito
  pelo médico antes de liberar.
- Liberar não envia nada: só destrava **Copiar** e **Baixar texto**. Nada é
  guardado no servidor (a sessão do Circuito já é só em memória).
- Teste: `tests/unit/circuito-amanda-60-textos-entrega.test.ts` (em `npm run test:amanda`).
- **Rollback:** retirar a flag do build.

## Lacunas 3, 20 e 18 — Plano do dia, rotina visual e trilha dos pais

- **Flag (build do frontend):** `VITE_PLANO_FAMILIA="1"` (ausente = desligada).
- **Com a flag desligada:** o Portal da família fica idêntico; o componente
  nem é carregado (import sob demanda; a capa só importa um arquivo de flag).
- **Com a flag ligada:** o Portal da família ganha a seção "Plano do dia da família":
  - **Missão do dia** (lacuna 3): reaproveita as 30 missões de "Do som à
    leitura", uma por vez, com avanço manual ("Já fizemos: ir para a próxima");
  - **Rotina visual** (lacuna 20): a família monta, reordena e marca os passos
    do dia, com modo grande "Mostrar para a criança"; o feito vale só para hoje;
  - **Trilha dos pais** (lacuna 18): escolhe um tema da orientação parental
    existente e marca as etapas lidas (faça → evite → quando procurar a clínica).
- Sem nota, sem avaliação, sem promessa. Não há conteúdo clínico novo: só
  textos que o app já publica. Os jogos Sonda 10/OBS-10 da família ficaram de
  fora de propósito (a própria página pede para não repetir para treinar).
- Nada é enviado. Guardar no aparelho só com a caixa marcada pela família
  (aviso de que quem usar o aparelho pode ver); desmarcar apaga.
- Limite: a matriz citava plano adaptativo para 0–3 anos com vídeo por
  atividade; o app não tem esse conteúdo, e nada foi inventado.
- Teste: `tests/unit/plano-familia.test.ts` (em `npm run test:quick-wins`).
- **Rollback:** retirar a flag do build.

## Lacuna 16 — Comentário do clínico no diário

- **Flags:** `DIARY_COMMENTS_ENABLED="true"` (servidor) e `VITE_DIARIO_COMENTARIO="1"` (tela). Ausentes = desligadas.
- **Com as flags desligadas:** diários, correção e anulação ficam idênticos; o
  servidor recusa campos de comentário (`DIARY_COMMENT_DISABLED`).
- **Com as flags ligadas:** cada registro do diário (sessão LIVE) ganha
  "Comentar este registro". O comentário entra por **sucessão** do registro,
  o mesmo caminho da correção. Assim herda cifragem, histórico, exportação e
  eliminação LGPD sem tabela nova. O servidor exige que campos, data e origem
  do relato fiquem idênticos (`DIARY_COMMENT_MUST_KEEP_REPORT`).
- "Para a família": o comentário passa pela mesma trava de termos do Portal
  (sem diagnóstico, classificação, escore, promessa ou dose) e pode ser
  copiado para as orientações do próximo link do Portal da família. Nada é
  enviado automaticamente.
- Limite honesto: a família ainda não escreve no diário pelo app (os registros
  são lançados pela equipe), então o "diário bidirecional" completo depende
  de uma decisão de produto sobre acesso da família.
- Teste: `tests/unit/live-diary-comments.test.ts` (em `npm run test:live-diaries`).
- **Rollback:** retirar as flags.

## Lacuna 21 — Pesquisa curta de satisfação pós-consulta

- **Flag (servidor):** `SATISFACTION_SURVEY_ENABLED="true"` (ausente = desligada).
- **Com a flag desligada:** a mensagem de conclusão da consulta sai idêntica,
  nada é gravado, o painel não muda e `/api/public-satisfaction` responde 404.
- **Com a flag ligada:** ao concluir a consulta, a mensagem de conclusão que a
  recepção envia ganha o link `pesquisa.html#<token>` (14 dias, uma resposta).
  São três perguntas fechadas (recepção 1–5, clareza das explicações 1–5,
  indicação 0–10) e um comentário opcional cifrado. Não há pergunta sobre a
  criança, o diagnóstico ou o tratamento.
- Interna: tabela separada das avaliações públicas, nunca vira depoimento. O
  resumo (médias e quantas respostas em cada nota de 0 a 10, sem índice
  calculado) aparece só para o profissional, na aba Avaliações da agenda.
- Banco: migração aditiva `0052_appointment_satisfaction.sql`, aplicada fail-closed no deploy.
- Teste: `tests/unit/operations-pesquisa-satisfacao.test.ts` (em `npm run test:operations`).
- **Rollback:** retirar a flag.

## Ativação em produção (17/12/2026)

- Decisão do titular, em 17/12/2026: "Sim, ligar todas".
- **Servidor (`wrangler.toml` [vars]):** `ATTENDANCE_CONFIRMATION_ENABLED`, `SCALE_INVITE_REMINDER_ENABLED`,
  `DIARY_COMMENTS_ENABLED`, `SATISFACTION_SURVEY_ENABLED` = `"true"`.
- **Tela (build do deploy Cloudflare):** `VITE_IDADE_CORRIGIDA`, `VITE_CIRCUITO_COMPARTILHAVEL`,
  `VITE_PLANO_FAMILIA`, `VITE_DIARIO_COMENTARIO` = `"1"`.
- Os testes estáticos de cada item passam a exigir a flag ligada só nesses dois lugares.
- O piloto Circuito Amanda 60 não muda.
- **Reverter:** remover a linha no `wrangler.toml`, ou trocar por `"0"` no build, e publicar.
