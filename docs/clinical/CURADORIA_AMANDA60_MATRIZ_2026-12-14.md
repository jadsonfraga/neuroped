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
- **— n/a** — a demanda não pertence à faixa (escrita formal antes dos 5
  anos; leitura como decodificação antes dos 6 — o que existe nessas idades
  é precursor fonológico e nomeação de letras, contados em
  Linguagem/Reconhecimento visual, pela demanda do item, não pelo rótulo do
  banco — o próprio banco cognitivo rotula leitura <6 como "Fala e
  linguagem" e escrita <6 como "Letras e formas").

## Juízos de curadoria aplicados (reorganização, sem conteúdo novo)

1. **Reconhecimento visual restaurado como área própria.** No Circuito, a
   estação de Reconhecimento Visual (2–5 anos) e cartões como "Uma mão perto
   do rosto" ficavam sem domínio (o domínio `visual` da Amanda era agregado
   como nulo). Na curadoria, a área segue a origem registrada no plano.
2. **Linguagem 2, 3 e 5 anos e habilidades gerais (social) aos 4 anos** não
   são lacunas absolutas: o conteúdo existe no banco (DIRECT-5 linguagem;
   EON social) e entra hoje só por substituição de etapa. A curadoria expõe
   isso em vez de declarar lacuna ou inventar estação. Aos 4 anos, a estação
   social da rota segue lacuna declarada: a abertura da sessão ("Combinar
   como responder") é acolhimento, não oportunidade de interação social, e
   não entra na cobertura da área (correção da auditoria de 14/12).
3. **DIRECT-5 e EON são bancos, não estações únicas.** O banco DIRECT-5 tem
   10 tarefas por idade (2–5 anos) e o EON, 8 missões por idade; a rota usa
   1 de cada (+1 por substituição). As demais tarefas/missões estão
   inventariadas como condensadas, por área de origem (DIRECT-5 Motricidade
   → Motora; EON coordenação visuomotora → Motora etc.).
4. **Testes Cognitivos por Faixa Etária** têm banco anual completo (1–19
   anos, 4 itens × visual/leitura/escrita/aritmética por idade), mas a rota
   da Amanda só amostra 1 etapa escolar genérica. A curadoria classifica os
   itens pela demanda real, em três níveis que não se misturam: precursor
   fonológico (rima, som inicial, sílabas) conta em Linguagem; nomeação de
   letra conta em Reconhecimento visual; leitura só entra com decodificação
   (ler palavra/frase/texto, a partir dos 6 anos no banco). Na escrita,
   cópia de palavra (5–6 anos) é transcrição do modelo — registrada com a
   demanda "cópia", não é escrita autônoma; escrita por palavra ditada
   existe a partir dos 7 anos. Antes dos 5, os itens de "escrita" são toque
   em letra/forma ou nomeação de letra (reconhecimento).
5. **Conhecimentos gerais aos 15–17 anos e Linguagem aos 18–19 anos são
   lacunas reais da rota**: os cartões "Só tablet" dessas faixas são de
   origem linguagem/comunicação e nenhum item existente cobre a célula sem
   trocar o domínio de origem — o que a curadoria não faz.
6. **Motora sai em subcampos grossa/fina separados** (correção da auditoria
   de 14/12): grossa é coberta em todas as faixas por observação no apoio
   habitual + itens motores condensados (DIRECT-5 Motricidade aos 2–5);
   fina tem estação de traço/desenho aos 2–4 anos, só referência condensada
   visuomotora aos 5 e segue lacuna de rota daí em diante (lacuna total ≥6
   anos), como já declarado no Circuito. Motora é observação funcional durante a
   sessão — não é exame médico (tônus, força e reflexos são do exame do
   Dr. Jadson).
7. **20 anos é "sem rota", não "inexistente no app"** (correção da
   auditoria de 14/12): o teto da Amanda é 239 meses (19 anos e 11 meses) e
   o do banco cognitivo é 19 anos, mas o app tem atividades guiadas 20+ —
   Entre Contextos 20+ e Foco em Ação 20+ (hoje marcadas como público
   adulto). Elas ficam registradas na faixa de 20 anos como **candidatas a
   reaproveitamento, nunca como cobertura**: a faixa segue lacuna nas 9
   áreas até decisão clínica e estrutural do Dr. Jadson.
8. **<2 anos não foi tocado**: segue nas 6 bandas existentes, mediado pelo
   cuidador, como na matriz do Circuito (`docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md`).
9. **Correções de rótulo da auditoria ponta a ponta de 14/12/2026** (passo
   1 da ordem da auditoria; passos 2–4 aguardam decisão clínica do lote de
   20 anos): abertura/acolhimento não é cobertura social (item 2); 20 anos
   como "sem rota" com candidatas registradas (item 7); precursor
   fonológico, nomeação de letra e decodificação separados (item 4); Motora
   em subcampos grossa/fina e observação funcional ≠ exame médico (item 6);
   e **"Mude a regra" (DIRECT-5) registra demanda de flexibilidade
   cognitiva** — sustenta a estação da rota aos 4 anos, mas não é prova de
   conhecimentos gerais; o agrupamento dessa demanda em Conhecimentos
   gerais aguarda decisão clínica. "História em três cenas" (EON) permanece
   Linguagem e não cobre a área social. Nenhuma correção ativa conteúdo,
   monta rota ou promove condensado.

## Matriz resumida

| Faixa | Habilidades gerais | Motora | Linguagem | Reconhecimento visual | Conhecimentos gerais | Leitura | Escrita | Aritmética | Comportamento |
|---|---|---|---|---|---|---|---|---|---|
| 2 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 3 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 4 anos | ◐ substituição | ✔ rota | ✔ rota | ✔ rota | ✔ rota | — n/a | — n/a | ◐ condensado | ✔ transversal |
| 5 anos | ✔ rota | ✔ rota | ◐ substituição | ✔ rota | ✔ rota | — n/a | ◐ condensado | ◐ condensado | ✔ transversal |
| 6 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 7 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 8 anos | ✔ rota | ✔ rota | ◐ condensado | ◐ condensado | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 9 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 10 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 11 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 12 anos | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 13 anos | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 14 anos | ✔ rota | ✔ rota | ◐ condensado | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 15 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ◐ condensado | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 16 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ◐ condensado | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 17 anos | ✔ rota | ✔ rota | ✔ rota | ✘ LACUNA | ◐ condensado | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 18 anos | ✔ rota | ✔ rota | ✘ LACUNA | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 19 anos | ✔ rota | ✔ rota | ✘ LACUNA | ✘ LACUNA | ✔ rota | ✔ rota | ◐ condensado | ✔ rota | ✔ transversal |
| 20 anos | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA | ✘ LACUNA |

## Detalhe por faixa

Correção de demanda (especificação "Reaproveitar, Completar e Provar", §2, 2026-12-14): os itens do banco cognitivo são classificados pela demanda real — sequência é descobrir-regra, exclusão semântica é categorização e analogia/lógica é raciocínio verbal (conhecimentos gerais), não reconhecimento visual; regra da maiúscula é escrita, não nomeação de letra; Foco em Ação 20+ é candidata de Comportamento, não de Conhecimentos gerais. Consequência: reconhecimento visual é LACUNA dos 9 aos 19 anos e conhecimentos gerais 15–17 sai de lacuna com os itens de raciocínio condensados. Detalhe gerado de `renderCuradoriaMatrixText` (curadoria60.ts), mesma fonte do código.

Curadoria Amanda 60 — faixa 2 anos (banda atual do app: 2 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar como responder (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Torre dos amigos (EON Digital) · Animal escondido (EON Digital; por substituição) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Interesse compartilhado) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: O lanche do coelho) (EON Digital; condensado)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Minha marca no tablet (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Toque dirigido) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Pegadas coloridas) (EON Digital; condensado)
  Motora grossa: coberta na rota · Motora fina: coberta na rota
  Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta só por substituição existente — Comando simples (DIRECT-5 · linguagem; por substituição) · Fala e linguagem — 4 itens do banco (ex.: O que é isto?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Nomeie) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Baú misterioso) (EON Digital; condensado) · 1 missão do banco EON fora da rota (ex.: Entrega dos bichinhos) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: A caixa que não abre) (Pragmática / Social Mind; condensado)
  A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- Reconhecimento visual: coberta na rota — Ache a figura igual (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; por substituição) · Reconhecimento visual — 4 itens do banco (ex.: Toque no cachorro.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 3 itens do banco (ex.: Toque no círculo.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 1 item do banco (ex.: Toque na LETRA.) (Testes Cognitivos por Faixa Etária; condensado; nomeação de letra)
- Conhecimentos gerais: coberta na rota — Onde estava? (DIRECT-5) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Encontre o igual) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Outro jardim) (EON Digital; condensado; demanda: flexibilidade) · 1 missão do banco EON fora da rota (ex.: Casas das formas) (EON Digital; condensado)
  As estações/missões com demanda de flexibilidade cognitiva (ex.: “Mude a regra”, do DIRECT-5) registram essa demanda: sustentam a estação, mas não são prova de conhecimentos gerais — o agrupamento dessa demanda nesta área aguarda decisão clínica do Dr. Jadson.
