# Integridade da revisão Amanda — P0

Base auditada: `17b2af1eeed2fa2cf059e5ba64f5be589d694d6d`. Base original: `f6d3b2a9820eb2b43aa43b4a2fcb6edc42bcc71b`. Integração na `main` `a482eb94bdde789d063702ece32178c78ff9260c`, branch `fix/amanda-review-integrity-current`.

O HEAD já contém a preservação em memória da seleção e da edição da prévia entre revisão e roteiro (`9a920dcb`); os testes Chromium exercitam retorno, mudança da fonte, perda da elegibilidade, cancelamento da troca de contexto e descarte. Esta entrega corrige a conciliação explícita do momento da resposta com o apoio, a elegibilidade separada da reapresentação completa e a descrição neutra da observação parcial após interrupção, recusa ou barreira.

## Fora do P0 — encaminhar à revisão médica

- Validar uma ilustração inequívoca para a cena de 4 anos antes de alterar o estímulo clínico.
- Avaliar um modo de observação sem estrelas por toque, preservando o progresso lúdico do roteiro. Não alterar nesta entrega a regra visual existente.

## Rollback

Reverter o commit desta branch com `git revert <SHA_DO_COMMIT>` após revisão do diff. Não mesclar os rascunhos #1579/#1586 como parte deste P0.
