# Idade até 19 anos completos no filtro de escalas

Base `dfbfae639719e31dea8f26b37900d3d1f1a9e970`. Lote P1 restrito à entrada etária do filtro clínico e aos seus links.

## Falha reproduzida

O formulário e a busca rejeitavam 217 meses. O link estruturado rejeitava `19a11m`. Não havia opção de faixa para 18–19 anos. Os testes falharam antes da correção.

## Mudança

Formulário, busca e link passam a aceitar idade exata de 0 a 239 meses, com bloqueio explícito em 240. A faixa `18-19a` foi acrescentada. O identificador antigo `12-18a` foi preservado para links existentes; seu rótulo agora descreve a faixa real, 12–17 anos. Nenhum `ageMin` ou `ageMax` de instrumento foi ampliado. O filtro mantém suas restrições obrigatórias por instrumento.

## Verificação

- `tests/clinical/test-filter-age-complaint.mjs`: 712 verificações, incluindo todas as idades mensais até 239 e inelegibilidade aos 19 anos de instrumento limitado a 216 meses.
- `tests/unit/filter-url-state.test.ts`: 399 combinações de anos e meses, com ida e volta de `19a11m` e bloqueio em 20 anos.
- `npm run test:filter`, `npm run check`, `npm run lint`, `npm run validate:catalog`: aprovados.
- `tests/e2e/filter-age-complaint.mjs`: aprovado em larguras 390 e 1280 px; o filtro aceita 19a11m, não inventa resultado compatível no catálogo atual e bloqueia 20 anos.
- `npm run build:client` executado pelo teste de navegador: aprovado.

## Limites

O catálogo atual não contém instrumento registrado com `ageMax` acima de 216 meses. Portanto, a correção da entrada não estabelece cobertura clínica aos 19 anos. Estender um instrumento requer curadoria da faixa real, versão e evidência de uso. Os parsers de registros externos mantêm seus limites próprios e precisam de auditoria separada.

## Reversão

Reverter o PR restaura o limite de entrada anterior. Não há migração nem alteração em registros históricos.
