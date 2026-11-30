# Filtro clínico: teto da idade exata, separado da elegibilidade

Base: `dfbfae639719e31dea8f26b37900d3d1f1a9e970`. Exercícios locais, sem dados de pacientes.

## Causa

A idade exata do filtro aceitava até 216 meses, inclusive, em campos e busca textual. A leitura e a escrita de links duplicavam esse teto. Links expressos apenas em meses rejeitavam qualquer total com três algarismos, mesmo quando a idade correspondente cabia no formulário.

## Correção

- O limite de entrada passa a **239 meses** (19 anos e 11 meses) na tela, no texto e nos links. O mínimo já existente (0 meses explicitamente informados) foi preservado. O campo “Meses adicionais” mantém 0 a 11.
- A leitura e a escrita de links reutilizam o validador dos campos. Em um link sem componente de anos, `idade=239m` significa 239 meses totais. Não há arredondamento de entradas fora da faixa. A idade inválida digitada na tela continua produzindo `idade=invalid` no link, sem revelar o valor inválido e sem restaurar faixa anterior. Um parâmetro `idade` presente mas inválido agora recebe o mesmo marcador, também se veio de um link digitado ou antigo. Sem `idade` explícita, a lógica de sessão e de outros parâmetros continua inalterada.
- Isso não altera catálogo, `ageMin`/`ageMax` de nenhum instrumento, atalhos de faixa, interpretação da fonte, risco, ranking, nem elegibilidade. Exemplo de regressão: para Sono, com o responsável respondendo, BEARS aparece aos 216 meses. Aos 217 o filtro aceita a idade mas não recomenda BEARS, nem completa o pódio por substituição quando não há oferta segura.

## Reproduzir

```sh
node --import tsx tests/clinical/test-filter-age-complaint.mjs
node --import tsx tests/unit/filter-url-state.test.ts
npm run test:filter
node tests/e2e/filter-age-complaint.mjs
```

RED antes da implementação: o teste de domínio recebeu `null` em 217 meses, e o de URL recebeu `undefined` ao ler `216m` (ambos exit 1). A regressão cobre 12/216/217/228/239/240 meses, 0–11 existentes e histórico de URLs. A segunda regressão confirmou que `idade=240m` em uma aba com 216 meses replicava a idade antiga e mostrava BEARS; junto de Sono/Pais, removia a idade e deixava aparecer resultados sem compatibilidade confirmada. Com a correção, os dois casos bloqueiam recomendações a partir do primeiro quadro exibido e são reescritos como `idade=invalid`; o link sem parâmetros recupera a sessão como antes. Uma prova com `requestAnimationFrame` demonstrou que aplicar o marcador só após a montagem ainda exibia brevemente os resultados da sessão anterior. O teste de Chromium usa a rota real do frontend com o servidor estático de auditoria; testa o formulário, recarga, um link aberto em contexto novo e o resultado do catálogo. A mesma prova mantém os links legados com `18m` na query real, `5a6m` no hash e `faixa=12-18a` após recarga. Nenhum novo atalho/rota de instrumento é criado. Essa fronteira é inteiramente cliente, sem nova chamada de API, escrita em D1 ou mudança de armazenamento.

Rollback: reverter este commit isolado. Não há migração, flag ou efeito em produção. Links de idades acima de 216 meses não terão suporte no frontend anterior.
