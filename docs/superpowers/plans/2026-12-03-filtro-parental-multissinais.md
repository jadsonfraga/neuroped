# Filtro parental: escolher por sinal e idade
Implementar e testar no banco descritivo existente, sem mudar escalas clínicas, catálogo, permissões ou armazenamento.
1. Testar dois sinais independentes de sono aos 80 meses, lacuna por idade, negação e teto de nove perguntas.
2. Unificar seleção manual e consulta por expressões verificadas; o texto livre só autoriza uma sugestão quando identifica explicitamente um sinal conhecido, sem inferir diagnóstico.
3. Permitir adicionar/remover sinais no navegador, apresentar cobertura/lacunas e conservar a prévia efêmera, com regressão móvel/desktop.
4. Rodar testes parentais, filtro, TypeScript e browser; reverter somente o PR se necessário.

## Evidência
Base ff870253: faltava escolha para 2 sinais de sono aos 80 meses, e a palavra “sono” podia produzir escolha só por correspondência textual. Os testes novos reproduziram esses defeitos. No navegador da base, a segunda escolha não produzia seis perguntas.
No candidato: 26 testes focalizados aprovados; `npm run check`, `npm run test:filter` e `node tests/e2e/parent-inventory-filter.mjs` com exit 0. Chromium a 390/1280 px confirma seleção e remoção, idade incompatível excluída, seleção digitada com negação, abertura, resposta, releitura de prévia e ausência de escritas clínicas. Nenhuma prova de produção.

## Revisão das lacunas após a comparação
Nos mesmos 24 perfis sintéticos, a main acertou o conjunto esperado em 16, o primeiro candidato em 21, e o candidato corrigido em 24. Esta é uma bateria de regressão usada para orientar a correção, não uma estimativa independente ou validação clínica.
As duas frases que aparecem nos itens entram como expressões curadas; frases longas ou desconhecidas continuam como busca de catálogo, sem indicação automática. O analisador preserva a expressão completa “tenta mas não consegue fazer” antes de segmentar, não presume o escopo de uma negação ambígua com “e” e não sugere a partir de menções contraditórias.
Três regressões reproduzidas no primeiro candidato. Após correção: 29 testes focalizados, comparação de 24 casos, tipos, suíte de filtro e Chromium 390/1280 px, todos exit 0. Sem mudança de sinais do motor clínico, estoque de perguntas, permissões ou armazenamento. Reversão por revert da entrega.
