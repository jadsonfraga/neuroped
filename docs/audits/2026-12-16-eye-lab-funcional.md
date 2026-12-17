# Dr. Jadson Eye — Laboratório funcional de rastreamento ocular (2026-12-16)

Ordem do usuário: "ENTREGUE ALGO QUE FUNCIONE EXATAMENTE NA MESMA LÓGICA DE
EYE TRACKING". Esta entrega é um módulo NOVO e aditivo dentro do NeuroPed
(rota `/eye-lab`, área logada, classificada como sensível — só
admin/profissional). Não altera o app Dr. Jadson Eye publicado (Lovable,
frente da PR #1900) nem nenhuma rota/fluxo existente.

## O que funciona (provado)

Fluxo completo na lógica de um eye tracker real, tudo no navegador:

1. **Consentimento explícito** antes de a câmera ser tocada (o botão fica
   desabilitado sem o aceite; contrato em `tests/unit/eye-lab-static.test.mjs`).
2. **Captura por webcam** (getUserMedia + MediaPipe FaceLandmarker, a mesma
   pilha do app publicado): só saem amostras numéricas da razão da íris —
   nenhum quadro de vídeo é gravado, enviado ou persistido.
3. **Calibração de verdade**: 9 pontos, mediana das amostras por ponto
   (ignorando piscadas e perda de rosto) e ajuste de um modelo afim
   olhar→tela por mínimos quadrados (`fitAffine`).
4. **Validação independente**: 4 pontos fora do ajuste; o erro médio/máximo
   em px (e em graus estimados, só em tela cheia com largura da tela e
   distância declaradas) é a qualidade oficial da sessão.
5. **Tarefas com registro sincronizado** (mesmo relógio para estímulo e
   amostras): perseguição suave (alvo em Lissajous), preferência visual
   rosto × geométrico com lados contrabalançados, sacadas orientadas
   (10 alvos periféricos).
6. **Derivação honesta do sinal** (`client/src/features/eye-lab/engine.ts`):
   fixações por I-DT (dispersão), sacadas entre fixações (amplitude e
   velocidades, com a de pico declarada limitada pela taxa de quadros),
   permanência por área de interesse sobre o tempo VÁLIDO, erro de
   perseguição olhar–alvo e latência de sacada por entrada sustentada.
7. **Qualidade medida e veredito**: % de amostras válidas, taxa efetiva,
   maior perda contínua e erro de validação alimentam `sessionVerdict` —
   abaixo dos limiares técnicos declarados (`SIGNAL_LIMITS`), a sessão é
   **INCONCLUSIVA** e nenhuma métrica derivada é exibida. Sem escore,
   diagnóstico ou classificação. Relatório com trajetória e mapa de calor
   derivados das amostras e exportação JSON local.

## Evidência

- Motor: `tests/unit/eye-lab-engine.test.ts` — 12 testes com gabarito
  sintético conhecido (o ajuste recupera o modelo verdadeiro; I-DT acha as
  3 fixações plantadas; dwell reparte 42/58 como plantado; latência de
  240 ms é medida; veredito fecha em inconclusivo com sinal fraco ou
  calibração ruim). Ligados ao CI via `test:quick-wins`.
- Fluxo ponta a ponta executado localmente (build de desenvolvimento,
  harness descartável removido antes do commit) no modo de demonstração
  sintética — que atravessa o MESMO pipeline (calibração→validação→
  tarefas→relatório): calibração 9/9 pontos, erro de validação de 3 px;
  perseguição com 95% de amostras válidas e erro médio de 52 px (o atraso
  plantado de 130 ms aparece na medida, como deve ser); permanência no
  rosto de 73% na apresentação à esquerda; latência mediana de sacada de
  253 ms contra 230 ms plantados; 10/10 alvos alcançados; zero erros de
  página. Prints gerados na sessão de trabalho (não commitados).
- `npm run check` (tsc + functions), ESLint dos arquivos novos/alterados,
  `npm run build:client`, `known-routes-sync`, `route-guard-policy`,
  `public-curadoria-static` e `drjadsoneye-shortcut` verdes localmente.

## O que NÃO foi provado aqui (honestidade)

- **A captura com webcam e rosto reais não rodou nesta VM** (não há câmera;
  o Chromium headless não entrega rosto ao MediaPipe). O trecho câmera→
  amostras é o mesmo do app Dr. Jadson Eye já publicado e em uso; todo o
  restante do pipeline está provado. O primeiro teste com webcam real é o
  do Dr. Jadson na prévia.
- Graus são ESTIMATIVA: só aparecem em tela cheia, com largura física da
  tela e distância declaradas por quem opera; fora disso, só px.
- Precisão de webcam é de dezenas de pixels — não comparável a eye tracker
  dedicado; o relatório declara isso.

## Modo demonstração sintética

A página oferece uma fonte sintética claramente rotulada ("FONTE
SINTÉTICA — demonstração do fluxo, sem medida real" em todas as telas e no
JSON exportado) que gera a razão bruta de um olhar simulado com modelo
conhecido, para testar o fluxo sem câmera. Nunca se mistura com medida
real: a fonte é escolhida no início e carimbada na sessão.

## Arquivos

- `client/src/features/eye-lab/engine.ts` — motor puro (calibração,
  qualidade, fixações, sacadas, AOI, perseguição, latência, veredito).
- `client/src/features/eye-lab/source.ts` — fontes webcam e sintética.
- `client/src/pages/eye-lab.tsx` — página do fluxo completo.
- `client/src/App.tsx` — uma rota nova (`/eye-lab`), aditiva.
- `client/src/security/knownRoutes.ts` — registro da rota.
- `client/src/security/routeGuardPolicy.ts` — `/eye-lab` em
  `SENSITIVE_ROUTES` (só admin/profissional).
- `tests/unit/eye-lab-engine.test.ts`, `tests/unit/eye-lab-static.test.mjs`
  — ligados em `test:quick-wins` (package.json).

## Rollback

Reverter o merge desta PR remove a rota e o módulo; nenhuma migração,
nenhum dado persistido (sessões vivem só em memória), nenhum outro fluxo
tocado.
