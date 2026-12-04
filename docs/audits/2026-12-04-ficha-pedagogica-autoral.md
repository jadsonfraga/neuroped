# Ficha pedagógica autoral
Base: `12e56e644cf2bae23399da60bec4d2f3bf482410`.

## Problema reproduzido
A regra curada de aprendizagem selecionava `tde2-adaptado` como Ouro em 72, 96 e 120 meses. O formulário exigia uma de três conclusões em todos os itens, inclusive sem oportunidade de observação. A tela e a exportação usavam um título passível de ser confundido com um instrumento padronizado.

## Contrato
- A rota `/tde2` e ID do catálogo não mudam. A ficha descritiva autoral permanece acessível por escolha profissional, mas não participa de seleção automática, nem é identificada como instrumento validado ou normativo.
- Respostas antigas de 0, 1 e 2 mantêm rótulos, ordem e conteúdo. Não regravar texto ou avaliações históricas. Novas gravações mantêm o ID persistido anterior `tde-2-adaptado`; a versão `ficha-pedagogica-v2` distingue o novo contrato.
- “Não observado” só existe por marcação deliberada. Itens vazios são “Sem registro nesta aplicação”. Nenhuma ausência vira resultado negativo, soma ou escore. É possível revisar com pelo menos um item registrado. Itens e faixas de aplicação foram preservados.
- O PDF explicita a natureza autoral e não padronizada. Não mudou o controle de acesso, nem usuário, tenant, rotina de emissão, banco ou migração.

## Testes e reversão
- `node --import tsx --test tests/unit/ficha-pedagogica-autoral.test.ts` (incluído em `test:filter`).
- `node tests/e2e/ficha-pedagogica-autoral.mjs`: login sintético em servidor local, aplicação parcial, três estados de resposta e download de PDF; não cria paciente nem escreve em produção.
- Reverter o PR restaura o fluxo anterior sem alterações de banco. Preservar os registros já emitidos com qualquer uma das versões; não migrar nem normalizar seu conteúdo retrospectivamente.
