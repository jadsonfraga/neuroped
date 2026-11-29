# Evolução de escalas: comparabilidade mínima de uma diferença numérica

Base publicada `dfbfae6`; equivalente local `ae31e941`, árvore `cbaa77f68ad89318507e5553dfecbaf74bd0005d`. Frente separada da auditoria de itens sentinela e de alterações ao aplicador de escalas. Reversão: reverter este commit, sem alteração de schema ou dado.

## Achados e limites

- A comparação anterior só entrava no bloqueio quando **ambas** as versões eram preenchidas e diferentes. Ausência em uma ou nas duas permitia diferença, mudança de faixa, nota de intervalo e limiar numérico.
- Mesmo se o motor anulasse a diferença por versão diferente, o gráfico unia todos os pontos como uma única trajetória aparente.
- O GET canônico de avaliações LIVE já entrega `instrumentId`, `instrumentVersion` e `provenanceSource`. O adaptador de Evolução e Pré-consulta conserva versão e agora conserva fonte; não converte respostas em escore. A avaliação LIVE permanece sem escore salvo neste contrato. O GET Pages de resultados DEMO também não publica um total pontuado ou versão nesse contrato; o teste positivo mostra o comportamento com registros históricos sintéticos pontuados, não certifica disponibilidade desse tipo de dado na operação LIVE.
- A fonte de proveniência registra de onde veio o dado, **não** quem respondeu. Se diferentes fontes explícitas estão presentes, os resultados permanecem separados, sem diferença ou ligação; se falta fonte, exibe “Não informada”. Não se supõe identidade de informante, contexto, método, completude, tratamento ou regra de cálculo. Estes ainda são critérios para revisão clínica; o patch não introduz captura ou migração desses metadados.

## Mudança entregue

Pares adjacentes exigem a mesma versão explícita. Versões ausentes, diferentes ou conflitantes, identificadores explícitos diferentes e fontes explícitas diferentes bloqueiam a diferença e avisos derivados. Uma aplicação intermediária sem escore aproveitável não é atravessada. Todos os escores exibíveis continuam na tabela, com versão e fonte; o gráfico só liga pares elegíveis em trechos independentes. A faixa de referência continua sendo a do classificador existente, não uma reclassificação do dado original. A referência configurável de 20% é uma nota meramente aritmética, nunca evidência de melhora, piora ou importância clínica. Não muda dados, escala, respostas, instrumentos, classificação salva ou documentos.

## Prova sintética

- RED unitário: três novas asserções falharam por diferenças indevidas. RED Chromium na página real (perfil local e resultados históricos sintéticos): presença de gráfico para três aplicações sem versão, quando deveria estar ausente.
- Rodar `npm run test:escalas-evolucao`, `npm run test:resumo-pre-consulta` e `npm run test:clinical`. O teste do adaptador LIVE também verifica ID, versão, fonte e escore nulo.
- Com `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` local, compile `VITE_AUTH_MODE=local VITE_OPEN_ACCESS=false VITE_ZONE=full VITE_API_URL= npm run build:client` e rode `npm run test:e2e:escalas-evolucao`. O teste verifica tabela sem perda, dois segmentos separados, ausência de ligação entre fontes/versões e manutenção da nota aritmética neutra.
- Smoke autenticado sem escore: compile com `VITE_AUTH_MODE=remote` e as mesmas opções restantes; execute `EVOLUCAO_TEST_PROFILE=live npm run test:e2e:escalas-evolucao`. Usa respostas de API sintéticas, sem gravar dados. Produção, integração com D1, validação global de release e resultado clínico não são inferidos destas provas.
