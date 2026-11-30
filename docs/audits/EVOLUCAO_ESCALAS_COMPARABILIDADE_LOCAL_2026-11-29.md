# Evolução de escalas: consolidação dos rascunhos #1452 e #1456

Base publicada na reconciliação: `e9ab7b056da8efb42c14fd372ecdbf7a96e03d8b`. Frente separada do aplicador de escalas e das auditorias de sentinelas. Reversão: reverter a entrega consolidada; não há alteração de contrato, migração ou escrita de dado.

## O que muda

- A tabela preserva os escores salvos, versão e fonte. Versão ausente ou conflitante não recebe faixa retrospectiva. Os pares adjacentes exigem a mesma versão explícita e a mesma categoria de fonte humana registrada. Fonte vazia ou genérica (por exemplo, instrumento ou sistema) não identifica a categoria do informante. Esses casos, metadados incompatíveis e lacunas intermediárias bloqueiam diferença e ligação, com motivo visível. Pares elegíveis continuam em trechos independentes no gráfico.
- Não há ajuste percentual na página, alerta por tamanho da diferença nem entrada desse alerta no resumo pré-consulta. Diferença numérica continua na tabela quando elegível. A mudança entre faixas de referência existentes continua separada. O texto copiável lista cada aplicação individualmente, sem setas que conectem escores incompatíveis.
- O GET canônico de avaliações LIVE entrega identificador, versão e fonte; este adaptador preserva esses metadados. Sem escore salvo, exibe registro pendente com a versão e a fonte, sem gráfico ou alerta. Respostas/documentos não são reclassificados nem convertidos em escore.
- A categoria de fonte humana não prova quem respondeu. Igualdade de versão não prova completude, tratamento, contexto, método ou comparabilidade clínica. Quando há versão, as faixas exibidas continuam sendo referências atuais do app, não comprovação de regra histórica específica. O vínculo formal das regras de pontuação de cada versão permanece pendente.

## Prova e limites

- RED da reconciliação sobre o código do #1452: cinco asserções falharam, incluindo alerta para diferença de 6 pontos entre 20 e 26 na mesma faixa do PHQ-A, faixa inferida em dado sem versão e seta indevida entre escores no texto. O caso sintético de 6 pontos em 27 é prova de remoção, não recomendação de limiar.
- `npm run test:clinical` inclui Evolução e Resumo Pré-consulta. `node --import tsx --test tests/unit/escalas-evolucao.test.ts tests/unit/resumo-pre-consulta.test.ts tests/unit/patient-prefill-source.test.ts` cobre os casos focais.
- Chromium em `npm run test:e2e:escalas-evolucao` sobre build local real: histórico pontuado sintético, tabela sem perda, dois trechos separados, bloqueio por fonte/versão e diferença sem alerta percentual.
- Chromium em `EVOLUCAO_TEST_PROFILE=live npm run test:e2e:escalas-evolucao` sobre build remoto real: login sintético e resposta sintética no contrato LIVE, com duas aplicações identificadas e sem escore. A prova não usa D1, produção, dados reais, homologação clínica nem supõe disponibilidade de escores no LIVE.

- RED adicional com dois registros de mesma versão e fonte vazia: delta indevido de +8. A regressão verifica também fonte técnica igual, mista ou ausente. Chromium em Evolução e Resumo Pré-consulta conserva a tabela sem linha, delta ou alerta de faixa nessas aplicações; o par de controle com categoria humana registrada continua comparável. As APIs nesses ensaios de interface são sintéticas.
