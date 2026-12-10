# Portal da Família: foco depois de abrir o conteúdo

Na base `070171a`, confirmar pelo teclado ocultava o botão e deixava o foco sem um destino no conteúdo. Ao concluir com sucesso, o título "Conteúdo preparado pelo seu médico" passa a receber o foco programático (sem virar uma parada extra de Tab). A mudança não altera o envio do consentimento nem a contagem de aberturas.

## Verificação sintética

Com o build autenticado, Pages Functions compilado e D1 local descartável, o cenário `node tests/e2e/fixtures/run-remote-scales-local.mjs --portal-picker` falhou antes da correção na asserção de foco e passou com a correção. Chromium em 320 px, autorização com Espaço, Tab e Enter, título recebe foco, sem rolagem horizontal, sem leitura antes da autorização. Mantidas as provas de contagem, cancelamento e ausência de tráfego externo. O harness recebe exclusivamente o bundle e o Miniflare locais por `SCALE_RETRY_WORKER` e `SCALE_RETRY_MINIFLARE`.

Verificações complementares: tipos, lint, 18 testes unitários/estáticos do portal, SQL em SQLite e `git diff --check`. Leitor de tela, dispositivo físico e produção não foram testados.

Rollback: reverter o commit da correção; sem migração e sem mudança de dados.
