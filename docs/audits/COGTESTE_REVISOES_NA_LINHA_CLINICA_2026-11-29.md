# Cogteste: revisões não deslocam os demais itens da linha clínica recente

Base: `d0642af3` (#1458). A prévia de seis itens aplicava o limite a eventos ativos individuais. Sete revisões da mesma sessão podiam esconder uma consulta, medicação ou outro registro mais antigo da prévia, embora os dados continuassem no prontuário.

A mudança seleciona a maior revisão ativa do mesmo Cogteste para a prévia, quando identificação da sessão e vínculo do encontro são compatíveis. Sessões distintas e achados com alerta continuam separados. A seleção e os contadores de Segurança, o restante da ficha, a consulta da API, a ordem cronológica da prévia e a fonte íntegra não mudam.

O teste `node --import tsx --test tests/unit/clinical-events-source.test.ts` falhou na base incluindo revisões repetidas e omitindo consulta e medicação. Depois, a suíte `test:patient-safety`, tipos, lint focal e build autenticado passaram. Em Chromium/Pages/D1 local, o cenário sintético persistiu sete revisões de uma sessão, reabriu a ficha e conferiu uma linha Cogteste junto à consulta anterior, com as sete revisões ainda no banco.

Reverter o PR retorna exclusivamente à apresentação anterior; não há migração ou alteração do histórico. A prévia continua limitada aos eventos disponíveis na leitura; não equivale ao prontuário completo.
