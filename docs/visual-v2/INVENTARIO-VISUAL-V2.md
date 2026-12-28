# Inventário Visual V2 — rotas, públicos, estados e status de prova

Base: `95436078` (main, 2026-12-21). Fonte: `client/src/App.tsx` (wouter,
hash routing), sidebar por papel e guards (`RouteGuard`). Fixture padrão das
capturas: storage aceito das auditorias do repo (`ACCEPTED_FIRST_VISIT_STORAGE`),
dados 100% sintéticos, build estática local — nenhuma flag de produção foi
ativada por esta missão. Status de prova refere-se à evidência existente na
base: **VP** = `audit:visual-proof` (matriz Chromium), **VA** =
`audit:visual-authenticated`, **E2E** = suíte e2e nomeada, **V2** = capturada e
inspecionada nesta missão (Fase 1), **NV** = não verificado (fica no
denominador, com motivo).

## Públicas / institucionais (sem login)

| Rota | Público | Template | Estados relevantes | Flag | Fixture | Prova |
|---|---|---|---|---|---|---|
| `/` (capa + home) | público/família/profissional | Editorial + capa de entrada | carregamento (splash), primeira visita | — | storage aceito | VP, V2 |
| `/sobre` | público | Institucional Premium | — | — | sintética | V2 (só verificar: selo ✓) |
| `/familia` | família | Institucional família | — | — | sintética | V2 (captura) |
| `/sobre-neuroped` | público | Institucional | — | — | sintética | NV — mesmo template de `/sobre`, não inspecionada |
| `/servicos-clinica` | público | Institucional | — | — | sintética | NV — não capturada nesta rodada |
| `/planos` | público/profissional | Planos | — | — | sintética | V2 (só verificar: palavra ✓) |
| `/novidades-neuropediatria` (+ alias `/novidades`) | público | Lista editorial | carregando, vazio, erro de feed | coleta diária (servidor) | sintética | V2 (só verificar: "?" ✓ parcial) |
| `/qualidade` | público | Institucional/qualidade | — | — | sintética | V2 (captura) |
| `/acessibilidade` | público | Texto institucional | — | — | sintética | NV |
| `/glossario` | público | Lista/texto | busca vazia | — | sintética | NV |
| `/termos`, `/termos-de-uso`, `/privacidade`, `/exclusao-de-conta`, `/consentimento-lgpd` | público | Texto legal | confirmação (exclusão) | — | sintética | NV — template de texto único |
| `/agendar`, `/marcacao` | família (porta administrativa) | Marcação pública mediada | erro, confirmação | — | sintética | NV — fora do Layout; sem captura V2 |
| `/verificar` | público | Verificação de documento | vazio, erro | — | sintética | NV |

## Conta e acesso

| Rota | Público | Template | Estados | Flag | Fixture | Prova |
|---|---|---|---|---|---|---|
| `/login` | profissional | Formulário de acesso | erro de credencial, carregando | — | sintética | V2 (captura + sonda de foco/zoom) |
| `/esqueci-senha`, `/redefinir-senha`, `/verificar-email` | profissional | Formulário | erro, confirmação | — | sintética | NV — mesmo template de `/login` |
| `/cadastro`, `/invite`, `/onboarding` | profissional | Formulário/fluxo | erro, confirmação | SaaS signup (servidor) | sintética | NV |
| `/configuracoes` | profissional logado | Configurações | — | — | sessão sintética | VA |
| `/billing/retorno` | profissional | Estado de retorno | sucesso, erro | — | sintética | NV |
| `/sessao-expirada` | todos | Tela de estado | — (é o estado) | — | sintética | V2 (captura) |

## Família (Portal e Área da Família)

| Rota | Público | Template | Estados | Flag | Fixture | Prova |
|---|---|---|---|---|---|---|
| `/portal-familia` | família | Portal (PremiumVisualPanel + seções) | carregando, erro de documentos | — | sintética | **V2 — ÂNCORA 1** |
| `/area-familia` | família | Login da família → espaço da família | sem sessão, erro de código, sessão válida, expirada | migração 0053 aplicada | sintética | V2 (login capturado; espaço = E2E portal-familia) |
| `/portal-familia/alfabetizacao` | família | Atividade guiada família | progresso | — | sintética | E2E alfabetizacao-familia |
| `/portal-familia/brincamente` | família/criança | BrincaMente (sessão) | sem sessão, desligado, expirada, erro, pronto | `BRINCAMENTE_ENABLED` (servidor, já ativa em produção) | sintética | V2 (sem sessão) + fixture dedicada |
| `/portal-familia/novidades` | família | Novidades filtradas | vazio (fail-closed), lista | `FAMILY_NEWS_ENABLED` (servidor, ativa) | sintética | NV — exige sessão de família |
| `/portal-familia/acesso` | família | Orientação de acesso | — | — | sintética | NV |
| `/jogos-familia` | família/criança | Hub de jogos | — | — | sintética | NV |

