# Auditoria de 10/12/2026: semântica e teclado dos controles

Base reproduzida: `6dbe3d48b2c7f41d1a806d6f08247b0061f98664`. A regressão é única para as três rotas e constrói o cliente autenticado pela infraestrutura existente. As rotas públicas são exercitadas sem login; o formulário de 100 itens usa a API clínica sintética apenas para login e leitura do contexto. Tráfego externo fica bloqueado e nenhuma operação clínica de escrita é permitida pela prova. É teste de interface, não certificação de acessibilidade por leitor de tela nem prova de emissão PANT/PANTY.

| Achado | Vermelho na base | Verde requerido |
| --- | --- | --- |
| Orientação aos Pais | Campo sem rótulo associado | Nome acessível independente do placeholder, foco, filtro por teclado e estado vazio. |
| Curvas de Crescimento | Seletor não era um grupo nomeado com opções | Rádios nativos em grupo Sexo, seleção anunciada, operação por setas e Tab, indicação visual de foco e recálculo por teclado e ponteiro. |
| Formulário PANT | Cinco estados de expansão ausentes | Todos os estados e relações botão–painel, Enter e Espaço, foco retido, expansão exclusiva, resposta mantida e revisão bloqueada enquanto incompleto. |

Reproduzir desde a raiz com `node --test tests/e2e/auditoria-10dez-acessibilidade.mjs` após `npm ci` e instalação do Chromium do Playwright. Havendo Chromium no ambiente, indique-o com `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. A suíte invalida build anterior quando as fontes ou o perfil mudam.

## Antes de publicar

- Executar a regressão no SHA candidato, junto de `npm run check` e `npm run lint`; não converter falha de lançamento do navegador em skip.
- Verificar manualmente foco e anúncio dos controles em VoiceOver/Safari ou NVDA, com navegador e dispositivo reais quando disponíveis. O ensaio automatizado não afirma que essa rodada ocorreu.
- Não confundir o formulário PANT com o motor de emissão dos laudos.
- Reversão: reverter apenas o commit destes controles e respectivas regressões. Não há alteração de infraestrutura, banco ou dados para reverter.
