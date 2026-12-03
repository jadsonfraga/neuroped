# Filtro parental: escolher por sinal e idade
Implementar e testar no banco descritivo existente, sem mudar escalas clínicas, catálogo, permissões ou armazenamento.
1. Testar dois sinais independentes de sono aos 80 meses, lacuna por idade, negação e teto de nove perguntas.
2. Unificar seleção manual e consulta por expressões verificadas; o texto livre só autoriza uma sugestão quando identifica explicitamente um sinal conhecido, sem inferir diagnóstico.
3. Permitir adicionar/remover sinais no navegador, apresentar cobertura/lacunas e conservar a prévia efêmera, com regressão móvel/desktop.
4. Rodar testes parentais, filtro, TypeScript e browser; reverter somente o PR se necessário.

## Evidência
Base ff870253: faltava escolha para 2 sinais de sono aos 80 meses, e a palavra “sono” podia produzir escolha só por correspondência textual. Os testes novos reproduziram esses defeitos. No navegador da base, a segunda escolha não produzia seis perguntas.
No candidato: 26 testes focalizados aprovados; `npm run check`, `npm run test:filter` e `node tests/e2e/parent-inventory-filter.mjs` com exit 0. Chromium a 390/1280 px confirma seleção e remoção, idade incompatível excluída, seleção digitada com negação, abertura, resposta, releitura de prévia e ausência de escritas clínicas. Nenhuma prova de produção.
