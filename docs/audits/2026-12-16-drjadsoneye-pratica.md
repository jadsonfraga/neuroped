# DrJadsoneye — análise prática do aplicativo publicado e melhoria de vigilância

Data: 16 de dezembro de 2026. Ordem do usuário: "aja no app DrJadsoneye,
analise como funciona na prática e melhore".
Base examinada: `main` em `3238c0313` e o aplicativo externo publicado em
`https://drjadsoneye.lovable.app` (código servido lido em 16/12/2026).

## Estado real (onde cada coisa vive)

- **Dentro do NeuroPed** existe apenas a porta de entrada: o atalho
  `DrJadsoneyeShortcut` no menu compartilhado, seus testes de contrato
  (9/9 verdes nesta data), o E2E de navegação e o workflow
  `drjadsoneye-navigation.yml`. Não há código de rastreamento ocular,
  calibração ou métricas neste repositório — confirmado por busca integral
  na árvore e no histórico.
- **O aplicativo EYE em si é um projeto externo (Lovable)**, publicado e
  respondendo: landing, bundle JS e as cinco rotas do fluxo
  (`/avaliacao/identificacao`, `qualidade-tecnica`, `calibracao`, `trials`,
  `relatorio`) retornam HTTP 200 nesta data. Rotas inexistentes retornam
  404 — a hospedagem não mascara rota quebrada com a página inicial.
- O fluxo publicado é: identificação → qualidade técnica (checklist manual
  + consentimento) → calibração (gate de posicionamento MediaPipe +
  5 pontos com WebGazer) → trials → relatório. Tudo processado no
  navegador; identificação e resultados persistem só em `localStorage`.

## Como a análise prática foi feita

O código JavaScript servido pelo aplicativo publicado foi baixado e lido
integralmente nos módulos do fluxo (loja de estado, identificação,
qualidade técnica, calibração, trials, relatório, histórico e página
LGPD). No lado do NeuroPed, o cliente real foi compilado localmente e o
atalho foi exercitado com a API clínica sintética existente (ver
"Evidência local"). Nenhum dado real foi usado.

## Achados classificados

### Defeitos reproduzidos (no aplicativo externo publicado)

1. **O relatório não tem porta de "inconclusivo".** As métricas de cada
   trial registram o percentual de tempo com rosto detectado, mas o
   relatório exibe "Atenção média" e gera interpretação automática
   ("Engajamento visual global elevado/moderado/baixo") sem condicionar
   nada a esse percentual. Com captação quase nula, o relatório apresenta
   percentuais e uma frase clínica como se houvesse sinal — o oposto da
   regra do próprio EYE: sem sinal confiável, o resultado é
   "inconclusivo", nunca um número.
2. **A interpretação automática procura trials que não existem.** O código
   da interpretação busca os trials `rosto`, `lateral` e `perseguicao`;
   o conjunto real publicado tem apenas `social-esq` e `social-dir`
   (social × geométrico com controle de lado). Os ramos de preferência
   por face, assimetria lateral e perseguição nunca executam, e a métrica
   central do paradigma — tempo de olhar social × geométrico — é
   calculada e exibida por trial, mas ignorada pela interpretação.
3. **A página inicial promete estímulos que o app não executa.** O texto
   público anuncia "perseguição em figura-oito" e "alvos laterais de
   alto contraste"; o conjunto publicado roda somente os dois trials
   sociais × geométricos. A promessa pública e o instrumento real
   divergem.
4. **A calibração não calibra a medida.** Os 5 pontos treinam o WebGazer
   (registros sintéticos de posição, pois o lactente não clica), mas os
   trials não usam o WebGazer: medem a razão da íris (MediaPipe) com
   ganhos fixos para todos (2,2 horizontal / 1,8 vertical). O campo
   `precisaoMediaPx` é gravado sempre `null` — a precisão da calibração
   nunca é medida nem declarada.
5. **Qualidade técnica e calibração somem no relatório.** Os dados das
   etapas 2 e 3 são coletados e salvos, mas o relatório não os exibe nem
   os usa para qualificar o resultado.
6. **Os passos do fluxo são endereços diretos.** Dá para abrir
   `/avaliacao/trials` ou `/avaliacao/relatorio` sem identificação, sem
   consentimento e sem calibração; o consentimento só trava o botão
   "Continuar" da etapa de qualidade técnica.

