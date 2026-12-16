# Escalas dos pais e Filtro de Escalas — relatório da frente de 2026-12-15

Prompt executado: "NeuroPed: escalas dos pais e Filtro de Escalas, com 50%
menos erros". Branch isolada `fix/filtro-escalas-erros-20261215`, **sem merge
e sem deploy nesta rodada**.

## 0. Reconciliação antes de editar (fato, não título de PR)

| Item | Estado conferido |
|---|---|
| Referência da auditoria | `6a1a684` |
| Base desta branch | `5e7101d8` (main atual; 1 commit acima da referência — #1865, Amanda, fora do escopo) |
| Cloudflare servido | `6a1a684` (deploy-check.json lido em 2026-12-15 ~23:23Z) |
| Vercel servido | **não verificado** nesta frente (fetch do deploy-check recusado, 403) |
| PRs abertas | 16; nenhuma toca Filtro/Escalas. #1654 (PHQ-A, draft antiga) não foi tocada — trava PHQ-A intacta |
| Arquivos do escopo | `client/src/lib/filterClinicalInput.ts`, `client/src/pages/filtro-engine.tsx`, formulário público remoto (`client/public/escala.*`, `functions/api/public-scale.ts`, `shared/remoteScaleCatalog.ts`) |

## 1. Matriz — o que de fato abre para pais/responsáveis (com evidência)

Evidência = descritor servido pelo app (`shared/remoteScaleCatalog.ts` →
`getInteractiveScale`), guarda `audit:remote-scale-truth` verde e jornada
familiar integral executada em D1 descartável (`test:e2e:scale-remote`, 4/4).

| ID / versão | Tipo | Informante real | Faixa (fonte: `ageLabel` do instrumento no app) | Itens | Evidência |
|---|---|---|---|---|---|
| `q-chat-10` · formulário `remote-scale:q-chat-10:v1` | Convite remoto | Pais/cuidador (`respondent_kind=family` imposto pelo convite) | 18–36 meses | 10/10 | Descritor íntegro; jornada familiar E2E |
| `psc17` · `remote-scale:psc17:v1` | Convite remoto | Pais/cuidador (family) | 4–16 anos | 17/17 | Idem |
| `ari` · `remote-scale:ari:v1` | Convite remoto | **Cuidador** (family imposto; autorrelato NÃO habilitado no remoto, embora o instrumento o admita na aplicação assistida) | 6–17 anos | 6/6 | Idem + teste do rótulo do convite |
| `gad7ped` · `remote-scale:gad7ped:v1` | Convite remoto | Criança/adolescente (`patient`) — **não é escala de pais** | 12–18 anos | 7/7 | Descritor íntegro |
| `smfq` · `remote-scale:smfq:v1` | Convite remoto | Criança/adolescente (`patient`) — **não é escala de pais** | 5–12 anos (conforme registro do app) | 13/13 | Descritor íntegro |
| `mchat` (M-CHAT-R) | **Retirado** | — | — | 20 (histórico) | Histórico legível por número do item (`RETIRED_REMOTE_SCALES`); convite novo recusado; NÃO reativado como formulário |

Notas de verdade clínica (dos próprios registros do app, sem edição):
- Q-CHAT-10, PSC-17 e ARI trazem `validationNote` "tradução de uso clínico —
  confirme a redação com a versão validada em português antes do uso formal".
  Idioma servido: pt-BR; validação formal da redação: **não confirmada** —
  fica rotulado assim, sem inventar fonte.
- Consentimento remoto: versão `remote-scale-v1-2026-09-04`; convite expira em
  48 h, uso único, anti-duplicidade e anti-troca de ficha cobertos por
  `test:scale-responses`, pela guarda estática e pela jornada E2E (gerar link →
  abrir como cuidador → responder → consentir → enviar → reler na ficha).
- Categorias separadas no Filtro: convite remoto (acima), aplicação assistida
  e autorrelato (catálogo interno, atrás de login), PDF/referência externa
  (`implementationStatus: external_only`) e inventário observacional dos pais
  (inventário AH/SD e afins, com leitor conservador próprio). Cartão/`appRoute`
  sozinho não contou como formulário: só entrou na matriz quem tem descritor
  executável ou jornada provada.

## 2. O que o Filtro fazia de errado (caracterização) e a correção

A inferência de queixas do texto livre (`inferComplaintIds`) casava o termo
sem olhar a polaridade da frase. Medido na bateria (§4): **toda** menção
negada, passada, familiar ou incerta virava queixa atual da criança.

Correção (`filterClinicalInput.ts`, técnica do leitor conservador do
relatório — `filterReportInput.ts` — sem fundir catálogos):
- Nova `analyzeComplaintMentions`: cada menção recebe polaridade —
  `present | negated | past | family | uncertain` — com explicação em
  linguagem simples. Só `present` entra sozinho no contexto do motor.
- Negação intrínseca do descritor continua PRESENTE: "não para quieto",
  "não fala", "ainda não anda", "sem amigos", "não tem amigos".
- Passado exige distância temporal (quando bebê, na infância, no passado,
  imperfeito habitual, resolvido). "Teve uma convulsão" — evento que motiva a
  consulta — continua presente (caracterização prévia preservada).
- A pista é consumida pela primeira menção de outra queixa na cláusula e um
  novo sujeito (a criança) encerra a pista familiar: "mãe tem depressão e o
  bebê não dorme" mantém o sono e exclui a depressão.
- "Histórico familiar:" governa a lista inteira da cláusula.
- Idade: campos e texto com idades exatas **divergentes** agora retornam
  `invalid` mostrando os dois valores ("A idade dos campos (5 anos) difere da
  idade do texto da busca (3 anos). Confira e deixe uma só idade.") — antes o
  campo sobrescrevia o texto em silêncio. O teste antigo "campo próprio
  prevalece" foi atualizado para o novo contrato, com comentário da decisão.
- UI (`filtro-engine.tsx`): bloco "Entendi do texto" lista o que ficou fora
  e por quê; menção incerta vira botão "+ Confirmar: <queixa>" — só entra com
  um toque. Nenhuma sugestão vira diagnóstico.

Não alterados nesta PR (caracterizados, fora do erro medido): separação
pódio/complemento/acervo, regra de tempo (duração desconhecida), governança
de elegibilidade do catálogo — suítes próprias verdes (§5).

## 3. Formulário remoto — correção no contexto do convite (sem tocar na escala)

- O payload público já trazia `respondentKind` e `ageLabel`, mas a página da
  família **não mostrava nenhum dos dois**. Agora o servidor entrega
  `respondentLabel` derivado do respondente imposto pelo convite
  (`remoteScaleRespondentLabel`) e a página mostra quem responde + a faixa.
  Para o ARI, a família lê "pai, mãe ou cuidador" — nunca o "(ou autorrelato
  do adolescente)" do texto genérico do instrumento. Item, ordem, opções e
  escore do ARI: **intactos**.
- Progresso com `role="progressbar"` + `aria-valuenow/valuetext`; envio
  barrado por item pendente leva o foco ao primeiro item sem resposta; falta
  de consentimento foca a caixa de consentimento.
- Nenhum armazenamento de dado clínico no navegador foi adicionado (teste
  estático garante ausência de storage em `escala.js`).

## 4. Medição — bateria com saída esperada registrada ANTES de rodar

Casos em `tests/clinical/filter-error-battery.cases.json` (expectativas
escritas a partir das regras do prompt, antes de qualquer execução; duas
expectativas foram corrigidas na caracterização por erro da expectativa,
não do código — I50 "não aponta" é descritor TEA deliberado do vocabulário,
D12 "bebê" é termo de contexto do vocabulário de atraso; ambas anotadas no
JSON). Medidor: `npm run test:filter-battery` (mesmas entradas e critérios
no antes/depois; um caso conta uma vez).

| Conjunto | Antes (base `5e7101d8`) | Depois | Variação |
|---|---|---|---|
| **Independente (60)** | **37/60 com erro evitável** | **0/60** | **−100%** (meta: −50% ⇒ ≤18) |
| Desenvolvimento (24) | 9/24 | 1/24 | −89% |

Distribuição por tipo de falha (84 casos):

| Tipo | Antes | Depois |
|---|---|---|
| Negado virando sintoma | 12/12 | 0/12 |
| Passado virando atual | 9/9 | 0/9 |
| Familiar virando da criança | 9/9 | 0/9 |
| Incerto entrando sem confirmar | 7/7 | 0/7 |
| Misto (cláusulas) | 5/8 | 0/8 |
| Idade (divergência/faixa/inválida) | 2/13 | 0/13 |
| Presente (acerto esperado) | 2/26 | 1/26 |

Resíduo (1 caso, conjunto de desenvolvimento, sem maquiar): D07 "dor de
barriga antes da escola" também infere Aprendizagem porque "escola" é termo
do vocabulário e aqui é contexto temporal, não queixa — ambiguidade de
vocabulário, não de polaridade; corrigir exigiria mexer no vocabulário
compartilhado com a busca, fora do escopo seguro desta PR.

Tempo e toques humanos até o formulário correto: **não medidos** (a bateria
mede comportamento das funções que alimentam o motor; tempo de automação não
é tempo humano). Nenhuma recomendação útil foi escondida para baixar a taxa:
os casos "presente" seguem 25/26 e o `test:practical-filter` manteve média
10,00 em 100 casos.

**Falha crítica: nenhuma.** Sem paciente/idade/informante indevido novo nas
indicações (a mudança só REMOVE inferência automática), sem alteração de
resposta histórica (`test:scale-responses` verde), sem perda/duplicidade de
envio (jornada E2E verde), travas PHQ-A/C-SSRS e SNAP-IV sem corte novo:
intactas (arquivos não tocados; `test:filter` e `test:clinical` da área
verdes).

## 5. Portões executados (comando → resultado)

| Comando | Resultado |
|---|---|
| `npm run test:filter` (inclui o novo `filter-complaint-polarity`) | exit 0 |
| `npm run test:practical-filter` | 100 casos, média 10,00, piso respeitado |
| `npm run test:filter-battery` | independente 0/60 · desenvolvimento 1/24 |
| `npm run audit:filter-fillable` | sem achados (catálogo 352) |
| `npm run audit:remote-scale-truth` | 5 instrumentos íntegros; M-CHAT retirado legível |
| `npm run test:scale-responses` (+ novo `remote-scale-respondent-label`) | exit 0 |
| `node tests/unit/saas-remote-scale-static.test.mjs` | exit 0 |
| `TMPDIR=<home> npm run test:e2e:scale-remote` | 4/4 cenários em D1 descartável (jornadas familiares integrais das três escalas de pais) |
| `TMPDIR=<home> npm run test:e2e:scale-safety-partial` | 1/1 |
| `npm run test:e2e:filter-catalog-preview` | 154/154 em 390px e 1280px |
| `npm run check` (tipos, client + functions) | exit 0 |
| `npx eslint` nos arquivos tocados | exit 0 |
| `npm run build:client` | exit 0 |

Ambiente: os gates E2E do prontuário instalam toolchain (wrangler) em
`TMPDIR`; o `/tmp` desta máquina é tmpfs de 512 MB lotado por outras frentes
e a instalação morria com ENOSPC — contornado com `TMPDIR` em disco, sem
apagar arquivo de ninguém. Não é defeito do código nem da base.

Prints (dados fictícios, build local): `01-filtro-mencoes-390.png` (negado
explicado + confirmar incerto), `02-filtro-idade-divergente-320.png`
(divergência de idade a 320 px), `03-remoto-ari-cuidador-390.png` (formulário
remoto do ARI com rótulo do cuidador e faixa; API pública simulada no
navegador, itens ilustrativos de 2 itens — a jornada integral real é a do
E2E acima).

**Não testado (explícito):** produção (sem deploy nesta rodada); leitor de
tela real (só atributos ARIA e foco programático); tablet/desktop físicos;
tempo humano de uso; Vercel servido.

## 6. Reversão

Sem migração e sem escrita de dados: `git revert` do commit da PR desfaz
tudo (código, testes, pacote de scripts). O comportamento anterior
(inferência sem polaridade e precedência silenciosa dos campos) volta
integralmente. Nenhuma flag muda.

## 7. Estados (separados)

- **Código local:** branch `fix/filtro-escalas-erros-20261215` sobre `5e7101d8`.
- **GitHub:** PR aberta a partir desta branch (ver PR), CI é do GitHub.
- **CI:** aguardando o GitHub; nada declarado verde além do executado aqui.
- **Publicado:** nada. Produção segue em `6a1a684`.
