# Agenda manual: orientação quando o horário está indisponível

O formulário de agendamento manual agora descreve os conflitos conhecidos de
horário em linguagem para a recepção. Indica que deve ser escolhido outro
horário e avisa que os campos preenchidos continuam na tela. O HTTP 409 e
os códigos de integração continuam iguais. Sem remarcação automática,
reenvio, alteração de permissões, agenda ou política de notificações.

Teste vermelho na base `070171a` e verde após o ajuste: Chromium com
Pages Functions/D1 isolados, dois agendamentos sintéticos, conflito e novo
horário pela recepção, contas e vínculos preservados, sem entrega externa.
Cobertura adicional: profissional, remarcação e releitura; perda da
resposta após gravar, sem reenvio. Harness do operador:
`node --import tsx tests/e2e/fixtures/run-remote-scales-local.mjs --agenda-operator`.
Build autenticado, tipos, lint e 7 testes de Agenda passaram.
A produção e dispositivos físicos não foram testados. Rollback: revert
do commit, sem migrações.
