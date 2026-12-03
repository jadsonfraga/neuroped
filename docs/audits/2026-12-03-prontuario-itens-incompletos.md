# Prontuário: itens preenchidos sem nome ou tipo

Base: `0fa4b4b` (main). Escopo: formulário de prontuário, sem mudança de API, banco, prescrição, normas ou registros existentes.

## Falha e correção

O formulário pulava medicações sem nome, terapias sem tipo e exames sem tipo, mesmo quando havia dados preenchidos, e então exibia “Prontuário salvo”. Uma linha já persistida, sem o nome/tipo, também entrava no caminho usado para registrar a remoção. A validação agora ocorre antes de qualquer escrita, identifica a linha a completar ou remover e preserva o texto digitado no formulário. Linhas novas totalmente vazias continuam sendo ignoradas.

## Evidências

- Vermelho: no Chromium, com Pages Functions e D1 sintético, uma linha apenas com dose confirmou “Prontuário salvo” (exit 1 contra a expectativa de bloqueio).
- Verde: `PRONTUARIO_INCOMPLETE_ITEM=1 node tests/e2e/fixtures/run-live-scale-save-retry.mjs --prontuario` (exit 0). Medicação, terapia e exame parcialmente preenchidos: alerta específico, texto preservado e nenhuma requisição de escrita. Depois da correção do formulário, a dose reaparece após recarregar. O teste entra pelo agendamento vinculado ao paciente sintético.
- `PRONTUARIO_FAULT_LOST_RESPONSE=correct` e `PRONTUARIO_CONCURRENT_TABS=1` no mesmo harness (exit 0): recuperação sem duplicar, conflito em duas sessões e uma versão ativa em D1.
- `npm run check`, `npm run test:patient-safety` e `npm run build:client -- --configLoader runner` (exit 0). O ensaio local não representa homologação clínica ou prova de gravação em produção.

Reversão: reverter o commit desta correção; não há alterações de esquema ou configuração. Não altera o procedimento explícito de remoção.
