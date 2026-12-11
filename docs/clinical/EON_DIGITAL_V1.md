# EON Digital — v1 (contrato formal)

Vínculo: Amanda (CODEX P2). Material autoral experimental, não equivalente a instrumento licenciado. Não é diagnóstico nem substituto de avaliação presencial. `EON_VERSION = "EON Digital 1.0 — experimental"`.

## Escopo

32 missões, 8 por faixa etária (2, 3, 4 e 5 anos). Cada missão declara `id` (`eon-{idade}-{tipo}`), `kind`, `domain`, título, convite (`invite`) e guia (`guide`). Tipos (`kind`): `turn`, `reveal`, `sequence`, `wrong`, `switch`, `choice`, `request`, `hidden`, `scene`, `trace`, `build`.

Não há embaralhamento no EON: a ordem das opções é a ordem literal do banco (`protocol.ts`), exceto onde o guia promete cenas embaralhadas — nesse caso a promessa não é cumprida pelo código e deve ser corrigida no guia ou na implementação. Não há pontuação, norma, percentil ou feedback de acerto para a criança; a revelação/correção é controlada pela aplicadora.

## Pontos de entrada (assinaturas que a Amanda depende)

- `eonAgeForMonths(months)` — só aceita 24–71 meses; fora disso retorna `undefined`.
- `eonMissionsForAge(age)` — missões do módulo etário; a Amanda depende dos ids exatos (`eon-2-social`, `eon-3-attention`, `eon-4-language`, `eon-5-social` e das trocas `eon-{idade}-{attention|communication|social|flexibility}`).
- `EonSingleMission({ mission })` — missão isolada, sem formulário, cronômetro, telemetria ou relatório. **Limite atual (main): só renderiza `turn`, `reveal` e `sequence`; qualquer outro `kind` retorna `null` e a tela fica vazia.** As trocas da Amanda de 36 meses (`eon-3-communication`, `wrong`) e de 60 meses (`eon-5-flexibility`, `switch`) são afetadas. Não oferecer esses `kind`s sem renderizador, ou estender o componente — as PRs #1580/#1582/#1584 (rascunhos, não mergeadas) tratam disso.
- `freshEonRecord()`, `eonRecordComplete(record)`, `eonReport(...)` — registro em memória do módulo standalone: eventos com ator (`"tela compartilhada"` ou `"assistente"`) e tempo decorrido. A tela compartilhada **não identifica quem tocou**; um toque não é, por si, resposta independente da criança.
- `EON_RESPONSES` — 6 estados próprios do módulo, distintos do vocabulário da Amanda.

## Registro e limites

- Standalone: seleções e eventos vivem em `EonRecord.events`; a montagem final (`assembled`), a rodada vigente e os traços (`strokes`) **não** são campos do registro — o relatório lista eventos como texto. Traço registra só o evento "Traço digital registrado"; o caminho some ao trocar de missão.
- Na Amanda: o estado de jogo (`play`) é interno ao componente e se perde ao desmontar. Nada do EON chega ao registro central da Amanda sem um contrato de retorno explícito.
- Duplicação: nada impede tocar a mesma opção repetidas vezes; repetições entram nos eventos e na montagem.
- `wrong`: só existe após escolha inequívoca da criança, uma única vez; a opção mostrada é a primeira diferente da escolhida (determinístico, não aleatório). `switch`/`choice`: a segunda situação só é apresentada por ação explícita da aplicadora.
- Sem persistência automática e sem envio ao prontuário; sair descarta o registro em memória.

## Dependências da Amanda

A Amanda usa as missões principais por idade e uma troca por idade (`extraEon`). Renomear um `id` de missão ou mudar um `kind` quebra o roteiro (falha fechada com `AMANDA_EON_UNAVAILABLE`) ou, pior, abre tela vazia se o `kind` novo não tiver renderizador. Qualquer mudança de `id`, `kind` ou `domain` de missão usada pela Amanda exige atualizar `plan.ts` e os testes `amanda.test.ts` / `eon-digital.test.ts`.

## Verificação requerida

`node --import tsx --test tests/unit/eon-digital.test.ts` (6 testes: 32 missões, limites 23/24, 35/36, 47/48, 59/60, 71/72, completude do registro e relatório) e `node tests/e2e/eon-digital.mjs` (32 estações, 4 módulos). Antes de liberar: revisão clínica da matriz de missões, CI verde e evidência de que nenhum `kind` oferecido pela Amanda renderiza vazio. Tablet físico e avaliação clínica não foram exercitados pela automação.

## Reversão

Reverter o commit da mudança; não há migração nem dado persistido a desfazer.
