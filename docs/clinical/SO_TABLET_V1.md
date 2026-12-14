# Só tablet — v1 (contrato formal)

Vínculo: Amanda (CODEX P2). Cartões autorais de observação, não padronizados; não são normas por idade.

## Escopo

`tabletExamCards` (`assistantTabletExam.ts`): exatamente 1 par `[card, card]` por faixa, 17 faixas × 2 convites = 34 cartões. Cada cartão declara título, preparo, fala (`say`), observação (`observe`), limite e público (`audience`: `"adult"` para a equipe ou `"participant"` para a criança), além de quadros (`frames`) e, opcionalmente, desenho (`draw`).

A Amanda usa os cartões como dados: o título, a fala, a observação, o limite e os quadros alimentam as etapas `tablet`/`tablet-second` do roteiro. Abaixo de 24 meses só há cartões de público adulto (observação mediada, sem tela para a criança).

## Pontos de entrada (assinaturas que a Amanda depende)

- `tabletExamCards[band]` — par de cartões da faixa; a Amanda depende dos títulos exatos (a troca de etapa casa por título em `swapAmandaStage`).
- `TabletExamActivity({ card, note, onNote, onPauseChange?, onParticipantClose?, showNotes? })` — atividade do cartão com notas da aplicadora (reação, apoio, desfecho). `onPauseChange` e `onParticipantClose` são opcionais; torná-los obrigatórios quebra o uso standalone (`exame-via-assistente`).
- `DrawingBoard({ instructions, allowUndo?, onCapture? })` — prancha de desenho: traços em estado local, "Desfazer último traço", limite de 600 pontos, "Limpar desenho" zera. **O desenho não é salvo por desenho declarado** ("O rascunho some ao fechar"); `onCapture` (PR #1579, rascunho, não mergeada) permite à aplicadora registrar o traçado nesta sessão. Na Amanda, o desenho some ao fechar o diálogo; o que fica é só o registro manual da etapa.
- `Scene` (interno ao `TabletExamCard.tsx`) — quadros com animação; trocar de cena ou avançar na animação faz `setSelected(null)`: a seleção some. A UI declara: "Tocar em uma figura não registra uma resposta."

## Registro e limites

- Standalone (`exame-via-assistente`): as notas digitadas pela aplicadora vivem em `notes[card.title]` em memória; a revisão lista as observações; "Encerrar e limpar" apaga tudo. O app não salva nem envia o registro.
- Na Amanda: os campos de nota do cartão são desligados (`showNotes={false}`, `onNote` descartado); a etapa só deixa o `ObservationFields` manual. Cena atual, última seleção e existência de desenho **não** são registrados ao fechar o diálogo — lacuna conhecida, não falha silenciosa inventada aqui.
- Sem pontuação, sem escore, sem persistência automática e sem envio ao prontuário.

## Dependências da Amanda

Renomear o título de um cartão quebra as trocas da Amanda silenciosamente (`swapAmandaStage` retorna o plano base) e os E2Es que casam por texto. Mudar `audience` de um cartão muda o modo da etapa (`mediated` vs `tablet`) — abaixo de 24 meses isso pode exibir tela à criança. Qualquer mudança nos cartões exige rodar `tests/unit/exam-tablet.test.ts` (34 cartões), `tests/unit/amanda.test.ts` e `node tests/e2e/exam-tablet.mjs`.

## Verificação requerida

`node --import tsx --test tests/unit/exam-tablet.test.ts tests/unit/exam-tablet-motor.test.ts tests/unit/assistant-tablet-neuro.test.ts` e `node tests/e2e/exam-tablet.mjs`. Antes de liberar: revisão clínica dos cartões, CI verde. Tablet físico e avaliação clínica não foram exercitados pela automação.

## Reversão

Reverter o commit da mudança; não há migração nem dado persistido a desfazer.