- Leitura: não se aplica nesta faixa
  Leitura como decodificação de texto não é demanda desta faixa e não está coberta: o que o app oferece é precursor fonológico (rima, som inicial, sílabas — contado em Linguagem) e nomeação de letras (contada em Reconhecimento visual). Pré-alfabetização é precursor, não leitura demonstrada.
- Escrita: não se aplica nesta faixa
  Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- Aritmética: coberta por conteúdo condensado de outro módulo do app — Números e quantidades — 4 itens do banco (ex.: Onde tem MAIS maçãs?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 3 anos (banda atual do app: 3 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar como responder (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Detetive da floresta (EON Digital) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Imitação social) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Pintura em dupla) (EON Digital; condensado) · 1 missão do banco EON fora da rota (ex.: Ajuda ao ursinho) (EON Digital; condensado)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Um risco de referência (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Dois alvos) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Estrada dos animais) (EON Digital; condensado)
  Motora grossa: coberta na rota · Motora fina: coberta na rota
  Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta só por substituição existente — Pedido trocado (EON Digital; por substituição) · Comando de duas etapas (DIRECT-5 · linguagem; por substituição) · Fala e linguagem — 4 itens do banco (ex.: Que cor é esta?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Descreva a ação) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Duas entregas) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: Minha vez, sua vez) (Pragmática / Social Mind; condensado)
  A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- Reconhecimento visual: coberta na rota — Mostre o sapato (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; por substituição) · Reconhecimento visual — 3 itens do banco (ex.: Toque na cor VERMELHA.) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 3 itens do banco (ex.: Toque na letra A.) (Testes Cognitivos por Faixa Etária; condensado; nomeação de letra) · Letras e formas — 1 item do banco (ex.: Toque no NÚMERO, não na letra.) (Testes Cognitivos por Faixa Etária; condensado)
