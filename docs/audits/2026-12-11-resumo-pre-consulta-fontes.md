# Resumo pré-consulta LIVE: fontes para revisão (#1380)

Na base `eb89883`, a página não indicava respostas remotas pendentes nem o último diário. Falhas em escalas seguiam como lista vazia, inclusive no texto copiado. O GET padrão de intake traz até 100 convites com submissões decifradas. A listagem padrão dos diários pode trazer até 500 registros completos e o modo `return-evidence` se limita a Escola e Aderência. Nenhum deles é apropriado para o indicador de data e origem sem supercoleta.

- Os GETs já existentes de intake e diários ganham a projeção explícita `view=previsit-summary`. Retornam, respectivamente, até cinco submissões pendentes com data/tipo do informante e apenas o último registro ativo de qualquer diário, com data do relato, data de lançamento e origem informada. Não selecionam ciphertext nem devolvem respostas, notas ou nomes. Preservam autenticação, papel clínico, exigências de configuração e criptografia LIVE, entitlement e vínculo do paciente com a clínica. Chamadas antigas mantêm seu formato.
- O quadro é independente do texto clínico copiado. As fontes pendentes são indicadores operacionais, não achados. A revisão continua na ficha do paciente; ao abrir, o painel existente reconsulta a lista para não mostrar a ausência antiga quando uma resposta chegou desde a leitura anterior. Não há novo caminho de escrita, integração com IA ou alteração de schema.
- Falhas ou retornos incompatíveis de intake, diário ou escalas são exibidos como indisponibilidade. Não viram estado vazio nem estimativa de escore. O resumo textual também registra indisponibilidade de escalas.

## Testes

`tests/unit/previsit-live-metadata.test.ts`: handlers com SQLite descartável e middleware real; conteúdo excluído da projeção, permissões, outra clínica, cobrança, ordenação, limite e readback após revisão real do handler. `tests/e2e/previsit-live-metadata.mjs`: Chromium com API controlada para verificar integração de tela, falso vazio, retorno da ficha, falha/retry e troca de paciente. Ambos fazem parte do CI existente de Consulta de hoje.

`tests/e2e/live-diary-return-evidence.mjs`: cenário manual adicional com Chromium, Pages Functions via Miniflare e D1 local. Usa somente registros fictícios; demonstra resposta recebida, revisão na ficha existente, atualização do indicador, origem do diário e recuperação após falha de transporte.

Rollback: reverter o commit deste domínio. Nenhuma migração, alteração de regra clínica ou escrita histórica.
