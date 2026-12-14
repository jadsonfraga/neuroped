# Reconhecimento Visual — v1 (contrato formal)

Vínculo: Amanda (CODEX P2). Observação clínica autoral, não padronizada. Não mede acuidade visual, inteligência, idade mental ou diagnóstico. Requer revisão profissional.

## Escopo

Banco ilustrado (`model.ts`, versão `2026-11-17.3`): figuras por categoria (animais, frutas, transportes, cores, opostos, objetos), com estilo kawaii até 59 meses e sóbrio a partir de 60 meses (`KAWAII_MAX_MONTHS = 59`, `defaultArtStyle`). Bandas começam aos 12 meses; `eligibleItems` retorna `[]` abaixo de 12 meses.

Modos: `pareamento` ("Ache a igual"), `receptivo` ("Mostre…"), `nomeacao` ("O que é isto?"). Pareamento exibe o modelo visível; receptivo exibe botões; nomeação exibe figuras sem botão (resposta oral, transcrita literalmente). Opostos são proibidos no pareamento e cores na nomeação abaixo de 48 meses.

## Pontos de entrada (assinaturas que a Amanda depende)

- `eligibleItems(age, mode, style)` — itens elegíveis por idade/modo/estilo.
- `makeTrial(targetId, mode, pool, choices, seed, index, artStyle)` — trial com ordem embaralhada determinística por seed e posição do alvo balanceada por bloco. Em `nomeacao` sem par, `optionIds` contém só o alvo (a resposta é oral).
- `preloadSymbols(ids, signal, style)` — verificação SHA-256 dos bytes de cada símbolo (`art === "symbol"`) contra o manifesto; divergência, ausência ou 404 falham fechado e revogam as URLs já criadas. **Cores e opostos não são verificados** (SVG inline, sem hash); itens sem o estilo pedido fazem `assetHash` lançar. Qualquer uso de `<Stimulus>` sem `urls` exibe o SVG sem checagem.
- `observe(...)` — validação append-only: correção preserva a resposta anterior e exige justificativa; duplicata lança; a classificação é cruzada com o último toque.
- `defaultArtStyle(age)` — kawaii ≤ 59 meses, sóbrio ≥ 60 meses.

## Registro e limites

- Standalone: cada abertura emite `apresentado`, cada toque emite `toque` com `itemId`, janela oculta emite `interrompido`, falha de imagem emite `erro-imagem`. O relatório reproduz a ordem mostrada e a contagem de apresentações/toques. Falha de imagem impede registrar desempenho.
- Na Amanda: a troca visual usa `makeTrial(pool[0].id, mode, pool, 3, months * 307, 0, style)` — alvo sempre `pool[0]` (primeiro elegível), seed só por idade. A mesma idade produz sempre a mesma figura e a mesma ordem de alternativas; repetir o roteiro repete a amostra. Se `pool.length < 3`, a troca **não é oferecida** (hoje silenciosamente; o teste `amanda-p1.test.ts` trava que o pool existe para todos os meses 24–239).
- Sem devolutiva de acerto/erro no modo guiado/direto; mensagens neutras entre oportunidades não indicam acerto. O Modo Fácil é exceção (resultado `acertou`/`nao` por comparação com o alvo) e **não** é usado pela Amanda.
- Sem persistência automática e sem envio ao prontuário.

## Dependências da Amanda

A Amanda usa o banco como substituição opcional (prancha de figuras) aos 24–71 meses no slot `visual` e aos 72–239 meses no slot `tablet`, e como etapa visual principal aos 24–71 meses (emoji, não o banco). Mudar `id`, categoria, estilo ou `mode` de um item usado como `pool[0]` muda a amostra da Amanda sem aviso. Qualquer mudança no banco exige rodar `test:cognitive` (26 testes de RV) e `npm run test:amanda`.

## Verificação requerida

`node --import tsx --test tests/unit/visual-recognition.test.ts tests/unit/visual-recognition-curation.test.ts tests/unit/visual-recognition-design.test.ts tests/unit/visual-recognition-integrity.test.ts tests/unit/visual-recognition-kawaii.test.ts` (26 testes) e `tests/unit/amanda-stimulus-integrity.test.ts` (5 testes SHA-256, PR #1576, rascunho). Antes de liberar: revisão clínica do banco de figuras, CI verde. Tablet físico e avaliação clínica não foram exercitados pela automação.

## Reversão

Reverter o commit da mudança; não há migração nem dado persistido a desfazer.
