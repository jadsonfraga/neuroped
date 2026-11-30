# NeuroPed: primeira palavra da criança na consulta

Base local `2a20a803`. O painel fica acima das abas do Prontuário LIVE quando a consulta está vinculada pela Agenda. Usa o catálogo original do Vou Falar!, nas mesmas posições para as palavras essenciais e com a ordem das categorias preservada. Modos: fala, gesto de apontar, seleção de símbolos e passar. Passar não é tratado como ausência de queixa. Não há gravação, pontuação, classificação ou encaminhamento automático.

Expressão da criança, apoio observado (com fonte selecionada se anotado) e interpretação do acompanhante são separados na revisão e na persistência. Somente a aprovação explícita incorpora um evento descritivo, cifrado e auditado no domínio LIVE. O backend confirma permissão clínica e consulta do profissional na clínica e paciente corretos. Uma resposta incerta pode ser confirmada repetindo a mesma revisão, sem duplicar a gravação.

## Como reproduzir

1. `VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false VITE_API_URL= VITE_ZONE=full npm run build:client`
2. Compile o Worker local com `wrangler pages functions build --outdir <pasta-local>`.
3. Defina `SCALE_RETRY_WORKER`, `SCALE_RETRY_MINIFLARE` e o Chromium (`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`).
4. `node --import tsx tests/e2e/fixtures/run-live-scale-save-retry.mjs --child-opening`
5. `node --import tsx --test tests/unit/child-encounter-opening.test.ts tests/unit/clinical-core-contract.test.ts`

A jornada usa pacientes, profissionais, recepção, agenda e chaves sintéticos. Confere quatro modalidades, ordem do núcleo do Vou Falar!, revisão sem POST prematuro, perda do corpo depois do 201, retomada manual sem duplicação, registro cifrado no D1, bloqueio de outro paciente e da recepção, isolamento de outra consulta do mesmo paciente e releitura após autenticação em outro navegador. Nenhum site externo é necessário.

Limites: não altera a prancha avulsa, nem exporta esta abertura como PDF. Sem consulta vinculada, o painel orienta a abrir pela Agenda e não grava sem vínculo. A incorporação é única por consulta; a edição de uma abertura já incorporada não faz parte desta entrega. Foram usadas apenas permissões clínicas e infraestrutura sintética; não houve uso com pacientes, validação em Safari/iOS nativo ou publicação.
