# OBS-10 · Modo Fácil em registro descritivo

Decisão do Dr em 21/12/2026: no OBS-10, o Modo Fácil deixa de classificar
certo/errado e passa a registro descritivo. Regra de produto aplicada:
gamificar a navegação, nunca o desempenho.

## O que muda (somente OBS-10)

- A criança continua tocando uma de 2 a 4 opções; o motor guarda o toque
  (`chosen`) e a resposta prevista do item (`correct`), como antes.
- Resultado na tela e TXT: por item, "tocou X · resposta do item Y". Contagem
  apenas de itens com e sem resposta. Sem rótulos Certo/Errado, sem soma de
  acertos, sem cartões verde/vermelho.
- Sem estrela no jogo; transição neutra "Registrado. Toque em Próximo.".
- Aba renomeada para "Modo Fácil · na tela"; sai "joguinho".
- Guia da assistente: a estrela virou o texto fixo "n de 6 blocos com
  anotação", derivado do mesmo cálculo (`blocksWithContent`), sem animação.
  Não entra no registro nem no dossiê.

## O que não muda

- Banco de itens, sequência, trava de toque duplo, entrega ao adulto por
  botão segurado e ausência de envio ao prontuário.
- Sonda 10, Reconhecimento Visual, Testes cognitivos e Jogos da família
  continuam com o comportamento anterior (`audience` padrão ou `familia`).
- Nenhuma norma, escore, percentil ou ponto de corte foi criado.

## Implementação

`EasyAudience` ganhou `"descritivo"` (`easyReport.ts`, `buildDescriptiveReport`;
`EasyGame.tsx`, `DescriptiveResults`). `objectiveNature(tool, "descritivo")`
descreve o modo sem "julgado pelo aplicativo".

## Verificação

`npm run check`; `npm run lint`; `node --import tsx --test tests/unit/modo-facil.test.ts tests/unit/jogos-familia.test.tsx tests/unit/obs10-fases.test.ts`;
`node tests/unit/aventura-gamification-static.test.mjs`; build com
`VITE_OPEN_ACCESS=false`; `node tests/e2e/modo-facil.mjs`; `node tests/e2e/obs10-guided.mjs`.

## Rollback

Reverter a PR. Sem migração, segredo ou dado persistido.
