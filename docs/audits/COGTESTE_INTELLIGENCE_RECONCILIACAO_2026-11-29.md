# Cogteste — preservar o resumo clínico LIVE após a integração

Base: main `d0642af3b3d69a1326bd2290216b26e02136f264` (árvore `6f48a0ecd08fa17b051256e172847deddd2e4257`).

## Falha reproduzida e correção

Uma sequência legítima de 25 salvamentos/revisões volumosos, cada um aceito pelo evento LIVE e inferior ao limite de 100.000 bytes, deixa a leitura integral acima de 2 MB. Antes, a mesma ficha retornava o resumo normalmente (200); após os salvamentos, o resumo retornava 503 `INTELLIGENCE_UNAVAILABLE`, inclusive para desfechos independentes da escola. Não se observou perda dos eventos clínicos na fonte.

O endpoint derivado da inteligência agora retira apenas o snapshot aninhado `cognitiveLab` de observações antes de materializar a linha do tempo. Preserva o resumo que já entrou como dado da observação, fonte, autor do lançamento, datas, tipo, escopo e total de eventos. O limite de 2 MB, o teto de 500 eventos, a aferição de cobertura e a validação canônica não mudam. A origem continua com o snapshot inteiro cifrado e é a única autoridade para retomada/revisão. Esta alteração não altera a gravação, as permissões, os diários, a interpretação clínica ou a inclusão em laudos. Não houve produção, migração nem uso de dados reais.

## Evidência e reversão

`node --import tsx --test tests/unit/cognitive-intelligence-volume.test.ts` usa os handlers reais Pages, middleware, associação clínica, autor autenticado e SQLite isolado. Verifica os 25 snapshots aceitos (25 × 80.195–80.196 bytes), reenvio da última revisão sem duplicação, fonte original íntegra acima de 2 MB, 200 e `no-store` no resumo, observação sem o detalhe de Cogteste, mesmo delta escolar e mesmos alertas, mesmo retorno do Diário Escolar anterior, e recusa do motor em caso de entrada não projetada acima de 2 MB. O teste integra `npm run test:cognitive`; não afrouxa a proteção. Reverter somente a correção restaura o comportamento anterior sem afetar os dados, mas reintroduz o 503 em históricos cujo volume ultrapassa o limite. Sem modificação de API externa ou emissão.

Outras questões deliberadamente separadas: abertura do Cogteste sob demanda, distinção na navegação entre o roteiro avulso dos 12–23 meses e a sessão persistente, e eventual agrupamento visual das revisões por sessão no cockpit. Essas decisões não são migração nem equivalência clínica entre instrumentos.
