# Comparação longitudinal de escalas

Base `dfbfae639719e31dea8f26b37900d3d1f1a9e970`. Lote P2 restrito ao motor de evolução e à sua apresentação.

## Falhas reproduzidas

- Uma aplicação sem versão era comparada diretamente com outra versionada. No teste, o motor calculou delta 16 onde a comparação deveria estar bloqueada.
- Uma diferença de 10 pontos no PHQ-A gerava o alerta `variacao-expressiva` por ultrapassar 20% da amplitude, limiar sem validação psicométrica.
- A página oferecia ajuste desse limiar e o resumo pré-consulta reutilizava seu alerta.

## Mudanças

Aplicações com versão ausente ou diferente permanecem listadas, mas não geram delta nem alerta de mudança de faixa entre si. Uma aplicação sem versão também deixa de receber faixa calculada com a regra atual. Quando há par incompatível, o gráfico conectado dá lugar à tabela e à explicação da incompatibilidade. A coluna de versão permite conferir a origem. O alerta por percentual de amplitude e seu controle foram removidos. Mudanças entre faixas já registradas continuam disponíveis para pares com a mesma versão identificada.

## Verificações executadas

- `npm run test:clinical`: aprovado, incluindo evolução e resumo pré-consulta.
- `npm run test:e2e:escalas-evolucao`: aprovado com paciente e avaliações sintéticos no modo local; confirmou gráfico para versões explícitas e bloqueio quando a última versão falta.
- `npm run check`, `npm run lint` e `npm run build:client`: aprovados.
- `git diff --check`: aprovado.

## Limites e curadoria pendente

- A identidade de versão, isoladamente, não demonstra compatibilidade de informante, contexto, método, completude ou mudanças terapêuticas. Essas informações precisam de contrato persistido e revisão adicional antes de considerar a evolução clinicamente homologada.
- O motor ainda utiliza o cadastro atual de faixas para aplicações com uma versão explícita. É preciso vincular versões históricas às regras de cálculo correspondentes antes de uma interpretação longitudinal completa.
- O teste de navegador cobre a rota local com dados sintéticos. A rota LIVE preserva avaliações sem escore e requer prova de integração própria após o contrato de versões e pontuação ser definido.
- Nenhum registro histórico foi migrado ou reescrito. Testes usam somente dados sintéticos.

## Reversão

Reverter este PR restaura a apresentação e os alertas anteriores. Não há migração de dados.