### Limitações técnicas reais da plataforma (não são defeitos de código)

- Webcam comum sem hardware dedicado tem precisão de olhar limitada; a
  razão da íris é um estimador grosseiro, adequado a paradigma de
  preferência (olhar relativo entre dois lados), não a coordenadas
  absolutas finas. O paradigma social × geométrico publicado é compatível
  com essa precisão; qualquer leitura mais fina não seria honesta.
- O aplicativo depende, em tempo de execução, de CDNs de terceiros para
  os modelos (esm.sh, jsDelivr, Google Storage) e para o WebGazer
  (servidor da Brown University). Sem rede ou com o CDN fora do ar, a
  calibração não inicia — o app oferece o "modo rápido" (pular), que o
  próprio texto reconhece usar "calibração padrão".

### Já correto — não mexer

- O **gate de posicionamento** é real e bem construído: rosto centrado
  (janela definida), largura do rosto compatível com 50–60 cm, inclinação
  ≤ 8°, olhos abertos via blendshapes, tudo sustentado por 1,2 s antes de
  liberar a calibração.
- O **paradigma social × geométrico com controle de lado** (dois trials
  espelhados) é metodologicamente correto para olhar preferencial.
- Fixações por permanência (deslocamento < 0,04 por ≥ 180 ms), dwell por
  AOI e mapa do olhar são calculados a partir das amostras reais
  coletadas — quando há amostras.
- Aviso de "uso exclusivo para estudo e pesquisa" presente na entrada; o
  vídeo do trial fica só em memória (baixável pelo operador) e nada é
  transmitido. Ressalva de redação: a frase pública "nenhum frame é
  armazenado" é imprecisa diante da gravação local existente.
- No NeuroPed: atalho sem nenhum dado de paciente, nova aba isolada
  (`noopener noreferrer`, `referrerPolicy="no-referrer"`), consulta
  preservada — contrato coberto por testes.

### Decisão clínica pendente (do usuário, não desta frente)

- Limiar mínimo de sinal (ex.: percentual de rosto detectado e número de
  amostras) a partir do qual um trial pode produzir números em vez de
  "inconclusivo". É decisão clínica do Dr. Jadson; o código externo deve
  apenas aplicá-la.

## Melhoria entregue nesta PR (lado NeuroPed)

O smoke de destino do workflow `drjadsoneye-navigation.yml` buscava **só a
página inicial**: uma republicação que mantivesse a entrada viva mas
quebrasse as rotas do fluxo — ou o bundle JS referenciado — continuaria
verde enquanto o EYE estivesse clinicamente inacessível. A melhoria:

- `scripts/drjadsoneye-destination-smoke.mjs` verifica a superfície
  publicada inteira: página inicial (200, HTML, mesma origem), o bundle
  JS referenciado por ela (200, JavaScript) e as **cinco rotas do fluxo**
  (200, HTML). Disponibilidade HTTP apenas — não valida câmera nem
  precisão clínica, como já declarava o smoke anterior.
- `tests/unit/drjadsoneye-destination.test.mjs` (6 testes) prova o
  contrato contra um servidor-fixture local, incluindo o caso que o smoke
  antigo aceitava: entrada saudável com `/avaliacao/relatorio` em 404
  **reprova** na verificação nova.
- Executado contra o destino real nesta data: **7/7 verificações verdes**
  (entrada, bundle e as cinco rotas respondem).
- **A ligação no workflow está escrita e validada localmente, mas não
  pôde ser enviada nesta PR**: o GitHub recusa que o GitHub App usado
  pelo conector crie/altere arquivos em `.github/workflows/` (403 —
  permissão `workflows` ausente na instalação), e o `push_files` do
  conector também foi recusado (403 ao criar a árvore). A PR entrega
  script, testes e este documento; o passo exato para ligar o workflow
  está no apêndice abaixo, para aplicação pelo editor web do GitHub ou
  por push com permissão de workflows. Sem essa ligação, script e testes
  existem no repositório mas ainda não rodam na CI — declarado, não
  disfarçado.

## Bloqueio externo — correções no aplicativo EYE