- Conhecimentos gerais: coberta na rota — Para que serve? (DIRECT-5) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO é bicho?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Agrupar por forma) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Pista alternativa) (EON Digital; condensado; demanda: flexibilidade) · 1 missão do banco EON fora da rota (ex.: Loja organizada) (EON Digital; condensado)
  As estações/missões com demanda de flexibilidade cognitiva (ex.: “Mude a regra”, do DIRECT-5) registram essa demanda: sustentam a estação, mas não são prova de conhecimentos gerais — o agrupamento dessa demanda nesta área aguarda decisão clínica do Dr. Jadson.
- Leitura: não se aplica nesta faixa
  Leitura como decodificação de texto não é demanda desta faixa e não está coberta: o que o app oferece é precursor fonológico (rima, som inicial, sílabas — contado em Linguagem) e nomeação de letras (contada em Reconhecimento visual). Pré-alfabetização é precursor, não leitura demonstrada.
- Escrita: não se aplica nesta faixa
  Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- Aritmética: coberta por conteúdo condensado de outro módulo do app — Números e quantidades — 4 itens do banco (ex.: Quantas maçãs? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 4 anos (banda atual do app: 4 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta só por substituição existente — Combinar como responder (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Arquiteto em dupla (EON Digital; por substituição) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Construção compartilhada) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: O detalhe curioso) (EON Digital; condensado) · 1 missão do banco EON fora da rota (ex.: Consultório digital) (EON Digital; condensado)
  A rota padrão desta faixa não traz estação desta área (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe. A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Reto ou ondulado (Só tablet) · Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Caminho de três alvos) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Desenho das estrelas) (EON Digital; condensado)
  Motora grossa: coberta na rota · Motora fina: coberta na rota
  Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — História em três cenas (EON Digital) · O que está acontecendo nesta figura? (Reconhecimento Visual) · Conte o que vê (DIRECT-5 · linguagem; por substituição) · Fala e linguagem — 4 itens do banco (ex.: O que é isto?) (Testes Cognitivos por Faixa Etária; condensado) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Explique a função) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Objeto secreto) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: O presente escondido) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: coberta na rota — O que está acontecendo nesta figura? (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; por substituição) · Reconhecimento visual — 2 itens do banco (ex.: Qual é a forma igual a esta?) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 4 itens do banco (ex.: Toque na letra B.) (Testes Cognitivos por Faixa Etária; condensado; nomeação de letra)
