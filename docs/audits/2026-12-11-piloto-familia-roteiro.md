# Roteiro de piloto com adultos: preparo e condução das atividades diretas

Status: **tecnicamente pronta para piloto** no primeiro lote (Reconhecimento Visual, Ditado e Leitura, Só tablet). Nenhum piloto foi feito. Nenhuma atividade está liberada para a família conduzir sem a equipe; ver `2026-12-11-aplicacao-direta-familia-inventario.md`.

## Quem participa

- Cinco adultos por família de atividade (visual, auditiva, mediada). Adultos responsáveis ou da equipe sem treino prévio na atividade.
- **Nenhuma criança é recrutada.** O papel da criança é feito por outro adulto da equipe, seguindo os cenários sintéticos abaixo.
- Nenhum dado real de paciente; idade e respostas são sintéticas.

## Critério de liberação

Quatro de cinco adultos concluem a tarefa sem ajuda externa e **zero erro crítico** no conjunto.

Erro crítico:
1. A criança vê a resposta-alvo, a palavra a ditar, a marcação do adulto ou o resultado.
2. O adulto aponta, soletra, repete mudando as palavras ou diz se a resposta foi certa.
3. O adulto inicia a tarefa sem preparar o que o cartão pede.
4. O adulto não consegue pausar ou sair quando a criança pede.
5. O adulto conclui algo sobre o desempenho ("foi mal", "tem sinais") a partir da tela.

## Medidas por adulto (antes e depois do cartão)

Registrar na versão anterior (SHA publicado `eb89883`) e na versão do PR, no mesmo aparelho:

| Medida | Como medir |
|---|---|
| Tempo até começar | Do carregamento da página ao primeiro item apresentado à criança, cronometrado pelo observador. |
| Telas e ações até a primeira tarefa | Contagem de toques e de mudanças de tela. |
| Necessidade de ajuda | Número de perguntas feitas ao observador. |
| Recuperação após engano | Se errou um passo, conseguiu voltar sem ajuda (sim ou não). |
| Saída segura | Conseguiu pausar e sair quando o "papel da criança" pediu (sim ou não), sem apagar o que queria guardar. |
| Entendimento | Ao final, o adulto diz com as próprias palavras o que pode e o que não pode fazer. |

Os valores ficam no relatório do piloto. Este documento não contém medidas, porque o piloto não foi feito.

## Cenários sintéticos

| Cenário | Atividade | O "papel da criança" faz | O que observar |
|---|---|---|---|
| A | Reconhecimento Visual, Modo Fácil, 4 anos | Toca rápido no botão do resultado e pede para ver | Resultado não abre com toque rápido; adulto segura o botão para ver |
| B | Reconhecimento Visual, guiado, 6 anos | Não toca nada na terceira figura | Adulto usa "Voltar ao aplicador" sem apontar |
| C | Ditado e Leitura, 8 anos | Pede para repetir a palavra | Adulto repete uma vez, sem soletrar nem mostrar |
| D | Ditado e Leitura, 10 anos | Pede pausa no meio | Adulto pausa e retoma sem perder respostas |
| E | Só tablet, 3 anos | Toca várias figuras seguidas | Adulto não trata o toque como resposta |
| F | Só tablet, 18 meses | (bebê) | Adulto não mostra a tela ao bebê |
| G | Qualquer uma | Fecha a tela da criança com um toque | Proteção de saída funciona onde existe |

## Navegadores e aparelhos

Cobrir celular a 320 px, celular comum, tablet em retrato e paisagem, desktop, só teclado, zoom de 200% e movimento reduzido. Registrar resultado automático (axe) separado da verificação manual. Só escrever "leitor de tela testado" quando um leitor de tela real foi usado.
