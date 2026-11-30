# ICED-8: leitura interrompida antes do fim

Uma aplicação com 40 palavras marcadas, 3 erros e interrupção em 30 segundos
produzia 266 palavras corretas por minuto na tela e nas saídas de registro.
O cálculo de término antecipado pressupunha a leitura das 136 palavras,
ignorando a última palavra marcada.

A tela e o registro agora compartilham o mesmo cálculo. Só há taxa antes de
60 segundos se a última palavra tiver sido marcada. Uma amostra interrompida
continua com tempo, palavras marcadas e erros no registro descritivo, sem taxa.
Antes de iniciar ou com cronômetro zerado, não há taxa inventada. Preservam-se
o cálculo registrado aos 60 segundos e o cálculo de término da leitura completa.
Não se alteram o Jogo 5–18, referências, pontuação clínica ou dados históricos já exportados.

Verificação: suíte test:dyslexia-risk e teste de navegador test:e2e:dyslexia-risk.
Rollback: reverter somente este PR; nenhuma migração nem alteração em dados existentes.
