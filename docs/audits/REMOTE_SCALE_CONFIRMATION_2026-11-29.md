# Escalas remotas: convite utilizado não confirma qual tentativa foi aceita

Base: `dfbfae639719e31dea8f26b37900d3d1f1a9e970`.

## Contrato observado

- A lista fechada do canal remoto contém Q-CHAT-10 (10 itens), PSC-17 (17), ARI (6 itens de sintomas), GAD-7 pediátrico (7) e SMFQ (13). Os cinco descritores da origem e os cinco retornos públicos não têm metadados de sentinela. O público recebe texto, opções sem pesos, a orientação de segurança e o consentimento, sem interpretação ou escore. Questões sobre humor e internalização não implicam ausência de risco e não tornam o canal monitorado.
- Os convites para instrumentos de autolesão/ideação e outros instrumentos fora da lista são rejeitados antes de gerar token. M-CHAT retirado não pode receber convite novo; nada mudou no histórico.
- A interface comprova apenas o estado do envio. A confirmação válida grava as respostas e marca revisão como pendente. A revisão é uma ação distinta do profissional. A orientação explícita é de que este não é um canal de urgência ou monitoramento em tempo real.

## Falha e mudança

Quando o Worker persistia e o navegador não recebia a resposta HTTP, uma repetição manual recebia `409 SCALE_ALREADY_SUBMITTED`. A página antiga permanecia editável e oferecia tentativas sucessivas, embora o convite já tivesse uma resposta. Agora, somente esse par de status e código estruturado abre um estado terminal: o convite já recebeu uma resposta para revisão, sem atribuí-la a uma tentativa específica. A edição local termina sem sinalizar sucesso da tentativa; o mesmo estado aparece se o convite for reaberto. Não há reenvio automático, nova rota, nova elegibilidade, indicação de revisão humana ou ampliação do contrato. Outros conflitos preservam a mensagem original e o comportamento anterior.

## Reprodução isolada

Use build autenticado (`VITE_AUTH_MODE=remote VITE_API_URL='' npm run build:client`), Pages Functions compiladas (Wrangler 4.168.0) e Chromium local. Aponte `SCALE_RETRY_WORKER` ao arquivo compilado e `SCALE_RETRY_MINIFLARE` ao módulo local do Miniflare da mesma instalação. Execute:

```sh
node tests/e2e/fixtures/run-remote-scales-local.mjs --remote-confirmation
```

O harness gera apenas credenciais e convites fictícios em loopback, bloqueia tráfego externo e descarta o D1 ao concluir. O cenário abre os cinco formulários na rota pública real, recusa nove IDs fora da lista, simula um corte antes de gravar e outro depois de um 201 real, verifica o comportamento de 409 de outro código e relê a primeira resposta em uma sessão profissional nova. Os contadores da fixture exigem duas respostas únicas pendentes, duas trilhas e nenhum envio externo. O modo original, sem argumentos, continua executando convite, resposta e revisão profissional da suíte existente.

## Limites e rollback

O ensaio não testa pacientes reais, monitoramento de equipe, adequação do informante para cada idade ou instrumento, nem validação clínica. Nenhum link foi criado fora do D1 descartável. Reverter o commit restaura a página anterior, sem banco, segredo, migração ou permissão para desfazer.

## Revalidação na sequência de publicação

Na base reconciliada com #1448 e o conjunto de #1450, execute `npm run test:e2e:scale-remote-confirmation`. O lançador reutiliza o build autenticado e o Worker/D1 sintético da prova clínica, mas não modifica os cenários de prontuário, laudo ou alerta parcial. A prova independente passou 1/1 em 11,7 s após build e compilação, com zero tentativas de comunicação externa. O comando não testa produção, não muda o catálogo e não confirma revisão médica.

O workflow Verify NeuroPed executa este cenário como etapa própria e bloqueante. A etapa anterior de alerta parcial continua chamando o mesmo comando e as mesmas asserções.