## Criança (atividades e trilhas)

| Rota | Público | Template | Estados | Flag | Fixture | Prova |
|---|---|---|---|---|---|---|
| BrincaMente — atividade (fixture `tests/fixtures/brincamente`) | criança + adulto | Painel de atividade (`.bm-panel`) | abertura, guia, brincadeira, registro, confirmação, retomada | flag simulada na fixture | 100% sintética | **V2 — ÂNCORA 3** + E2E brincamente |
| `/brincando-e-aprendendo` | criança | Microsite próprio (fora do Layout) | missões | — | sintética | V2 (captura) |
| `/missao-saude` | criança/família | Microsite próprio (fora do Layout) | exploração | — | sintética | V2 (captura) |
| `/atividades-guiadas`, `/atividades-guiadas/:atividade` | criança | Atividade guiada (KidActivityFrame) | instrução, resposta, fim | Amanda/pragmática (existentes) | sintética | E2E amanda/sonda |
| `/super-neuropad-game`, `/super-neuropad-nao-verbal`, `/neuropad-arena` | criança | Jogo/atividade | jogo, pausa, fim | — | sintética | E2E super-neuropad |
| `/superpowers` + 10 rotas `superpowers-*` (trilhas, circuitos, oficinas) | criança | Ferramenta de observação lúdica | estações | — | sintética | E2E superpowers |
| `/alfabeto`, `/numeros` | criança | Atividade de letramento | instrução, resposta | — | sintética | NV |
| `/observa-tea-2a6`, `/tea-comportamentos` | família/criança | Trilha observacional | etapas | — | sintética | NV |

## Profissional — núcleo clínico e operação

| Rota | Público/papel | Template | Estados | Flag | Fixture | Prova |
|---|---|---|---|---|---|---|
| `/filtro` (+ `/filtro-escalas`) | profissional/assistente | Filtro + guia fixo (abas) | skeleton, resultados, vazio | — | sintética | **V2 — ÂNCORA 2** + VP |
| `/prontuario` | admin/professional | Prontuário | carregando, vazio | — | sintética | VP, V2 (captura) |
| `/pacientes`, `/paciente/:id` | profissional | Lista + detalhe | vazio, busca | — | sessão sintética | VA |
| `/agenda` | admin/professional/operator | Agenda | dia vazio, conflito | — | sessão sintética | E2E agenda |
| `/recepcao` | admin/professional/operator | Recepção (PremiumVisualPanel) | fila vazia | — | sessão sintética | NV — sem captura V2 |
| `/amanda` | assistente | Circuito Amanda 60 | estações, registro | flags Amanda existentes | sintética | E2E amanda |
| `/exame-via-assistente`, `/so-tablet`, `/observacao-motora`, `/guia-neurologico`, `/ferramenta-tablet` | assistente (tablet) | Ferramentas de tablet | estações | — | sintética | E2E amanda/tablet |
| `/pre-consulta`, `/pre-retorno`, `/efeitos-colaterais`, `/resumo-pre-consulta` | profissional | Pré-consulta/resumo | vazio, gerando | — | sintética | E2E resumo-pre-consulta |
| `/documentos`, `/assinatura-digital` | admin/professional | Documentos/assinatura | vazio, erro | — | sessão sintética | NV |
| `/escuta-clinica` | admin/professional | Escuta | — | — | sessão sintética | NV |
| `/laudo-neuroped`, `/laudo-um-clique`, `/laudo-super`, `/pant`, `/renderizador` | admin/professional | Editor de laudos/estúdio | rascunho, QA, confirmação de emissão | gate de aprovação+hash (existente) | sintética | E2E laudo-um-clique/renderizador |
| `/receita-a1`, `/receita-b1`, `/receita-c1`, `/receita-c1-express` | admin/professional | Receita | rascunho, confirmação | — | sintética | NV — mesmo template |
| `/plano-terapeutico`, `/plano-intervencao`, `/fichas-registro` | admin/professional | Formulário clínico | vazio, salvo | — | sintética | NV |
| `/checagem-dose`, `/calculadora-dose` | admin/professional | Calculadora | resultado, alerta | — | sintética | E2E calculadora/checagem |
| `/evolucao-escalas`, `/diario-escola`, `/inventarios-escola`, `/conecta` | admin/professional | Painéis | vazio, lista | — | sintética | E2E escalas-evolucao (parcial) |
| `/eye-lab` | profissional | Laboratório visual | câmera, calibração | — | sintética | NV — exige webcam real do titular para prova viva |

