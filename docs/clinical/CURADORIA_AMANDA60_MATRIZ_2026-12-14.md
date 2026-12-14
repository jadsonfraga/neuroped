# Curadoria Amanda 60 — matriz 19 faixas anuais × 9 áreas (2026-12-14)

Gerada de `client/src/features/amanda/curadoria60.ts` (`buildCuradoria` /
`curadoriaMatrix`), que lê somente conteúdo que já existe no app: a rota do
Circuito Amanda 60 (`plan.ts` + `circuito60.ts`), as substituições existentes
(`amandaSwaps`) e os bancos publicados (Testes Cognitivos por Faixa Etária —
`features/cognitive-age/bank.ts`; DIRECT-5 — `features/direct5/bank.ts`; EON
Digital — `features/eon-digital/protocol.ts`; cenas pragmáticas —
`features/social-mind/pragmaticScenes.ts`). Nenhuma atividade clínica nova foi
criada. Sem escore, norma, percentil, corte, classificação ou idade
equivalente: isto é leitura de cobertura, não validação de conteúdo.

## Como ler

- **✔ rota** — estação ativa na rota padrão da Amanda 60 naquela faixa.
- **◐ substituição** — a rota padrão não traz a área; a cobertura vem da
  substituição de etapa que já existe (`amandaSwaps`: DIRECT-5 linguagem,
  EON social, prancha ilustrada).
- **◐ condensado** — sem estação na rota padrão; o conteúdo existe em outro
  módulo do app e foi condensado nesta curadoria como referência de cobertura.
  Promover um condensado à rota é decisão clínica do Dr. Jadson.
- **✔ transversal** — comportamento: contexto da sessão + botão de episódio,
  observados durante toda a sessão, em qualquer faixa com rota.
- **✘ LACUNA** — nada no app cobre a área nesta faixa: lacuna declarada,
  aguardando decisão clínica. Nunca preenchida com roteiro inventado.
- **— n/a** — a demanda não pertence à faixa (leitura/escrita formais antes
  dos 5 anos; a demanda real desses itens é nomeação/letras e está contada
  em Linguagem/Reconhecimento visual, pela demanda do item, não pelo rótulo
  do banco — o próprio banco cognitivo rotula leitura <6 como "Fala e
  linguagem" e escrita <6 como "Letras e formas").

## Juízos de curadoria aplicados (reorganização, sem conteúdo novo)

1. **Reconhecimento visual restaurado como área própria.** No Circuito, a
   estação de Reconhecimento Visual (2–5 anos) e cartões como "Uma mão perto
   do rosto" ficavam sem domínio (o domínio `visual` da Amanda era agregado
   como nulo). Na curadoria, a área segue a origem registrada no plano.
2. **Linguagem 2, 3 e 5 anos e habilidades gerais (social) aos 4 anos** não
   são lacunas absolutas: o conteúdo existe no banco (DIRECT-5 linguagem;
   EON social) e entra hoje só por substituição de etapa. A curadoria expõe
   isso em vez de declarar lacuna ou inventar estação.
3. **DIRECT-5 e EON são bancos, não estações únicas.** O banco DIRECT-5 tem
   10 tarefas por idade (2–5 anos) e o EON, 8 missões por idade; a rota usa
   1 de cada (+1 por substituição). As demais tarefas/missões estão
   inventariadas como condensadas, por área de origem (DIRECT-5 Motricidade
   → Motora; EON coordenação visuomotora → Motora etc.).
4. **Testes Cognitivos por Faixa Etária** têm banco anual completo (1–19
   anos, 4 itens × visual/leitura/escrita/aritmética por idade), mas a rota
   da Amanda só amostra 1 etapa escolar genérica. A curadoria classifica os
   itens pela demanda real: escrita de verdade (montar palavra — cópia e
   ditado) só existe a partir dos 5 anos; antes disso os itens de "escrita"
   são toque em letra/forma (reconhecimento) ou nomeação de letra (leitura).
5. **Conhecimentos gerais aos 15–17 anos e Linguagem aos 18–19 anos são
   lacunas reais da rota**: os cartões "Só tablet" dessas faixas são de
   origem linguagem/comunicação e nenhum item existente cobre a célula sem
   trocar o domínio de origem — o que a curadoria não faz.
6. **Motricidade fina ≥6 anos segue lacuna** (só há cartão de traço/marca
   aos 2–4 anos), como já declarado no Circuito. Motora em todas as faixas
   é grossa por observação no apoio habitual + itens motores condensados
   (DIRECT-5 Motricidade aos 2–5).
