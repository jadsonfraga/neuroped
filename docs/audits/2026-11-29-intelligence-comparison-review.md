# NeuroPed Frontier · revisão rastreável de comparações LIVE

Rastreamento: [#1000](https://github.com/jadsonfraga/neuroped/issues/1000).

## Problema e recorte

O motor longitudinal LIVE já calcula comparações estruturais, conserva proveniência e recusa dados de outro paciente ou clínica, mas não tinha consumidor visual. A inspeção pelo médico exigia reconstruir os vínculos dos eventos manualmente. Este incremento expõe somente pares de medições vinculados a objetivos, por solicitação do profissional no detalhe do paciente. Não cria banco, módulo de registro, alerta automático, diagnóstico, envio, rascunho, nem substitui a PRÉ ou Combinados. Escuta fornece outras fontes; este incremento não extrai arquivos, não resume transcrições e não registra aceite.

- Antes: nenhuma ação no detalhe LIVE para abrir a linhagem de uma comparação.
- Depois: uma consulta intencional e uma expansão do par mostram as duas fontes, valores, natureza, datas de ocorrência e lançamento, contexto, autoria técnica, vínculo e IDs. Estado de revisão é explicitamente não registrado. A fonte registrada não é identificação do informante.
- Regra: mesma medida, objetivo, domínio, unidade, contexto e janela cadastrada para acompanhar valores. Uma janela ausente permanece visível como lacuna, não como equivalência. Fontes distintas são mostradas lado a lado sem arbitrar qual está certa; diferença aritmética não é melhora, piora ou efeito de intervenção.

## Referências e adaptação

- [Abridge Linked Evidence](https://www.abridge.com/product): adota o princípio de abrir as fontes de uma afirmação, sem copiar interface, conteúdo ou processamento.
- [HL7 FHIR R4 Provenance](https://hl7.org/fhir/R4/provenance.html): inspira a separação entre recurso, agente, ocorrência e registro. Esta entrega não afirma conformidade nem interoperabilidade FHIR.

## Privacidade, limites e reversão

O endpoint já existente reutiliza a leitura canônica LIVE (autenticação, associação persistida, permissões, paciente, clínica). A visão solicitada é uma projeção, sem notas livres de documentos, resultado bruto, rascunho ou hash. A interface guarda o retorno somente no estado volátil do componente e descarta resposta ao trocar escopo, sair da sessão ou fechar a inspeção. Não depende de IA, serviços externos, nova migração ou credenciais. A janela de até 500 eventos não é o histórico integral, e pares truncados são sinalizados; medidas precisam de metadados estruturados já existentes. A tela não calcula nem altera escores de instrumentos. Reverter este PR retira a projeção e a interface, sem apagar ou migrar registros.

Métrica inicial verificável: uma consulta de rede voluntária (zero ao abrir o detalhe) e um gesto para abrir um par; duas referências por comparação; zero gravações de eventos por leitura. Ainda sem medida de ganho clínico em uso real.

## Reprodução sintética

- `node --experimental-strip-types --test tests/unit/value-clinical-intelligence.test.mjs`
- `npm run check`, lint dos arquivos alterados e `npm run build:client` no perfil remoto local.
- `node tests/e2e/live-intelligence-comparisons.mjs`, com `INTELLIGENCE_TEST_WORKER` apontando para Pages Functions compiladas localmente e `INTELLIGENCE_TEST_MINIFLARE` para Miniflare. Usa Chromium e D1 isolado; senha/chaves fictícias efêmeras e saída de rede bloqueada.
- Fora deste ciclo: agregação entre módulos que ainda não registram desfechos canônicos, revisão clínica gravada, citações científicas contextualizadas e validação de produção. Não houve merge ou deploy.