## Profissional — instrumentos, escalas e referência (template compartilhado)

| Grupo | Rotas | Template | Prova |
|---|---|---|---|
| Fichas de instrumento | `/generic-scale/:id`, `/classificacao/:id` + redirects legados de instrumentos/testes diretos (mapa em `data/legacyInstrumentRoutes.ts`) | Ficha de escala (audit:contrast cobre ficha-instrumento e ficha-livre) | VP (snap), audit:contrast |
| Escalas dedicadas | `/snap`, `/phqa`, `/cssrs`, `/psc17`, `/gad7`, `/aq10`, `/aq50`, `/ballard`, `/gmfcs`, `/ygtss`, `/pdae`, `/emdi`, `/eaf`, `/ecsm`, `/ips`, `/ecar-si`, `/edi`, `/eai`, `/easi`, `/ems`, `/etare`, `/eaah`, `/eusm10` | Ficha de escala | VP (snap como representante), demais NV individualmente |
| Diários | `/diario-sono`, `/diario-alimentar`, `/diario-aderencia`, `/diario-desregulacao`, `/diario-dieta-sensorial`, `/epilepsia`, `/cefaleia` | Diário (template único) | E2E live-diaries (unidade), visual NV |
| Consulta/referência | `/filtro` (acima), `/escalas-neuropsiquiatria`, `/biblioteca-instrumentos`, `/biblioteca-clinica`, `/farmacologia`, `/medicamentos`, `/fluxograma`, `/fluxogramas`, `/classificacoes`, `/espasticidade`, `/marcos-desenvolvimento`, `/valores-referencia`, `/curvas-crescimento`, `/avaliacao-multiprofissional`, `/exame-neurologico-mental`, `/exame-por-idade` (via `/avaliacao-pre-consulta-faixa-etaria`), `/avaliar-direto`, `/eon-digital` | Lista/ficha/referência | Parcial (E2E biblioteca-clinica, eon-digital); restante NV |
| Testes diretos/cognitivos | `/testes-diretos`, `/testes-reconhecimento`, `/testes-cognitivos`, `/direct5`, `/social-mind`, `/pragmatica`, `/habilidades-sociais`, `/expressoes-idiomaticas`, `/dyslexia-risk`, `/tea`, `/psiquiatria`, `/bateria-jadson`, `/neuroacompanhamento`, `/por-faixa-etaria`, `/memoria-clinica`, `/inventarios-auto`, `/orientacao-parental`, `/ajuda`, `/instrumentos-padronizados`, `/ahsd-tea`, `/tde2`, `/caa` | Atividade/ficha/guia | Parcial (E2E direct-track, dyslexia-risk, social-mind); restante NV |

## Estados globais e exceções

| Estado | Superfície | Prova |
|---|---|---|
| 404 | `NotFound` (rota coringa) | V2 (captura: "Página não encontrada") |
| Sessão expirada | `/sessao-expirada` | V2 (captura) |
| Acesso negado | `RouteGuard` (papel sem permissão) | NV — exige sessão sintética por papel; não exercido nesta rodada |
| Carregamento | Splash + `LoadingSpinner` + skeletons (Filtro) | VP (splash em todas as capturas) |
| Erro de runtime | ErrorBoundary global | NV — não provocado nesta rodada |
| Confirmação | Toasts de salvamento, confirmações de emissão (laudo/receita), dispensa do aviso de versão | E2E laudo/toast (Missão 9,0); visual V2 NV |

## Identificados à parte (fora do denominador de telas ativas)

- **Redirects legados** de instrumentos e testes diretos: não são telas; herdam
  a prova da superfície canônica de destino.
- **`/filtro-escalas`**: alias da mesma tela de `/filtro` (mesmo componente).
- **`/novidades`**: redirect para `/novidades-neuropediatria`.
- **Protótipos/rotas condicionadas ao app Android**: módulos infantis ocultos
  no app Android 18+ (`isHiddenRouteInAndroid`) seguem ativos no site; a
  variante Android não foi capturada nesta rodada (motivo declarado).
- **`/eye-lab` com webcam real**: prova viva depende do titular (já registrado
  na Missão 9,0); a tela permanece no denominador como NV.
