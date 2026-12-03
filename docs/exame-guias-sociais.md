# Guias sociais no Exame neurológico e mental

O exame tem quatro abas visíveis desde a abertura: a ficha médica e três
guias em destaque. Habilidades sociais mantém as 17 faixas e suas observações
temporárias. Social Mind abre o módulo completo. Pragmática abre o mesmo
módulo com o domínio correspondente já selecionado e identificado na tela.

O exame usa faixas, mas Social Mind usa idade cronológica em meses. Por
isso, os dois acessos gerais pedem a idade exata e não transportam paciente,
anotações ou idade presumida. Os acessos contextuais existentes não mudam.
Nenhuma regra clínica, permissão, resultado ou persistência foi acrescentada.

## Verificação e reversão

- `npm run check` e `npm run test:social-mind`.
- `node tests/e2e/exam-visit-session.mjs`: navegação, teclado, retenção temporária,
  17 faixas, guia Pragmática com filtro, viewport móvel e ausência de escrita clínica.
- `node tests/e2e/social-mind-navigation.mjs`: rotas contextuais anteriores.
- Reverter o commit de squash deste PR e publicar pelo fluxo oficial. Não há
  migração de banco nem configuração de produção a reverter.
