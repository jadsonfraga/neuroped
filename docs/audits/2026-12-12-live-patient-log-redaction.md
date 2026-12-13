# Pacientes LIVE: erro de banco sem conteúdo clínico no log

Escopo: rotas `functions/api/live/patients/index.ts` e `[id].ts`, sobre a base `755993c9c4afd6c7bfefab5ac85643194fe3787d`. Vinculado ao hardening LIVE [#664](https://github.com/jadsonfraga/neuroped/issues/664).

Um erro bruto de banco ou descriptografia era enviado ao `console.error`. Drivers e serviços podem incluir valores da consulta ou do paciente na mensagem. O teste novo injeta um erro com marcador sintético, exige resposta `DB_ERROR` e exige que o marcador operacional permaneça sem imprimir o conteúdo do erro.

- Antes: `node --import tsx tests/unit/live-patient-log-redaction.test.ts` saiu com código 1; o log capturado continha `PRIVATE_CHILD_NAME_IN_DATABASE_ERROR`.
- Depois: o mesmo comando saiu com código 0; `npm run test:patient-safety`, `npm run check` e `npm run lint` saíram com código 0 nesta sessão.

As respostas, permissões, consultas, migrações e dados persistidos não mudam. O log conserva rota e operação, sem objeto bruto. Este teste cobre diretamente a criação; o mesmo padrão de remoção do argumento de erro foi aplicado aos catches de listagem, leitura, edição e arquivamento de pacientes LIVE. Outros domínios clínicos ainda têm logs de erros brutos e exigem PRs próprias.

Reversão: reverter o commit deste escopo. Nenhuma migração ou dado real foi tocado. Depois da reversão, o log volta a poder incluir dados sensíveis; por isso, não usar a reversão como correção de incidente sem avaliar o risco de privacidade.
