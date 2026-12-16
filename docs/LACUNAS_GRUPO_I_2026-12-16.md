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