7. **20 anos não existe no app**: teto atual de 239 meses (19 anos e 11
   meses) no plano Amanda e de 19 anos no banco cognitivo. A faixa é lacuna
   estrutural integral — decisão clínica e de engenharia do Dr. Jadson.
8. **<2 anos não foi tocado**: segue nas 6 bandas existentes, mediado pelo
   cuidador, como na matriz do Circuito (`docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md`).

## Matriz resumida

| Faixa | Habilidades gerais | Motora | Linguagem | Reconhecimento visual | Conhecimentos gerais | Leitura | Escrita | Aritmética | Comportamento |
|---|---|---|---|---|---|---|---|---|---|
| 2 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 3 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 4 anos | ✔ rota | ✔ rota | ✔ rota | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 5 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ◐ condensado | ✔ transversal |
| 6 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 7 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 8 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 9 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 10 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 11 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 12 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 13 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 14 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 15 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 16 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 17 anos | ✔ rota | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 18 anos | ✔ rota | ✔ rota | ✘ LACUNA | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 19 anos | ✔ rota | ✔ rota | ✘ LACUNA | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 20 anos | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA |

## Detalhe por faixa
## 2 anos (banda do app: 2 anos)
- **Habilidades gerais:** coberta — Combinar como responder (Roteiro Amanda) · Torre dos amigos (EON Digital) · Animal escondido (EON Digital; substituição) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Interesse compartilhado) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: O lanche do coelho) (EON Digital; condensado)
- **Motora:** coberta — Minha marca no tablet (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Toque dirigido) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Pegadas coloridas) (EON Digital; condensado)
- **Linguagem:** via-substituicao — Comando simples (DIRECT-5 · linguagem; substituição) · Fala e linguagem — 4 itens do banco (ex.: O que é isto?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Nomeie) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Baú misterioso) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: A caixa que não abre) (Pragmática / Social Mind; condensado)
  - A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- **Reconhecimento visual:** coberta — Ache a figura igual (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; substituição) · Reconhecimento visual — 4 itens do banco (ex.: Toque no cachorro.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 4 itens do banco (ex.: Toque no círculo.) (Testes Cognitivos por Faixa Etária; condensado)
- **Conhecimentos gerais:** coberta — Onde estava? (DIRECT-5) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Encontre o igual) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Outro jardim) (EON Digital; condensado)
- **Leitura:** nao-se-aplica
  - Leitura formal não pertence a esta faixa: os itens de 'leitura' do banco nesta idade são nomeação e contam em Linguagem.
- **Escrita:** nao-se-aplica
  - Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- **Aritmética:** coberta-condensada — Números e quantidades — 4 itens do banco (ex.: Onde tem MAIS maçãs?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 3 anos (banda do app: 3 anos)
- **Habilidades gerais:** coberta — Combinar como responder (Roteiro Amanda) · Detetive da floresta (EON Digital) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Imitação social) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Pintura em dupla) (EON Digital; condensado)
- **Motora:** coberta — Um risco de referência (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Dois alvos) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Estrada dos animais) (EON Digital; condensado)
- **Linguagem:** via-substituicao — Pedido trocado (EON Digital; substituição) · Comando de duas etapas (DIRECT-5 · linguagem; substituição) · Fala e linguagem — 4 itens do banco (ex.: Que cor é esta?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Descreva a ação) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Duas entregas) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: Minha vez, sua vez) (Pragmática / Social Mind; condensado)
  - A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- **Reconhecimento visual:** coberta — Mostre o sapato (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; substituição) · Reconhecimento visual — 4 itens do banco (ex.: Toque na cor VERMELHA.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 4 itens do banco (ex.: Toque na letra A.) (Testes Cognitivos por Faixa Etária; condensado)
- **Conhecimentos gerais:** coberta — Para que serve? (DIRECT-5) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Agrupar por forma) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Pista alternativa) (EON Digital; condensado)
- **Leitura:** nao-se-aplica
  - Leitura formal não pertence a esta faixa: os itens de 'leitura' do banco nesta idade são nomeação e contam em Linguagem.
