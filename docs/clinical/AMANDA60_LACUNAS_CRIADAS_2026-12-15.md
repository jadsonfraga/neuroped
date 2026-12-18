# Amanda 60 · Lacunas preenchidas automaticamente — o que foi criado e por quê

**Decisão do titular (Dr. Jadson, 2026-12-15 20:00 -03):** "não quero decidir
nada… use toda a criatividade e inteligência, inspire-se em outros apps do
mundo e preencha as lacunas de forma automática, sem depender de mim."

Este documento é o **registro** do que foi criado — não é pedido de
aprovação. As atividades vivem em
`client/src/features/amanda/circuito60Lacunas.ts` (fonte
"Circuito Amanda 60 · cobertura autoral de lacuna (2026-12-15)") e entram na
rota pelo `buildRoute` somente onde o plano não tinha **nenhuma** estação do
domínio. Onde o plano já cobre, nada muda.

## Estado confrontado antes de criar (item 1 do prompt)

| Frente | Estado real verificado em 2026-12-15 ~20:05 -03 |
|---|---|
| main | `5e7101d80` (após o merge da #1865 pela fila serial) |
| Cloudflare (neuroped.pages.dev) | servindo `6a1a684fc` no momento da leitura (deploy-check), um commit atrás da main recém-mergeada |
| Vercel (superneuroped.vercel.app) | leitura do deploy-check bloqueada (403 na busca) — não confirmado nesta frente |
| PR #1865 (promoções) | **mergeada** pela fila serial durante esta frente (virou o HEAD da main) |
| PRs #1655, #1873, #1878 | já mergeadas na main lida |
| Piloto Amanda 60 | LIGADO e provado em produção (SHA `88c6717c`, 2026-12-15 17:02) — flag **não tocada** |
| Decisão 17:50 ("religar tudo mesmo que passe de 60") | vigente na camada de duas fases (promoções na Sala sem corte, total real visível); o motor clássico de sessão segue registrando até 60 min de tempo ativo — comportamento preservado, não regredido |

## Reaproveitar / corrigir / criado

| Categoria | Itens |
|---|---|
| **Reaproveitar (já existia e foi mantido)** | Cartão da estação em 4 tempos (Prepare → Diga → Observe → Registre); prévia com minutos, domínios e caixa de material; mapa honesto por domínio com estados de visita; resumo legível; matriz 17×5 gerada do motor (`circuitMatrix`); pausa que congela o relógio; isolamento da tela infantil por gesto de segurar; curadoria por áreas, que passou a enxergar as estações de cobertura sozinha |
| **Corrigir (defeito real encontrado)** | A assistente não tinha uma **próxima ação** explícita durante a sessão → nova `nextActionHint` no painel, derivada do estado real (pausa/apresentar/registrar/avançar/encerrar). A entrega ao médico não tinha a **revisão de uma página** com prevista × oferecida × observada, apoio nomeado, exemplo concreto e "vale observar depois" → nova `renderDoctorReviewText` na tela de revisão. O total da rota era exibido como "(teto de 60)" mesmo quando a cobertura o excedia → total real exibido, com a decisão de 2026-12-15 citada |
| **Criado (lacunas, por decisão automática delegada)** | 12 atividades autorais de cobertura cobrindo as 30 células vazias da matriz 17×5 — fichas abaixo. Prioridades do prompt atendidas: observação social **direta** aos 4 anos (faz de conta a dois com a assistente, não mediada) e motricidade fina em todas as faixas sem estação |

## Inspirações (sem copiar conteúdo protegido, sem importar escala)

- Observação do brincar livre e mediado pelo cuidador (tradição de
  observação do desenvolvimento em contexto natural): as estações de bebês
  observam a troca real cuidador–bebê, sem tarefa imposta ao bebê.
- Atividades de vida prática com material concreto e autocorrigível no
  gesto (guardar/tirar, dobrar, recortar, montar): a motricidade fina é
  observada no fazer, com material da caixa da faixa.
- Faz de conta a dois como janela de interação social direta: a assistente
  é parceira de brincadeira e registra a interação ao vivo.
- Fluxo guiado para aplicadores leigos em apps de observação: um passo de
  cada vez, próxima ação sempre nomeada, registro em até 3 toques.

## Limites preservados (segurança do instrumento)

Sem escore, corte, percentil, diagnóstico, classificação automática,
estimativa de idade de desenvolvimento, marco normativo ou equivalência
entre atividades. "História em três cenas" continua **Linguagem** — a
cobertura social dos 4 anos é a atividade nova, não reclassificação.
Abaixo de 24 meses, tudo mediado pelo cuidador e **nenhuma** estação de
cobertura é de tela (`childScreen: false` sempre). Sem material ou sem
cuidador, a cobertura declara **sem oportunidade** com o motivo — não some
nem finge aplicação. Proposta não aprovada não existe mais como categoria
destas estações: elas foram criadas sob delegação expressa e estão prontas
para uso; desfazer é reverter esta PR.

## Fichas das atividades criadas

### Troca de sons e olhares com o cuidador
- **Domínio:** Linguagem · **Faixa:** 0–11 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Sem material — interação mediada pelo cuidador
- **Preparar:** Cuidador com o bebê no colo ou deitado de frente para ele, em ambiente calmo; a assistente observa ao lado, sem intervir na troca.
- **Dizer/fazer:** Diga ao cuidador: “Converse com ele pertinho do rostinho, como você faz em casa, e espere ele responder do jeitinho dele.”
- **Observar:** Vocalizações do bebê durante a troca, direção do olhar para o cuidador, pausas e retomadas da interação, sons que o cuidador reconhece como habituais. Descreva o que aconteceu; não compare com nenhuma régua.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Interrompa diante de choro, desconforto ou sono; a troca é do cuidador com o bebê, a assistente não substitui a voz do cuidador.
- **Alternativa acessível:** Se o cuidador preferir, a mesma troca acontece durante a amamentação/alimentação ou com o bebê no carrinho, de frente para ele.

### Livro de figuras com o cuidador
- **Domínio:** Linguagem · **Faixa:** 12–23 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Livro de figuras de páginas grossas da caixa de material
- **Preparar:** Cuidador com a criança no colo e o livro de figuras aberto entre os dois; assistente ao lado, observando.
- **Dizer/fazer:** Diga ao cuidador: “Olhem o livro juntos, do jeito de vocês. Pode apontar, nomear e esperar ele mostrar o que quiser.”
- **Observar:** Gestos de apontar ou mostrar, vocalizações e palavras como surgirem, troca de olhares entre criança, cuidador e livro, quem inicia a virada de página. Registre exemplos literais quando houver.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Pare quando a criança perder o interesse ou se incomodar; não transforme o livro em perguntas em sequência nem corrija nomes.
- **Alternativa acessível:** Sem o livro, use três objetos conhecidos da caixa sobre a mesa e deixe o cuidador conversar sobre eles com a criança.

### Contar um plano, passo a passo
- **Domínio:** Linguagem · **Faixa:** 216–239 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Sem material — conversa estruturada
- **Preparar:** Conversa sentada, em tom respeitoso de jovem adulto; o tema é um plano real escolhido pela pessoa (um projeto, uma viagem, montar algo, organizar um evento).
- **Dizer/fazer:** “Me conta, passo a passo, como você faria para levar adiante [o plano que ele escolheu]. Quero entender a ordem que você imagina.”
- **Observar:** Como organiza a sequência ao contar, quanto detalha sem ser perguntado, como retoma o fio quando se perde, como responde a um pedido de esclarecimento. Descreva a conversa; não avalie o plano.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Um único pedido de esclarecimento, sem interrogatório; encerre se a pessoa não quiser falar do tema e registre a recusa como tal.
- **Alternativa acessível:** Se preferir escrever, ofereça papel e lápis e depois peça que leia e comente o que escreveu.

### Esconder e reaparecer com o cuidador
- **Domínio:** Cognição e conhecimento · **Faixa:** 0–11 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Brinquedo macio e paninho da caixa de material
- **Preparar:** Bebê de frente para o cuidador; cuidador com o brinquedo macio e o paninho à mão; assistente observa sem tocar no bebê.
- **Dizer/fazer:** Diga ao cuidador: “Brinque com ele de esconder o brinquedo embaixo do paninho, devagar, e depois mostre de novo — do jeito que vocês brincam em casa.”
- **Observar:** Para onde vai o olhar quando o brinquedo some e reaparece, movimentos em direção ao paninho, vocalizações e mudanças de expressão durante a brincadeira. Só descreva o que foi visto.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Interrompa diante de choro ou desconforto; nunca esconda o rosto do cuidador se isso assustar o bebê — pare no brinquedo.
- **Alternativa acessível:** Sem o paninho, o cuidador esconde o brinquedo atrás da própria mão, no ritmo do bebê.

### Pôr, tirar e descobrir com o cuidador
- **Domínio:** Cognição e conhecimento · **Faixa:** 12–23 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Pote de boca larga com tampa e objetos grandes da caixa de material
- **Preparar:** Criança ao lado do cuidador, pote e três objetos grandes sobre a mesa ou o tapete; assistente observa e não demonstra a solução.
- **Dizer/fazer:** Diga ao cuidador: “Deixe ele explorar o pote do jeito dele. Se ele te entregar algo, receba e devolva, sem apressar.”
- **Observar:** Como explora o pote e a tampa, se põe e tira objetos, se tenta de novo diante de dificuldade, se envolve o cuidador na brincadeira. Registre as estratégias vistas, sem concluir capacidade.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Pare diante de frustração crescente ou perda de interesse; nada de transformar em tarefa repetida nem de fazer pela criança.
- **Alternativa acessível:** Sem o pote, use uma caixa de papelão aberta e os mesmos objetos grandes.

### Alcançar e segurar com o cuidador
- **Domínio:** Motricidade fina · **Faixa:** 0–11 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Argola ou chocalho macio da caixa de material
- **Preparar:** Bebê sustentado pelo cuidador (colo ou superfície segura); cuidador oferece a argola na linha média, sem colocá-la na mão do bebê.
- **Dizer/fazer:** Diga ao cuidador: “Ofereça a argola pertinho dele, na frente do corpinho, e espere ele fazer do jeitinho dele.”
- **Observar:** Movimentos dos braços em direção ao objeto, como segura quando alcança, se passa de uma mão a outra, se solta por vontade ou por escape. Descreva; não force a pegada.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Interrompa diante de choro ou cansaço; nunca puxe o objeto da mão do bebê nem repita em sequência como exercício.
- **Alternativa acessível:** Sem a argola, o cuidador oferece o próprio dedo ou um paninho macio para o bebê alcançar.

### Guardar e tirar peças grandes
- **Domínio:** Motricidade fina · **Faixa:** 12–23 meses · **Duração prevista:** 3 min (máx. 6)
- **Material:** Recipiente de boca larga e peças grandes da caixa de material
- **Preparar:** Criança sentada com apoio do cuidador, recipiente e quatro peças grandes ao alcance; assistente observa sem montar por ela.
- **Dizer/fazer:** “Vamos guardar as peças aqui dentro? Pode pôr do seu jeito.” Ao cuidador: “Se ele te der uma peça, receba e deixe ele continuar.”
- **Observar:** Como pega e solta as peças, uso das duas mãos, ajustes quando a peça não entra, persistência e pedido de ajuda. Registre o modo de fazer, não um resultado esperado.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Pare se a criança dispersar ou se incomodar; peças grandes apenas — retire qualquer peça pequena do alcance.
- **Alternativa acessível:** Sem o recipiente, empilhar as peças grandes sobre o tapete, no ritmo da criança.

### Recorte livre e colagem
- **Domínio:** Motricidade fina · **Faixa:** 60–71 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Tesoura sem ponta, tiras de papel e cola bastão da caixa de material
- **Preparar:** Mesa na altura da criança, tiras de papel já separadas, tesoura sem ponta e cola à frente; assistente ao lado, sem segurar a mão da criança.
- **Dizer/fazer:** “Você pode cortar as tiras do seu jeito e colar os pedaços para montar o que quiser.”
- **Observar:** Como segura a tesoura e o papel, uso da outra mão para apoiar, abertura e fechamento da tesoura, como espalha a cola e organiza os pedaços. Descreva o processo, não a beleza do produto.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Tesoura sem ponta e sempre supervisionada; pare diante de cansaço ou frustração e guarde a tesoura ao encerrar.
- **Alternativa acessível:** Sem tesoura, rasgar as tiras com as mãos e colar — o registro é do mesmo processo manual.

### Dobrar e montar papel
- **Domínio:** Motricidade fina · **Faixa:** 72–107 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Folhas de papel da caixa de material
- **Preparar:** Folhas de papel sobre a mesa; a criança escolhe o que montar (um barco, um avião ou uma forma inventada).
- **Dizer/fazer:** “Com essa folha, monta o que você quiser dobrando o papel. Se travar numa dobra, tenta do seu jeito antes de eu mostrar.”
- **Observar:** Como alinha bordas e marca vincos, uso combinado das duas mãos, sequência das dobras, o que faz quando a dobra sai diferente do plano. Registre estratégias, não capricho.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** No máximo uma demonstração de dobra, se a criança pedir; pare diante de frustração e valorize a tentativa ao encerrar.
- **Alternativa acessível:** Sem papel de dobrar, montar uma construção livre com as peças de encaixe da caixa.

### Construção livre com peças de encaixe
- **Domínio:** Motricidade fina · **Faixa:** 108–143 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Kit de peças de encaixe da caixa de material
- **Preparar:** Kit aberto sobre a mesa; a criança decide o que construir, sem modelo para copiar.
- **Dizer/fazer:** “Constrói o que você imaginar com essas peças. Vou só acompanhar; se precisar de uma peça, pode procurar no kit.”
- **Observar:** Planejamento visível da construção, precisão dos encaixes, ajustes quando a estrutura cai, uso das duas mãos e persistência. Descreva o processo e as soluções que ela criou.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Não sugira o que construir nem corrija a estrutura; encerre no tempo da estação mesmo com a construção inacabada — inacabado não é falha.
- **Alternativa acessível:** Sem o kit, desenhar no papel o projeto de uma construção e explicar as partes — registra-se o planejamento manual no papel.

### Montagem precisa com kit de peças
- **Domínio:** Motricidade fina · **Faixa:** 144–239 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Kit de montagem com peças e ferramenta simples da caixa de material
- **Preparar:** Kit de montagem sobre a mesa, linguagem sóbria e respeitosa; a pessoa escolhe montar, desmontar ou ajustar uma parte do objeto.
- **Dizer/fazer:** “Com esse kit, monta ou ajusta a parte que você escolher. Trabalho no seu ritmo; vou registrar como você faz.”
- **Observar:** Sequência de montagem escolhida, manuseio da ferramenta, precisão ao encaixar e apertar, como diagnostica um encaixe que não fecha. Descreva o fazer; não cronometre desempenho.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Ferramenta simples e supervisionada; pare diante de frustração ou desinteresse e registre como tal, sem insistir.
- **Alternativa acessível:** Sem o kit, a mesma observação vale para desmontar e remontar um objeto simples e seguro disponível na sala (ex.: uma lanterna de rosca).

### Faz de conta a dois: cuidar e conversar
- **Domínio:** Interação social · **Faixa:** 48–59 meses · **Duração prevista:** 4 min (máx. 7)
- **Material:** Boneca e telefone de brinquedo da caixa de material
- **Preparar:** Boneca e telefone de brinquedo sobre a mesa ou o tapete; assistente sentada ao lado da criança, como parceira de brincadeira — é observação direta da interação com a assistente, não atividade mediada por terceiros.
- **Dizer/fazer:** “Vamos brincar que a boneca está com fome e precisa de cuidado. Você pode me ajudar? O que a gente faz primeiro?” Durante a brincadeira, faça convites simples (“Ela chorou, e agora?”) e espere a resposta.
- **Observar:** Se aceita um papel na brincadeira, como responde aos convites da assistente, se inicia propostas próprias, turnos de fala e de ação, uso do telefone de brinquedo para 'conversar'. Registre exemplos literais de falas e gestos; é observação da interação ao vivo, nesta oportunidade.
- **Apoios permitidos:** os tipos de apoio do próprio instrumento, registrados no desfecho (apoio verbal; modelo ou gesto; ajuda física), com até 2 convites — nunca completar a resposta pela criança.
- **Interromper quando:** Se a criança recusar o faz de conta, registre a recusa e siga a rota — nunca insista nem troque a recusa por outra tarefa disfarçada. Pare diante de desconforto.
- **Alternativa acessível:** Sem a boneca, o mesmo faz de conta acontece com o telefone de brinquedo e dois 'personagens' combinados na hora (ex.: ligar para a vovó).

