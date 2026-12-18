# Circuito Amanda 60 — rota por faixa etária (atrás de flag)

Roteiro observacional autoral **não validado**: sem diagnóstico, escore, norma,
percentil, corte, classificação ou idade equivalente. Gamificação só da jornada
(mapa/personagem/celebração de participação), nunca ponto por acerto, pista de
correção ou som de erro. A criança nunca vê domínio, registro ou resultado.
Notas da sessão são temporárias, sem identificador, sem API, sem
localStorage/sessionStorage e sem mídia, até o Dr. Jadson decidir o destino.

- **Flag:** `VITE_CIRCUITO_AMANDA_60=1` liga (desligada por padrão). Com a flag
  desligada, `/amanda` renderiza a Amanda atual sem mudança. Rollback = desligar
  a flag (ou reverter o PR); nenhuma rota, API, schema ou ID persistido muda.
- **Motor puro:** `client/src/features/amanda/circuito60.ts` sobre o plano
  Amanda existente (`plan.ts`: EON, DIRECT-5, Reconhecimento Visual, Só tablet,
  observação motora/mediada). Domínio deriva da atividade de origem.
- **UI:** `client/src/features/amanda/Circuito60.tsx` (entrada <1 min com
  contexto/recursos/foco, mapa da jornada, painel da assistente com cartão
  executável, registro em 1 toque com 8 desfechos distinguindo apoio, pausa que
  congela o relógio, saída/descarte com confirmação, revisão reversível e mapa
  descritivo por domínio, caixa de material imprimível e modo sem material).
- **Testes:** `tests/unit/circuito-amanda-60.test.ts`
  (`node --import tsx --test tests/unit/circuito-amanda-60.test.ts`) e
  `tests/e2e/circuito-amanda-60.mjs` (isolamento do mapa infantil, foco,
  Escape, recarga e 320 px; somente dados sintéticos).
- **Versão do percurso:** antes de iniciar, um SHA-256 identifica o conteúdo
  integral das estações escolhidas e das substituições. A revisão da assistente
  mostra a versão e a lista de cartões; a tela infantil não mostra esses dados.
  O identificador é temporário e não é salvo até decisão sobre o destino do registro.
- **Teto ativo:** ao chegar a 60 minutos, a aplicação pausa e abre revisão;
  estações restantes ficam não alcançadas. A revisão preserva toques e pode
  corrigir registros, mas não retoma o relógio. Se o mapa infantil estiver
  aberto, ele permanece isolado até a assistente confirmar o retorno.

## Inventário do que já existia (base 81e0ebdc)

Amanda v1.8 com 17 bandas (0–239 meses completos; neonatal com escolha
explícita), plano de 14 min (<12m), 22 min (12–23m) ou 45 min (≥24m), pausas,
substituições de uma etapa (24–71m, prancha até `AMANDA_PICTURE_SWAP_MAX_MONTHS
= 71`), registro temporário com revisão e prévia de achados. Domínios internos
da Amanda (interação, visual, linguagem, aprendizagem, raciocínio, motor) são
mapeados aos 5 domínios do circuito pela origem: interação→social;
linguagem→linguagem; aprendizagem/raciocínio→cognição; cartões de marca ou traço explicitamente observáveis→motor fino; movimento no apoio habitual→motor grosso. Reconhecimento visual e outras atividades com resposta por desenho não recebem um desses domínios automaticamente.

Ao trocar uma etapa já existente, a rota recalcula as âncoras pelo domínio da
atividade que entrou. A lacuna anterior desaparece se o domínio ganhou uma
estação; se a troca tirou a única oportunidade de outro domínio, o mapa declara
“sem oportunidade por substituição”, sem chamá-la de pendência clínica.

## Mapa honesto (cobertura declarada)

`routeCoverage(route)` particiona os 5 domínios em exatamente uma categoria:
com estação ativa, sem oportunidade (recurso/contexto) ou aguardando decisão
clínica. O mapa de texto abre com a linha "Cobertura honesta desta rota",
declarando quantos domínios têm estação ativa e quais não foram avaliados
nesta sessão. Domínio sem estação ativa nunca aparece como avaliado.

## Matriz faixa × domínio

A matriz canônica está em [`docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md`](clinical/CIRCUITO_AMANDA_60_MATRIZ.md), gerada de `prepareAmandaPlan` e `circuitMatrix` (`circuito60.ts`, com `renderMatrixText()`; a tabela regenerada confere com o documento, divergindo só o cabeçalho "Minutos ativos"). A revisão da sessão abre com o **resumo legível** (`renderSessionSummaryText`): uma linha por domínio, com o apoio usado e a lacuna declarada, antes do mapa completo. Ela lista as 17 faixas, os cartões de origem e as lacunas. A atribuição de motricidade fina só cobre cartões cujo texto de origem descreve marca ou traço; a opção de desenhar uma resposta não equivale a uma estação motora fina. Uma lacuna clínica é pulável e nunca oferece roteiro inventado à criança.

## Atividade aprovada em destaque — História em três cenas (48–59 meses)

A missão EON `eon-4-language` ("História em três cenas", sequência de 3 cenas,
domínio de origem linguagem) é a estação EON da rota de 4 anos: ativa,
essencial de Linguagem, com o cartão da assistente derivado do convite e do
guia da própria missão. O mapeamento estação → domínio → mapa está travado
por `tests/unit/circuito-amanda-60-historia-3-cenas.test.ts`. Fora de
48–59 meses a estação EON é outra missão; nenhum conteúdo novo foi criado.

## Lacunas clínicas — propostas descritivas separadas (NÃO estão na rota ativa)

Cada proposta abaixo aguarda o Dr. Jadson aprovar, corrigir ou rejeitar. Nada
disso aparece para a criança nem entra na rota antes da aprovação.