`BLOCKED_EXTERNAL_LOVABLE_NOT_CONNECTED`: as correções dos defeitos 1–6
vivem no projeto Lovable do DrJadsoneye, cujo código-fonte não está neste
repositório nem em clone local. O conector do Lovable consta
**não conectado** neste ambiente (`/opt/hatch/bin/lovable status` →
`auth_status: not_connected`). Para executar as correções é preciso:
(1) o usuário conectar o Lovable pelo fluxo próprio do conector;
(2) conceder escopo de escrita quando solicitado. Nenhuma correção no
aplicativo externo foi feita ou deve ser declarada a partir desta PR.

Lista exata do que corrigir lá, quando o acesso existir:

1. Porta de validade no relatório e por trial: abaixo do limiar clínico
   definido pelo usuário, exibir "inconclusivo — sinal insuficiente" e
   suprimir percentuais e interpretação daquele trial.
2. Interpretação automática ligada aos trials reais (`social-esq`,
   `social-dir`), usando o dwell social × geométrico; remover os ramos
   mortos (`rosto`, `lateral`, `perseguicao`) ou implementar os trials.
3. Alinhar o texto público aos estímulos que o app realmente executa.
4. Declarar a calibração como ela é: medir e exibir um erro de
   calibração ou remover a promessa de precisão; registrar no relatório
   o modo usado (automática/manual) e a qualidade da captação.
5. Exibir no relatório as seções de qualidade técnica e calibração já
   coletadas.
6. Travar a navegação direta para `trials`/`relatorio` sem as etapas
   anteriores concluídas (identificação e consentimento ao menos).

Risco de não executar: o relatório continuar apresentando números e
frases interpretativas a partir de captação insuficiente, contrariando a
regra de honestidade do próprio instrumento. Verificação da conclusão:
republicar o app e repetir esta leitura do código servido + o smoke novo.

## Evidência local (NeuroPed, 16/12/2026)

- `npm ci` (exit 0) e `npm run build:client` (exit 0) na base
  `3238c0313`.
- `node --test tests/unit/drjadsoneye-shortcut.test.mjs`: 9/9.
- `node --import tsx tests/unit/route-guard-policy.test.ts`: verde.
- `node --test tests/unit/drjadsoneye-destination.test.mjs`: 6/6
  (vermelho antes da implementação, pela ausência do script).
- `node scripts/drjadsoneye-destination-smoke.mjs`: 7/7 contra o destino
  publicado.
- E2E `tests/e2e/drjadsoneye-navigation.mjs`: as asserções anteriores ao
  clique passam (atalho único, visível, href/target/rel corretos, alvo
  ≥ 44 px, print `desktop-before.png` gerado), mas a navegação externa
  **não conclui nesta VM**: o Chromium local recebe
  `net::ERR_TUNNEL_CONNECTION_FAILED` ao abrir o destino — limitação da
  rede desta máquina virtual, mesma classe do
  `BLOCKED_EXTERNAL_LOCAL_EXECUTION` registrado em 2026-09-27. A prova de
  navegador completa roda na CI (GitHub), não aqui. Nada disso é defeito
  do aplicativo nem do atalho: o destino responde por fora do navegador
  local (curl e o smoke acima).

## Rollback

Reverter esta PR retira o script novo, seus testes e este documento. O
smoke volta a cobrir só a página inicial. Nenhuma migração, dado ou rota
do NeuroPed é afetado; o aplicativo externo não é tocado em nenhum
cenário.

## Apêndice — ligação do workflow (aplicação manual)

Em `.github/workflows/drjadsoneye-navigation.yml`:

1. Nos dois blocos `paths:` (pull_request e push), adicionar:
   - `"tests/unit/drjadsoneye-destination.test.mjs"`
   - `"scripts/drjadsoneye-destination-smoke.mjs"`
2. Substituir o passo inline "Published destination HTTP smoke" por:

```yaml
      - name: Destination smoke contract (fixture)
        run: node --test tests/unit/drjadsoneye-destination.test.mjs
      - name: Published destination HTTP smoke (landing, bundle and flow routes)
        # HTTP availability only: this does not validate camera use or clinical accuracy.
        run: node scripts/drjadsoneye-destination-smoke.mjs https://drjadsoneye.lovable.app
```

Validado localmente nesta data: YAML parseado, os dois comandos executados
com exit 0 (6/6 testes; 7/7 verificações contra o destino real).