- **Escrita:** nao-se-aplica
  - Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- **Aritmética:** coberta-condensada — Números e quantidades — 4 itens do banco (ex.: Quantas maçãs? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 4 anos (banda do app: 4 anos)
- **Habilidades gerais:** coberta — Combinar como responder (Roteiro Amanda) · Arquiteto em dupla (EON Digital; substituição) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Construção compartilhada) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: O detalhe curioso) (EON Digital; condensado)
- **Motora:** coberta — Reto ou ondulado (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Caminho de três alvos) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Desenho das estrelas) (EON Digital; condensado)
- **Linguagem:** coberta — História em três cenas (EON Digital) · O que está acontecendo nesta figura? (Reconhecimento Visual) · Conte o que vê (DIRECT-5 · linguagem; substituição) · Fala e linguagem — 4 itens do banco (ex.: O que é isto?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Explique a função) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Objeto secreto) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: O presente escondido) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta — O que está acontecendo nesta figura? (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; substituição) · Reconhecimento visual — 4 itens do banco (ex.: Qual é a forma igual a esta?) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 2 itens do banco (ex.: Toque na letra B.) (Testes Cognitivos por Faixa Etária; condensado)
- **Conhecimentos gerais:** coberta — Mude a regra (DIRECT-5) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Complete o padrão) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Camaleão das regras) (EON Digital; condensado)
- **Leitura:** nao-se-aplica — Letras e formas — 2 itens do banco (ex.: Que letra é esta?) (Testes Cognitivos por Faixa Etária; condensado)
  - Leitura formal não pertence a esta faixa: os itens de 'leitura' do banco nesta idade são nomeação e contam em Linguagem.
- **Escrita:** nao-se-aplica
  - Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- **Aritmética:** coberta-condensada — Números e quantidades — 4 itens do banco (ex.: Quantas maçãs? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 5 anos (banda do app: 5 anos)
- **Habilidades gerais:** coberta — Combinar como responder (Roteiro Amanda) · Equipe do mapa (EON Digital) · Desenho em turnos (Só tablet) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Perspectivas diferentes) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Repórter das pistas) (EON Digital; condensado)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Sequência visuomotora) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Labirinto dos exploradores) (EON Digital; condensado)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** via-substituicao — História curta (DIRECT-5 · linguagem; substituição) · Fala e linguagem — 1 item do banco (ex.: Com que som começa FACA?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Pergunta causal) (DIRECT-5; condensado) · 2 missões do banco EON fora da rota (ex.: Comandante da missão) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: Cabeça nas nuvens) (Pragmática / Social Mind; condensado)
  - A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- **Reconhecimento visual:** coberta — Quais duas coisas você usaria para pentear e olhar o cabelo? (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; substituição) · Reconhecimento visual — 4 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 2 itens do banco (ex.: Toque na letra minúscula a.) (Testes Cognitivos por Faixa Etária; condensado)
