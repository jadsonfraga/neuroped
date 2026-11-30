# Seleção de documentos no Portal da Família
Base: 1852a373e1b178d9b0c0130482786a934fb23483.

O Portal consulta uma lista própria e limitada de documentos publicados, visíveis à família e com texto exportável. O filtro clínico precede a paginação, com continuação estável por data de atualização e ID; um lote sem texto não é apresentado como ausência definitiva se houver outra página. O seletor recebe apenas metadados. Não muda a listagem geral, permissões, contrato público, consentimento, PDF, armazenamento, forma de entrega ou histórico de links.

O novo painel informa a versão que o profissional selecionou. O servidor confere novamente a versão e as regras de elegibilidade; se o documento mudou, o painel desmarca a revisão e pede nova seleção. Chamadas antigas sem seleção versionada mantêm o contrato anterior. Se o cancelamento não for confirmado, o painel permite consultar novamente o histórico sem repetir o cancelamento e esconde o rascunho daquele link na sessão.

Verificação: `npm run test:portal-familia` e `npm run test:e2e:portal-familia` (a segunda usa respostas controladas para a apresentação de falha). Para verificar o backend D1 de ponta a ponta, compile o frontend e o Worker com os comandos de release; execute `node tests/e2e/fixtures/run-live-scale-save-retry.mjs --portal-picker` com `SCALE_RETRY_WORKER` e `SCALE_RETRY_MINIFLARE` locais e um Chromium instalado. A fixture descarta banco, usuários, prontuários, documentos e links sintéticos; nenhum tráfego é enviado a famílias. Cobre documento mais antigo que 200 notas privadas, consentimento e cancelamento entre metadados e aceite. O cancelamento bloqueia novos acessos; não retira conteúdo previamente exibido.

Rollback: reverter somente o commit deste lote. Não há migração nem ativação de provedor; links criados não mudam de estado por causa de rollback.