- Conhecimentos gerais: coberta na rota — Mude a regra (DIRECT-5; demanda: flexibilidade) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO é fruta?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Complete o padrão) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Camaleão das regras) (EON Digital; condensado; demanda: flexibilidade) · 1 missão do banco EON fora da rota (ex.: Engenheiro de figuras) (EON Digital; condensado)
  As estações/missões com demanda de flexibilidade cognitiva (ex.: “Mude a regra”, do DIRECT-5) registram essa demanda: sustentam a estação, mas não são prova de conhecimentos gerais — o agrupamento dessa demanda nesta área aguarda decisão clínica do Dr. Jadson.
- Leitura: não se aplica nesta faixa
  Leitura como decodificação de texto não é demanda desta faixa e não está coberta: o que o app oferece é precursor fonológico (rima, som inicial, sílabas — contado em Linguagem) e nomeação de letras (contada em Reconhecimento visual). Pré-alfabetização é precursor, não leitura demonstrada.
- Escrita: não se aplica nesta faixa
  Escrita formal não pertence a esta faixa: a pré-escrita aparece como traço/marca em Motora e letras em Reconhecimento visual.
- Aritmética: coberta por conteúdo condensado de outro módulo do app — Números e quantidades — 4 itens do banco (ex.: Quantas maçãs? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 5 anos (banda atual do app: 5 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar como responder (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Equipe do mapa (EON Digital) · Desenho em turnos (Só tablet) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Perspectivas diferentes) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Repórter das pistas) (EON Digital; condensado) · 1 missão do banco EON fora da rota (ex.: Dois amigos, um brinquedo) (EON Digital; condensado)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora) · 2 tarefas do banco DIRECT-5 fora da rota (ex.: Sequência visuomotora) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Labirinto dos exploradores) (EON Digital; condensado)
  Motora grossa: coberta na rota · Motora fina: coberta por conteúdo condensado de outro módulo do app
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta só por substituição existente — História curta (DIRECT-5 · linguagem; por substituição) · Fala e linguagem — 4 itens do banco (ex.: Qual palavra rima com PÃO? Leia as opções em voz alta para a criança.) (Testes Cognitivos por Faixa Etária; condensado; precursor fonológico) · 3 tarefas do banco DIRECT-5 fora da rota (ex.: Pergunta causal) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Comandante da missão) (EON Digital; condensado) · 1 missão do banco EON fora da rota (ex.: Inventor de finais) (EON Digital; condensado) · 4 cenas pragmáticas do banco (ex.: Cabeça nas nuvens) (Pragmática / Social Mind; condensado)
  A rota padrão desta faixa não traz estação de linguagem (lacuna conhecida do Circuito); a cobertura vem da substituição de etapa que já existe (DIRECT-5 linguagem).
