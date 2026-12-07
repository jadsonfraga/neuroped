# Amanda · evidência para a meta de 9,0

**Resultado: 9,0 não demonstrado.** Não há nota medida. A rubrica 0–2 (adequação à idade, utilidade observacional, facilidade e acesso, fidelidade do registro, revisão) exige aplicadoras e médicos independentes de quem desenvolveu, e o ensaio em tablet físico não foi feito. Pontuar eu mesmo seria autoavaliação, não a evidência pedida; por isso a coluna de nota está vazia. Isto **não é validação clínica**.

## Critério predefinido (inalterado)
Média ≥ 9,0 nas 17 faixas, nenhuma faixa < 8,5, zero falhas críticas (autoria, apoio, perda de edição, falsa conclusão). Ensaio físico: aplicadora que não participou do desenvolvimento começa em ≤ 60 s e pausa/retoma sem ajuda; médico independente recupera fonte, ação, apoio e limite em ≤ 2 min sem erro crítico.

## O que foi medido (objetivo, reproduzível, dados sintéticos)
Publicada = `main` em `84f38b0`. Candidata = este PR. Comando: `npx tsx scripts/amanda-evidence.mts <raiz>`; mesmos cenários nas duas árvores.

| Cenário | Publicada | Candidata |
|---|---|---|
| C1 espontâneo com apoio oferecido entra na prévia | sim | não |
| C2 fato observado com 'Sem resposta' entra na prévia | sim | não |
| C3 'com apoio' sem apoio informado entra na prévia | não | não |
| C4 texto livre sem rótulo de procedência na prévia | sim | não |
| C5 toque sem autor sem ressalva na prévia | não | não |
| C6 sem campo para segunda tentativa com apoio | sim | não |
| C7 estrela por toque na tela da criança | sim | não |

Leitura: os cenários C1, C2, C4, C6 e C7 eram falhas na publicada e deixam de ocorrer. C3 já era tratado; C5 (ressalva de toque sem autor) já existia. Isso cobre **falsa conclusão** e **apoio** apenas no nível de registro. **Perda de edição** e **autoria** seguem cobertas pelos testes E2E existentes (`tests/e2e/amanda.mjs`), sem mudança de comportamento; nenhum teste novo foi feito para elas além da revisão manual preservada. Não foram medidos tempo de início, tempo de recuperação do médico nem erros humanos antes/depois.

## Por faixa (17)
| Faixa | Conteúdo do roteiro mudou | O que mudou | Nota 0–2 (5 itens) |
|---|---|---|---|
| Nascimento a 27 dias | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 28 dias a 2 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 3 a 5 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 6 a 8 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 9 a 11 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 12 a 14 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 15 a 17 meses | não | só mudanças de interface comuns a todas as faixas (registro, revisão, sem estrelas, Diga/Observe/Pare quando) | não pontuada |
| 18 a 23 meses | sim | troca mediada (pedir, mostrar, recusar, voltar) | não pontuada |
| 2 anos | sim | aquecimento curto, ensaio à parte | não pontuada |
| 3 anos | sim | idem | não pontuada |
| 4 anos | sim | idem | não pontuada |
| 5 anos | sim | idem | não pontuada |
| 6 a 8 anos | não | aviso de sequência compartilhada na preparação (não muda as etapas) | não pontuada |
| 9 a 11 anos | não | aviso de sequência compartilhada na preparação (não muda as etapas) | não pontuada |
| 12 a 14 anos | não | aviso de sequência compartilhada na preparação (não muda as etapas) | não pontuada |
| 15 a 17 anos | não | aviso de sequência compartilhada na preparação (não muda as etapas) | não pontuada |
| 18 a 19 anos | sim | sem moldura infantil; ‘jogo’ no cartão | não pontuada |

Faixas que compartilham conteúdo recebem a mesma nota quando for pontuada (6–8, 9–11, 12–14 e 15–17 anos usam a mesma estação por faixa).

## Evidência visual
Mesmo cenário (24 meses, missão EON, 3 toques, 390 px): `docs/clinical/amanda-evidencia/base-2-tela-crianca-apos-3-toques.png` (publicada: “Obrigado por participar!” e estrela após os toques) e `cand-2-tela-crianca-apos-3-toques.png` (candidata: frase fixa “Vamos olhar juntos?”, sem estrela). Também `base-1-etapa.png` e `cand-1-etapa.png` (painel da aplicadora). Gerado por `scripts/amanda-screens.mjs`.

## O que impede o 9,0
1. Rubrica sem avaliadores independentes; 2. sem tablet físico; 3. roteiro essencial por objetivo com estações complementares e celebração de encerramento não feitos (dependem de decisão clínica); 4. imagens de 2–5 anos ainda em emoji (arte nova); 5. conteúdo autoral novo sem revisão médica (18–23 meses, ensaio de 2–5 anos, preparação, ajuste 18–19).

## Reprodução e reversão
Rodar o script nas duas árvores (`git worktree add <pasta> 84f38b0`). Reversão: revert do PR; sem migração.

## Integridade da revisão (P0, PR #1594) · medição adicional
Publicada = `main` em `a482eb9`. Candidata = PR #1594. Mesmo comando (`npx tsx scripts/amanda-evidence.mts <raiz>`), cenários C8–C12 acrescentados; C1–C7 inalterados.

| Cenário | Publicada | Candidata |
|---|---|---|
| C8 achados mudam após a edição sem escolha explícita entre revisar e remontar | sim | não |
| C9 'após convite' com apoio, sem momento da resposta, entra na prévia | sim | não |
| C10 reapresentação completa perdida quando a inicial está pendente | sim | não |
| C11 interrupção com observação parcial rotulada 'Nada observável' | sim | não |
| C12 reapresentação após recusa entra na prévia | não | não |

Leitura: C8–C11 eram falhas na publicada e deixam de ocorrer; C12 é guarda de regressão (a publicada já não liberava, porque descartava toda reapresentação com inicial pendente). As 241 configurações etárias são idênticas byte a byte nas duas árvores: a PR não altera conteúdo de roteiro. "Perda de edição" e "apoio" passam a ter cenário objetivo próprio, além do E2E. Continua **sem nota medida** e **sem validação clínica**; os impedimentos 1–5 acima permanecem.

Remedição após a #1597 (publicada = `main` em `781f134`): C9, C10 e C11 já não ocorrem na publicada. Restam como falha na publicada e corrigidos nesta PR: **C8** (sem escolha explícita entre revisar e remontar a prévia editada) e **C12** (reapresentação após recusa entra na prévia). As 241 configurações continuam idênticas nas duas árvores.