- **Conhecimentos gerais:** coberta — Causa e consequência (DIRECT-5) · Mestre das mudanças (EON Digital; substituição) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Organize a sequência) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Construtor de pontes) (EON Digital; condensado)
- **Leitura:** coberta-condensada — Fala e linguagem — 3 itens do banco (ex.: Qual palavra rima com PÃO? Leia as opções em voz alta para a criança.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 1 item do banco (ex.: Que letra é esta?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Escrita:** coberta-condensada — Letras e formas — 1 item do banco (ex.: Copie a palavra SOL) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta-condensada — Números e quantidades — 4 itens do banco (ex.: Quantas bolas? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 6 anos (banda do app: 6 a 8 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Que legal, chuva!) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Mapa com dois caminhos (Só tablet)
- **Leitura:** coberta — Letras fora de ordem (Alfabeto) · Leitura — 4 itens do banco (ex.: Leia em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Copie a palavra CASA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 3 + 2 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 7 anos (banda do app: 6 a 8 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Que desenho… diferente) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Mapa com dois caminhos (Só tablet)
- **Leitura:** coberta — Letras fora de ordem (Alfabeto) · Leitura — 4 itens do banco (ex.: Leia em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: GATO) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 10 + 5 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 8 anos (banda do app: 6 a 8 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Dois jeitos de pedir) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Mapa com dois caminhos (Só tablet)
- **Leitura:** coberta — Letras fora de ordem (Alfabeto) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: ESCOLA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 6 + 7 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 9 anos (banda do app: 9 a 11 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Dois jeitos de pedir) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Organizar uma tarefa fictícia (Só tablet)
- **Leitura:** coberta — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: BICICLETA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 25 + 17 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 10 anos (banda do app: 9 a 11 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Só que não, né) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Organizar uma tarefa fictícia (Só tablet)
- **Leitura:** coberta — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: PRINCESA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 25 + 48 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 11 anos (banda do app: 9 a 11 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Só que não, né) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Organizar uma tarefa fictícia (Só tablet)
- **Leitura:** coberta — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: EXERCÍCIO) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 100 − 37 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 12 anos (banda do app: 12 a 14 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Na entrevista e no grupo) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Dois passos no intervalo (Só tablet)
- **Leitura:** coberta — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: ATRAVÉS) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 2x = 14) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 13 anos (banda do app: 12 a 14 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Na entrevista e no grupo) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Dois passos no intervalo (Só tablet)
- **Leitura:** coberta — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: PRIVILÉGIO) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Uma receita usa 2 ovos para cada 3 pessoas. Para 9 pessoas, usa:) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 14 anos (banda do app: 12 a 14 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta-condensada — 4 cenas pragmáticas do banco (ex.: Humor com plateia) (Pragmática / Social Mind; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Dois passos no intervalo (Só tablet)
- **Leitura:** coberta — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: CONSCIÊNCIA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Um produto custa R$ 80 e tem 25% de desconto. Preço final:) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 15 anos (banda do app: 15 a 17 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: Humor com plateia) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** lacuna
- **Leitura:** coberta — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: ANSIEDADE) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 30% de 150 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 16 anos (banda do app: 15 a 17 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: O que não foi dito) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** lacuna
- **Leitura:** coberta — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: ASCENSÃO) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 2(x + 3) = 14) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 17 anos (banda do app: 15 a 17 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** coberta — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: O que não foi dito) (Pragmática / Social Mind; condensado)
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** lacuna
- **Leitura:** coberta — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: SUSCETÍVEL) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: x² = 49, com x positivo) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 18 anos (banda do app: 18 a 19 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Pedir ajuste em uma situação nova (Roteiro Amanda · comunicação funcional) · Pedir que expliquem de outro jeito (Só tablet)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** lacuna
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Compromisso fictício em duas etapas (Só tablet)
- **Leitura:** coberta — Leitura de uma orientação prática (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: REIVINDICAR) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Conferir distribuição (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: x + y = 10 e x − y = 2. Quanto vale x?) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 19 anos (banda do app: 18 a 19 anos)
- **Habilidades gerais:** coberta — Combinar o formato (Roteiro Amanda) · Pedir ajuste em uma situação nova (Roteiro Amanda · comunicação funcional) · Pedir que expliquem de outro jeito (Só tablet)
- **Motora:** coberta — Movimento no apoio habitual (Observação Motora)
  - Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual.
- **Linguagem:** lacuna
- **Reconhecimento visual:** coberta-condensada — Reconhecimento visual — 4 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Conhecimentos gerais:** coberta — Compromisso fictício em duas etapas (Só tablet)
- **Leitura:** coberta — Leitura de uma orientação prática (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado)
- **Escrita:** coberta-condensada — Escrita / Ortografia — 4 itens do banco (ex.: Escreva a palavra ditada: CONSEQUÊNCIA) (Testes Cognitivos por Faixa Etária; condensado)
  - Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- **Aritmética:** coberta — Conferir distribuição (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 3x − 7 = 2x + 5) (Testes Cognitivos por Faixa Etária; condensado)
- **Comportamento:** transversal — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

## 20 anos (banda do app: —)
- **Habilidades gerais:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Motora:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Linguagem:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Reconhecimento visual:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Conhecimentos gerais:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Leitura:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Escrita:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Aritmética:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.
- **Comportamento:** lacuna
  - O app cobre até 239 meses (19 anos e 11 meses): a faixa de 20 anos não tem rota nem banco — decisão clínica e estrutural do Dr. Jadson.

## Fora da rota condensada (inventário, sem condensação nesta rodada)

Módulos do app que contêm avaliação, mas têm fluxo próprio e não foram
condensados na Amanda 60 nesta rodada (condensar = decisão do Dr. Jadson):
Cognitive Lab (`features/cognitive-lab`: span, torre, trilhas, busca visual —
laboratório funcional), Super NeuroPad (`features/super-neuropad`, que já
consome o banco cognitive-age), Super NeuroPad Não Verbal, Obs10/Sonda 10
(`features/obs10`), Obs60 (`features/obs60`), Arena, Atividades Guiadas,
rastreio de dislexia (`features/dyslexia-risk`), leitura e ditado por faixa
(`features/reading-dictation-age`, visão restrita do mesmo banco
cognitive-age, 5–19 anos), guias motores do tablet
(`data/assistantTabletMotor.ts`/`assistantTabletNeuro.ts`, apoio à
observação motora) e as escalas/questionários (relato de pais/responsáveis —
não são avaliação direta da criança pela assistente e não entram na rota).

## Testes

`tests/unit/curadoria-amanda-60.test.ts` (em `npm run test:amanda`): 19
faixas, classificação pela demanda do item, cobertura por área, deduplicação,
domínio pela origem e lacunas declaradas. A camada é leitura pura: rollback =
remover o bloco "Curadoria por áreas" da revisão do Circuito e o módulo
`curadoria60.ts`; nenhuma rota, schema ou flag muda (o piloto do Circuito
segue suspenso por código, como estava).