- Reconhecimento visual: coberta na rota — Quais duas coisas você usaria para pentear e olhar o cabelo? (Reconhecimento Visual) · Prancha de figuras (Reconhecimento Visual · banco ilustrado; por substituição) · Reconhecimento visual — 2 itens do banco (ex.: Qual é igual a este?) (Testes Cognitivos por Faixa Etária; condensado) · Letras e formas — 3 itens do banco (ex.: Toque na letra minúscula a.) (Testes Cognitivos por Faixa Etária; condensado; nomeação de letra)
- Conhecimentos gerais: coberta na rota — Causa e consequência (DIRECT-5) · Mestre das mudanças (EON Digital; por substituição; demanda: flexibilidade) · Reconhecimento visual — 1 item do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · 1 tarefa do banco DIRECT-5 fora da rota (ex.: Organize a sequência) (DIRECT-5; condensado) · 1 missão do banco EON fora da rota (ex.: Construtor de pontes) (EON Digital; condensado)
  As estações/missões com demanda de flexibilidade cognitiva (ex.: “Mude a regra”, do DIRECT-5) registram essa demanda: sustentam a estação, mas não são prova de conhecimentos gerais — o agrupamento dessa demanda nesta área aguarda decisão clínica do Dr. Jadson.
- Leitura: não se aplica nesta faixa
  Leitura como decodificação de texto não é demanda desta faixa e não está coberta: o que o app oferece é precursor fonológico (rima, som inicial, sílabas — contado em Linguagem) e nomeação de letras (contada em Reconhecimento visual). Pré-alfabetização é precursor, não leitura demonstrada.
