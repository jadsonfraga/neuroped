# Comunicação e Interação no menu principal

As três páginas têm links próprios na seção aberta por padrão
**Comunicação e Interação**. Não são abas internas do Exame Neurológico e Mental.

- **Social Mind** mantém o módulo integral e todos os acessos contextuais já existentes.
- **Habilidades Sociais** aplica o mesmo roteiro de 17 faixas em página própria,
  com revisão e registro temporário. Não é a Observação Social da Sonda Dez.
- **Pragmática** tem rota própria e usa somente o recorte receptivo/expressivo
  do banco Social Mind, com a faixa de 12 a 215 meses informada na interface.

A idade e os registros não são transferidos entre as páginas. A ficha
médica continua independente. Não há alteração de regras clínicas,
persistência, permissões ou banco.

## Verificação e reversão

- `npm run check` e `npm run test:social-mind`.
- `node tests/e2e/exam-visit-session.mjs`: navegação desktop/móvel, teclado,
  recorte exclusivo de Pragmática, 17 faixas, cancelamento de saída mantendo
  notas, e ausência de escrita clínica.
- `node tests/e2e/social-mind-navigation.mjs`: preservação das rotas contextuais.
- O smoke autenticado publicado verifica links e destinos sem escrita clínica.
- Reverter somente o squash deste PR e publicar pelo fluxo oficial; não há
  migração de banco nem configuração de produção a reverter.
