# Auditoria pública NeuroPed — 21/12/2026, 19:23 UTC

🎯 **Objetivo:** medir a produção pública em `https://neuroped.pages.dev` para orientar lacunas pequenas, sem interferir nas PRs abertas.

## FATO

- A página inicial respondeu HTTP 200 em 0,324 s na medição de rede. Nos viewports 390 × 844 e 1440 × 900, o aviso de entrada mostrou `h1` “NeuroPed SDG” e `h2` “Aviso importante”, sem respostas HTTP ≥400 observadas. O link “Ler os Termos de Uso e Aviso Legal completos” mediu 308 × 16 px no móvel e 390 × 16 px no desktop; a altura fica abaixo dos 44 px solicitados.
- Após selecionar “Sou da família” e aceitar o aviso, `/#/portal-familia` carregou no viewport 390 × 844. O primeiro registro, após 1 s, ainda mostrava placeholders; após 10 s, exibiu um `h1` “Apoio claro para a rotina, a escola e os próximos passos.” e seções com títulos. A captura inicial não serve como prova de ausência permanente dos títulos.
- No Portal da Família móvel, os controles da barra superior “Buscar escala, teste ou módulo”, “Ativar modo escuro”, “Ativar sons da interface” e “Abrir menu de navegação” mediram 34 × 36 px. A medição de DOM encontrou também opções de “Rotina visual” com altura 36 px. São alvos abaixo de 44 px. A barra superior é compartilhada; `client/src/components/Layout.tsx` aparece na PR aberta #2010, e `client/src/pages/portal-familia.tsx` aparece na #2023, portanto esta rodada não altera esses arquivos.
- Nenhum rótulo visível em inglês foi localizado nessas duas telas medidas. Não foi verificado o conjunto completo de telas públicas.
- A API PageSpeed Insights respondeu HTTP 429 para a estratégia mobile. Notas mobile e desktop: **não localizado**. Contraste AA, foco visível e links quebrados em todas as rotas: **não localizado** nesta rodada.

## INFERÊNCIA

- Os controles medidos abaixo de 44 px podem dificultar toque em tela pequena. A medição é da caixa do elemento no DOM; não mede eventual área clicável ampliada por outro elemento.
- O placeholder temporário sugere carregamento assíncrono, mas esta rodada não mediu o tempo exato até o conteúdo final.

## RECOMENDAÇÃO

1. Incorporar a ampliação dos alvos da barra superior e da Rotina visual na fila das PRs #2010/#2023, após validar a área clicável real.
2. Medir PageSpeed mobile e desktop novamente quando a API aceitar requisições, registrando URL da execução e data/hora.
3. Prosseguir com varredura de contraste, teclado, links e idioma por rota pública antes da reinspeção final.

✅ **Feito com prova:** HTTP, títulos e tamanhos acima; scripts e capturas locais em `/workspace/audit.js`, `/workspace/flow-audit.js`, `/workspace/audit-mobile.png`, `/workspace/audit-desktop.png` e `/workspace/family-mobile.png`.

⚠ **Pendente com motivo:** PageSpeed bloqueado por HTTP 429; cobertura total de rotas, contraste AA, foco e links ainda não medida; correções dos arquivos citados reservadas a PRs abertas.

➡ **Próximo passo:** continuar a auditoria por rota e escolher lacuna fora dos arquivos das PRs abertas.

**Decisão do dono:** nenhuma necessária nesta etapa.
