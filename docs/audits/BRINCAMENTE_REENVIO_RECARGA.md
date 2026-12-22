# Reenvio após perda da confirmação no BrincaMente

Relacionado a #1995 e #1996. Base 9543607802de. Sem publicação.

O Worker já deduplicava por clientRequestId. O identificador em memória
desaparecia com a recarga. No teste integrado anterior a nova tentativa
ocorria na mesma página. Com a resposta perdida depois do commit e a
repetição do mesmo relato após recarga, o D1 registrou duas linhas.

A aba conserva apenas um UUID por impressão SHA-256 da sessão e dos campos
até a confirmação. Uma confirmação libera o próximo registro legítimo.
A proteção não abrange outra sessão, aba independente ou alteração do texto.

## Reprodução

Seguir o job browser-d1 de .github/workflows/brincamente-integracao.yml.
Execução local com Node 24, Chromium, Wrangler 4.176.1 e D1 descartável.
Na base, o teste existente passou (0). Ao acrescentar recarga, 2 !== 1
(exit 1). Com a correção, node --import tsx tests/e2e/brincamente-live.mjs
passou (0), inclusive a perda antes da recarga, a repetição, o conteúdo
cifrado e a remoção do identificador pendente. A equipe pesquisou A, abriu
o prontuário e releu a mesma resposta após nova consulta. B não recebeu
o relato. Recepção sem leitura. npm run check passou (0).

Rollback por reversão do commit, sem migrações ou mudança de configuração.
Reverter reintroduz o risco de duplicidade na recarga.
