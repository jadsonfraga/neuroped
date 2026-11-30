# Sentinelas de ideação e autolesão em dois instrumentos autorais

Base `dfbfae639719e31dea8f26b37900d3d1f1a9e970`. Instrumentos `idafeni` e `einpi-drj-v1`.

## Falha reproduzida

O gerador `buildWithSentinels` atribuía somente o emoji ⚠️ a itens de risco. O fluxo de aplicação `GenericScale` identifica respostas de risco pelo campo estruturado `sentinel.positiveOptionIndexes`. O novo teste falhou na base com `actual: undefined` para o item de ideação do `idafeni`.

## Correção deste lote

Os itens de fala de morte/ideação autolesiva e de automutilação/tentativa de suicídio dos dois instrumentos recebem `sentinel` com respostas positivas 1, 2 e 3. Enunciados, ordem, alternativas, pontuação, IDs e rotas permanecem registrados como antes. O teste está ligado a `test:interactive`.

## Pendências de segurança e curadoria

- Os demais itens de risco deste gerador ainda precisam de categorias e orientações próprias. O alerta atual de `GenericScale` descreve ideação suicida/autolesão e não deve ser reutilizado para regressão, crises, violência ou outros riscos.
- A prévia parcial da aplicação interrompida está em revisão na PR #1450. Esta mudança não deve ser liberada clinicamente antes da integração e verificação desse bloqueio.
- Os limites percentuais de gravidade do gerador autoral, versões, fontes, licenças e adequação dos enunciados continuam sujeitos à revisão do catálogo. A correção de metadado não constitui homologação do instrumento.
- Aplicação remota, prontuário, exportação e recuperação histórica dos dois instrumentos ainda precisam de provas de ponta a ponta para este caso.

## Reversão

Reverter este PR remove apenas os dois metadados de sentinela e seu teste. Nenhuma migração ou escrita histórica é necessária.
