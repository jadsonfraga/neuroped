# Escalas LIVE: aviso sobre o rascunho da aba

A escala genérica não deve dizer “Rascunho criptografado” quando a política da
sessão LIVE mantém respostas somente em memória. O aviso informa que
recarregar ou fechar a aba descarta as respostas. A escolha da mensagem usa
a mesma decisão do hook que seleciona o destino; a gravação, o prontuário, a
política de dados e as regras clínicas ficam inalterados.

## Prova e reversão

- Chromium, perfil remoto sintético e Pages Functions com D1 descartável:
  o cenário `run-live-scale-save-retry.mjs --scale-safety-partial` falhou em
  `070171a` com o rótulo antigo e passou com o aviso novo. Nenhum rascunho
  gravado no Storage ou no prontuário; marcar e recarregar descartou a resposta.
  As provas originais de aplicação parcial e completa continuam aprovadas.
- Build autenticado, tipos, lint, testes de rascunho, Storage e política de
  persistência aprovados. Nada testado com dados reais ou em produção.
- Rollback: reverter o commit, sem migração.
