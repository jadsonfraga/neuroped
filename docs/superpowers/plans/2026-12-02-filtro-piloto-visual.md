# Piloto visual reversível do Filtro de Escalas

1. Em Chromium, verificar a presença do piloto, critérios removíveis, estabilidade de foco,
   atualização sem esconder resultados e a preferência de movimento reduzido.
2. Restringir a mudança à apresentação do Filtro Geral, protegida por
   `VITE_FILTER_VISUAL_PILOT=1` na compilação. Sem valor, prevalece a apresentação original.
   Não mudar ranking, salvamento, rotas, alertas, impressão nem exportação.
3. Reusar os critérios e resultados já calculados. Só o indicador decorativo pode animar;
   nenhum contêiner de campos, resultados ou navegação será remontado pela animação.
4. Rodar checks de tipos, filtro, tab/histórico e Chromium com e sem o piloto.
   Reversão: compilar sem a flag, ou reverter o PR. O piloto não altera a configuração de produção.
