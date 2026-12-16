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
