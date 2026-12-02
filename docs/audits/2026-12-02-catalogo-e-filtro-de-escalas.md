# Revisão do catálogo e do filtro de escalas

A revisão começou na `main` em `b8cca50`. O Chromium abriu 71 destinos da navegação em viewport de 390 px com uma sessão profissional sintética. A passagem registrou as rotas, a montagem das telas e erros do navegador. A validação de interações se concentrou em escalas e no filtro.

## Catálogo de neuropsiquiatria infantil

- A leitura da ficha compacta voltou a renderizar as referências PubMed presentes em 109 das 112 fichas.
- A busca usa a normalização compartilhada do aplicativo e aceita variações de espaços, acentos e pontuação. Os botões de sinais e sintomas filtram as etiquetas cadastradas nas fichas e combinam com idade, queixa e política de uso.
- A idade usa o parser compartilhado com o registro mundial. As fichas preservam o texto original da fonte. As faixas estruturadas respeitam limites como `≥ 4 anos` e `≤ 24 meses`.
- A interface omite o seletor de categoria quando o registro inteiro está sem categoria. As fichas informam quando o respondente não foi registrado. O estado vazio oferece recuperação pela busca ou pela limpeza dos filtros.

## Filtro clínico

- Voltar entre as três abas preserva os parâmetros estruturados. A aba selecionada pode ser acionada novamente sem criar outra entrada no histórico.
- O limite de tempo acompanha a sessão da aba. Recarregar a página mantém a busca e o limite aplicados. A URL mantém os parâmetros estruturados e o texto livre fica na sessão.

## Verificação e reversão

Os gates da entrega são `npm run check`, `npm run test:filter`, `npm run test:interactive`, `npm run audit:navigation`, `npm run build:client` e os testes de navegador de acesso visitante, SNAP-IV e escalas autorais. A reversão é pelo Git, nos arquivos da entrega. O trabalho usa a arquitetura React e Vite existente e dispensa migrações.
