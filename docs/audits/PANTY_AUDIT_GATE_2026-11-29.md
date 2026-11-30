# PANTY: reconciliação da cobertura no gate de release

Base: `2f23aac0`. Reconcilia o PR #1392 (issue #1391) sem reaplicar scripts antigos.

A suíte sintética `tests/laudo/test-panty-audit.test.ts` já existia, mas não era chamada por nenhum script do package. `test:panty-audit` agora executa a suíte existente; `test:clinical-documents` e `verify:release` chamam esse script e propagam a falha com `&&`. O comando de CI `npm run verify` continua chamando `verify:release`. O grupo documental mantém as verificações atuais, inclusive o teste de fac-símile acrescentado depois do PR original.

## Reprodução

- `npm run test:panty-audit`: executa diretamente os casos sintéticos já existentes.
- `npm run test:clinical-documents`: confirma a inclusão no grupo documental sem remover testes.
- `npm run verify`: reproduz a entrada usada pelo CI.
- Controle negativo em checkout descartável: tornar deliberadamente falsa uma asserção do teste sintético; a entrada de CI deve retornar código diferente de zero nessa etapa e não chegar ao próximo comando de `verify:release`. Não aplicar a perturbação ao checkout do PR.

## Limite

É cobertura de regressão da auditoria estrutural em código. Não instala ou testa o gatilho PANTY em ChatGPT, Claude ou Drive, não comprova aceite médico, não altera regras da auditoria e não habilita emissão.

## Rollback

Reverter o commit recupera exatamente os scripts anteriores. Nenhuma migração, configuração de serviço ou alteração de dados é necessária.