- Escrita: coberta por conteúdo condensado de outro módulo do app — Letras e formas — 1 item do banco (ex.: Copie a palavra SOL) (Testes Cognitivos por Faixa Etária; condensado; demanda: cópia)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson. A referência de escrita nesta faixa é cópia de palavra (transcrição do modelo apresentado): cópia não é escrita autônoma.
- Aritmética: coberta por conteúdo condensado de outro módulo do app — Números e quantidades — 4 itens do banco (ex.: Quantas bolas? Toque no número.) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 6 anos (banda atual do app: 6 a 8 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — 4 cenas pragmáticas do banco (ex.: Que legal, chuva!) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 2 itens do banco (ex.: Qual é igual a esta letra?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Conhecimentos gerais: coberta na rota — Mapa com dois caminhos (Só tablet) · Reconhecimento visual — 1 item do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO é fruta?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica)
- Leitura: coberta na rota — Letras fora de ordem (Alfabeto) · Leitura — 4 itens do banco (ex.: Leia em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 2 itens do banco (ex.: Copie a palavra CASA) (Testes Cognitivos por Faixa Etária; condensado; demanda: cópia) · Escrita / Ortografia — 2 itens do banco (ex.: Qual está escrita certa?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson. A referência de escrita nesta faixa é cópia de palavra (transcrição do modelo apresentado): cópia não é escrita autônoma.
- Aritmética: coberta na rota — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 3 + 2 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 7 anos (banda atual do app: 6 a 8 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — Leitura — 1 item do banco (ex.: Quantas sílabas tem JA-NE-LA?) (Testes Cognitivos por Faixa Etária; condensado; precursor fonológico) · 4 cenas pragmáticas do banco (ex.: Que desenho… diferente) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 2 itens do banco (ex.: Qual é igual a esta?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Conhecimentos gerais: coberta na rota — Mapa com dois caminhos (Só tablet) · Reconhecimento visual — 1 item do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO é uma forma?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica)
- Leitura: coberta na rota — Letras fora de ordem (Alfabeto) · Leitura — 3 itens do banco (ex.: Leia em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 2 itens do banco (ex.: Escreva a palavra ditada: GATO) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 2 itens do banco (ex.: Qual está escrita certa?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 10 + 5 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 8 anos (banda atual do app: 6 a 8 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Reparar um mal-entendido (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — 4 cenas pragmáticas do banco (ex.: Dois jeitos de pedir) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 1 item do banco (ex.: Qual é igual a esta letra?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Conhecimentos gerais: coberta na rota — Mapa com dois caminhos (Só tablet) · Reconhecimento visual — 1 item do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: MÃO usa LUVA. PÉ usa:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Letras fora de ordem (Alfabeto) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: ESCOLA) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual está escrita certa?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Identificar um numeral (Números) · Quantos, não qual número (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 6 + 7 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 9 anos (banda atual do app: 9 a 11 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Dois jeitos de pedir) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Organizar uma tarefa fictícia (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: O que vem depois?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: Qual palavra tem MAIS letras?) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: BICICLETA) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual é o plural de LEÃO?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 25 + 17 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 10 anos (banda atual do app: 9 a 11 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Só que não, né) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Organizar uma tarefa fictícia (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 2 itens do banco (ex.: Se hoje é TERÇA, amanhã é:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: PRINCESA) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual é o plural de 'animal'?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 25 + 48 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 11 anos (banda atual do app: 9 a 11 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Explicar a pista que faltava (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Ensinar um jogo a alguém novo (Só tablet) · 4 cenas pragmáticas do banco (ex.: Só que não, né) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Organizar uma tarefa fictícia (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: DIA está para NOITE assim como SOL está para:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica)
- Leitura: coberta na rota — Leitura e instrução escrita (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: EXERCÍCIO) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Comparar quantidades com uma justificativa (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 100 − 37 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 12 anos (banda atual do app: 12 a 14 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — 4 cenas pragmáticas do banco (ex.: Na entrevista e no grupo) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Dois passos no intervalo (Só tablet) · Reconhecimento visual — 3 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: MÃO está para LUVA assim como PÉ está para:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: ATRAVÉS) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está mais bem escrita?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 2x = 14) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 13 anos (banda atual do app: 12 a 14 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — 4 cenas pragmáticas do banco (ex.: Na entrevista e no grupo) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Dois passos no intervalo (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Todos os pássaros têm penas. O canário é um pássaro. Então o canário:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica)
- Leitura: coberta na rota — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: PRIVILÉGIO) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase é uma OPINIÃO (não um fato)?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Uma receita usa 2 ovos para cada 3 pessoas. Para 9 pessoas, usa:) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 14 anos (banda atual do app: 12 a 14 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Duas leituras de um mesmo pedido (Amanda · referência Pragmática / Social Mind) · Escolher seu modo de responder (Só tablet)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta por conteúdo condensado de outro módulo do app — 4 cenas pragmáticas do banco (ex.: Humor com plateia) (Pragmática / Social Mind; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Dois passos no intervalo (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 2 itens do banco (ex.: FACA está para CORTAR assim como CANETA está para:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura funcional (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: CONSCIÊNCIA) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Planejar com quantidades (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Um produto custa R$ 80 e tem 25% de desconto. Preço final:) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 15 anos (banda atual do app: 15 a 17 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: Humor com plateia) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: Um relógio marca 3 horas em ponto. Qual é o ângulo entre os ponteiros?) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Leitura: coberta na rota — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: ANSIEDADE) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: 30% de 150 = ?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 16 anos (banda atual do app: 15 a 17 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: O que não foi dito) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 2 itens do banco (ex.: ÁGUA está para SEDE assim como COMIDA está para:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Leitura: coberta na rota — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: ASCENSÃO) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 2(x + 3) = 14) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 17 anos (banda atual do app: 15 a 17 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Negociar uma mudança de plano (Amanda · referência Pragmática / Social Mind)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: coberta na rota — Orientar alguém no primeiro dia (Só tablet) · Uma instrução, dois formatos (Só tablet) · 4 cenas pragmáticas do banco (ex.: O que não foi dito) (Pragmática / Social Mind; condensado)
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta por conteúdo condensado de outro módulo do app — Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: Se todo A é B e nenhum B é C, então:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Leitura: coberta na rota — Orientação escrita e falada (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: SUSCETÍVEL) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Resolver um imprevisto de horário (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: x² = 49, com x positivo) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 18 anos (banda atual do app: 18 a 19 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Pedir ajuste em uma situação nova (Roteiro Amanda · comunicação funcional) · Pedir que expliquem de outro jeito (Só tablet)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: LACUNA — aguardando decisão clínica
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Compromisso fictício em duas etapas (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 2 itens do banco (ex.: MÉDICO está para HOSPITAL assim como PROFESSOR está para:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura de uma orientação prática (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: REIVINDICAR) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Conferir distribuição (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: x + y = 10 e x − y = 2. Quanto vale x?) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 19 anos (banda atual do app: 18 a 19 anos)
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: coberta na rota — Combinar o formato (Roteiro Amanda; abertura/acolhimento — não conta como cobertura) · Pedir ajuste em uma situação nova (Roteiro Amanda · comunicação funcional) · Pedir que expliquem de outro jeito (Só tablet)
  A abertura/acolhimento da sessão não é oportunidade de interação social, não entra na cobertura da área e não fecha a lacuna social da rota quando ela existe.
- Motora: coberta na rota — Movimento no apoio habitual (Observação Motora)
  Motora grossa: coberta na rota · Motora fina: LACUNA — aguardando decisão clínica
  Motricidade fina sem estação na rota nesta faixa (lacuna já declarada no Circuito); a parte grossa é coberta por observação no apoio habitual. Motora é observação funcional durante a sessão — não é exame médico: tônus, força e reflexos são do exame do Dr. Jadson.
- Linguagem: LACUNA — aguardando decisão clínica
- Reconhecimento visual: LACUNA — aguardando decisão clínica
- Conhecimentos gerais: coberta na rota — Compromisso fictício em duas etapas (Só tablet) · Reconhecimento visual — 2 itens do banco (ex.: Qual número continua a sequência?) (Testes Cognitivos por Faixa Etária; condensado; demanda: descobrir a regra da sequência) · Reconhecimento visual — 1 item do banco (ex.: Qual NÃO pertence ao grupo?) (Testes Cognitivos por Faixa Etária; condensado; demanda: categorização semântica) · Reconhecimento visual — 1 item do banco (ex.: 'Todo estudante da turma passou. Pedro é da turma.' Conclusão válida:) (Testes Cognitivos por Faixa Etária; condensado; demanda: raciocínio verbal)
- Leitura: coberta na rota — Leitura de uma orientação prática (Testes Cognitivos por Faixa Etária) · Leitura — 4 itens do banco (ex.: Leia o texto em voz alta.) (Testes Cognitivos por Faixa Etária; condensado; decodificação)
- Escrita: coberta por conteúdo condensado de outro módulo do app — Escrita / Ortografia — 1 item do banco (ex.: Escreva a palavra ditada: CONSEQUÊNCIA) (Testes Cognitivos por Faixa Etária; condensado; palavra ditada) · Escrita / Ortografia — 3 itens do banco (ex.: Qual frase está CORRETA?) (Testes Cognitivos por Faixa Etária; condensado)
  Sem estação na rota padrão: a cobertura vem de conteúdo que já existe em outro módulo do app, condensado nesta curadoria como referência — promover à rota é decisão do Dr. Jadson.
- Aritmética: coberta na rota — Conferir distribuição (Roteiro Amanda · raciocínio) · Aritmética — 4 itens do banco (ex.: Resolva: 3x − 7 = 2x + 5) (Testes Cognitivos por Faixa Etária; condensado)
- Comportamento: observação transversal da sessão — Contexto da sessão (sono, fome, doença, medicação, humor, acompanhante) (Circuito Amanda 60 · contexto) · Botão de episódio — carimbar agora, detalhar na revisão (gatilho, intensidade, recuperação) (Circuito Amanda 60 · episódio)

Curadoria Amanda 60 — faixa 20 anos
Leitura do conteúdo que já existe no app, pela atividade de origem. Sem atividade nova: o que falta é lacuna declarada.
- Habilidades gerais: LACUNA — aguardando decisão clínica — Entre Contextos 20+ (Atividades Guiadas; candidata a reaproveitamento — não é cobertura)
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Motora: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Linguagem: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Reconhecimento visual: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Conhecimentos gerais: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Leitura: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Escrita: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Aritmética: LACUNA — aguardando decisão clínica
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
- Comportamento: LACUNA — aguardando decisão clínica — Foco em Ação 20+ (Atividades Guiadas; candidata a reaproveitamento — não é cobertura)
  Sem rota aos 20 anos: a Amanda cobre até 239 meses (19 anos e 11 meses). O app tem atividades 20+ fora da rota (Entre Contextos 20+ e Foco em Ação 20+, em Atividades Guiadas), registradas nesta matriz como candidatas a reaproveitamento — nunca como cobertura; incorporá-las é decisão clínica e estrutural do Dr. Jadson.
