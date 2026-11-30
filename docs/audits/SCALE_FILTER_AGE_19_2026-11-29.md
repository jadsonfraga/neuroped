# Idade até 19 anos completos no filtro de escalas

O #1455 já entregou a idade exata de 0 a 239 meses no formulário, na busca e nos links. Este PR foi reconciliado com `af8e899e` para acrescentar a faixa de navegação `18-19a` ao filtro clínico.

## Falha reproduzida

A idade exata já funcionava, mas selecionar `18-19a` não carregava uma faixa no filtro. A asserção falhou na base com faixa `null`.

## Mudança

O botão 18–19 anos seleciona a faixa de 216 a 239,99 meses, que pode ser compartilhada por link. A opção usa o filtro existente e não aponta para uma rota de instrumento. A faixa legada mantém o rótulo, o identificador `12-18a` e os limites. A entrada exata continua bloqueando 240 meses desde o primeiro quadro. Nenhum `ageMin` ou `ageMax` de instrumento foi ampliado.

## Verificação

- `tests/clinical/test-filter-age-complaint.mjs`: faixa nova, limites legados, todas as idades mensais até 239 e inelegibilidade aos 19 anos de instrumento limitado a 216 meses.
- `tests/unit/filter-url-state.test.ts`: 399 combinações de anos e meses, com ida e volta de `19a11m` e bloqueio em 20 anos.
- `npm run test:filter`, `npm run test:podium`, `npm run check`, lint focal e `npm run validate:catalog`: aprovados.
- `tests/e2e/filter-age-complaint.mjs`: aprovado em larguras 390 e 1280 px. A faixa nova persiste na recarga e orienta a confirmar a idade exata. Os links legados, o limite de 19a11m e o bloqueio aos 20 anos foram verificados.
- `npm run build:client` executado pelo teste de navegador: aprovado.

## Limites

O catálogo atual não contém instrumento registrado com `ageMax` acima de 216 meses. Portanto, a correção da entrada não estabelece cobertura clínica aos 19 anos. Estender um instrumento requer curadoria da faixa real, versão e evidência de uso. Os parsers de registros externos mantêm seus limites próprios e precisam de auditoria separada.

## Reversão

Reverter o PR retira a faixa `18-19a`. A idade exata entregue no #1455 permanece disponível. O PR não altera migrações ou registros históricos.