1. **Motor fino <24m e ≥60m** (maior lacuna: só há cartão de desenho 24–59m).
   Proposta: estação mediada com material da caixa (encaixe, preensão, desenho
   em papel, recorte/escrita conforme a faixa), roteiro e desfechos a aprovar.
2. **Linguagem 0–11m, 15–17m, 24–47m, 60–107m, 144–179m e 216–239m** na rota
   padrão (24–71m é cobrível por substituição DIRECT-5). Proposta: narrativa/
   pragmática mediada por faixa, ou promover a substituição a etapa padrão.
3. **Social 48–59m (estação não verbal/social de 4 anos)** — estrutura vazia
   mantida, como decidido; cobrível hoje só por substituição EON. Proposta:
   atividade não verbal de atenção compartilhada/turnos a desenhar com o médico.
4. **Cognição 0–17m**. Proposta: observação mediada de permanência/causa-efeito
   com o cuidador, sem estímulo digital ao bebê.
5. **Motor grosso ≥72m** existe só como observação espontânea de 4 min.
   Proposta: estação ativa (equilíbrio, lançar/receber, ritmo) com espaço e
   material simples, respeitando segurança e apoio habitual.
6. **Prancha visual ≥72m**: `AMANDA_PICTURE_SWAP_MAX_MONTHS = 71` impede a
   oferta acima de 71m; elevar o limite é decisão clínica (conteúdo infantil
   da prancha atual foi o motivo do teto).

## Decisões pendentes do Dr. Jadson (isoladas, sem bloquear o resto)

- Aprovar/corrigir/rejeitar as propostas 1–6 acima.
- Destino definitivo do registro (hoje temporário, sem persistência).
- Idade corrigida, `seededOrder`, TabletExamCard no registro central e EON
  trace/assembled seguem as decisões já registradas; nada foi alterado aqui.
- Ligar a flag em produção após revisão da matriz.

## Camada de rigor observacional (protocolo v1.1, aditiva)

`client/src/features/amanda/circuito60Rigor.ts`, atrás da mesma flag desligada:
protocolo versionado com status de não validação explícito; calibração
descritiva por faixa (essenciais = cobertura mínima dos cinco domínios antes
de aprofundar, lacuna declarada); critérios observáveis de demonstração
parcial no cartão da assistente; treinamento embutido de 2 minutos para
assistente leiga (dizer/mostrar/observar/registrar em até 3 toques); sequência
temporária de eventos, ainda sem ator e horário por toque; controle de qualidade da aplicação (cobertura,
registros, contexto, adaptações com motivo, teto de tempo, mediação <24m);
reprodutibilidade entre aplicadores como contagem de concordância para treino
da equipe. Exportação de pesquisa bloqueada: não há saída de linhas até
definir base legal, finalidade e revisar a anonimização. O registro clínico
definitivo e sua trilha de auditoria seguem pendentes de decisão.

Limites: nenhum algoritmo classifica, estima idade de desenvolvimento ou
diagnostica; sem escore, norma, percentil ou corte. O resultado é observação
estruturada assertiva para a decisão do Dr. Jadson. Normatização/validação é
etapa futura de estudo próprio (amostra, ética e análise próprias), registrada
como futura, nunca como fato. Testes:
`tests/unit/circuito-amanda-60-rigor.test.ts`.

## Curadoria nas 9 áreas do Dr. Jadson (2026-12-14)

Camada aditiva de leitura sobre esta mesma rota: `client/src/features/amanda/curadoria60.ts`
reorganiza o conteúdo existente nas **19 faixas anuais (2–20 anos) × 9 áreas**
(habilidades gerais, motora, linguagem, reconhecimento visual, conhecimentos
gerais, leitura, escrita, aritmética, comportamento), classificando cada item
pela atividade de origem e pela demanda real (o banco de Testes Cognitivos é
condensado como referência; nada foi promovido à rota nem criado). A revisão
da sessão mostra o bloco "Curadoria por áreas" para a faixa da criança.
Matriz completa: [`docs/clinical/CURADORIA_AMANDA60_MATRIZ_2026-12-14.md`](clinical/CURADORIA_AMANDA60_MATRIZ_2026-12-14.md).
Testes: `tests/unit/curadoria-amanda-60.test.ts` (em `npm run test:amanda`).
A faixa de 20 anos é lacuna estrutural (teto atual do app: 239 meses).

## Camada lúdica e de aplicação fácil (2026-12-17, aditiva)

`client/src/features/amanda/circuito60Ludico.ts`, só apresentação e navegação
(nenhum item, critério, escore ou interpretação novos):

- **Trilha da criança por idade:** <72m "Trilha das descobertas" (animais),
  72–143m "Mapa do explorador", ≥144m percurso sóbrio numerado. Toda parada
  visitada ganha o mesmo adesivo de participação, qualquer que seja o desfecho;
  sem domínio, título técnico ou desempenho na tela infantil.
- **Idade pela data de nascimento:** calcula meses completos no aparelho e
  preenche o campo; a data não é guardada nem entra no registro.
- **Mapa rápido da rota para a assistente:** barra de progresso e uma bolinha
  por estação (ícone do domínio, ✓ com registro, tracejado visitada sem
  registro); um toque leva direto à estação.
- **Registro agrupado:** os mesmos 8 desfechos em três grupos (Demonstrou —
  com que apoio; Não demonstrou; Não se aplica hoje). Cartão da estação em
  4 passos numerados (Prepare, Diga, Observe, Registre), com os critérios de
  demonstração parcial recolhidos.

Testes: `tests/unit/circuito-amanda-60-ludico.test.ts` (em `npm run test:amanda`).
