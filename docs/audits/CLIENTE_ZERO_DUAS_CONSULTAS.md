# Cliente Zero: da expressão da criança à devolução escolar
Caso inteiramente fictício. Escopo: fluxo privado; sem ativação em produção, dados reais, compartilhamento externo, mudança de papéis ou juízo clínico automático.

1. Na primeira consulta, abrir a prancha JSON exportada pelo Vou Falar! após escolher responder por símbolos. A abertura mostra apenas as categorias e cartões na ordem do arquivo; não carrega histórico, mensagens ou favoritos, não guarda o arquivo e não envia o conteúdo da prancha. Na aprovação explícita, guarda apenas as escolhas e os campos de apoio e interpretação já existentes. Prancha inválida deixa a atual intacta. A ordem dos cartões não é garantia de coordenadas iguais entre dispositivos ou densidades diferentes.
2. No resumo da mesma consulta, o registro de abertura aprovado aparece com as três contribuições separadas. O médico escreve a pergunta observável e transfere apenas pergunta, respondente e prazo. O combinado continua exigindo confirmação explícita; nada é enviado automaticamente.
3. A professora fictícia recebe somente a pergunta e marca que não houve oportunidade. A recepção confirma recebimento administrativo. Em novo login e no segundo atendimento, o médico encontra o mesmo combinado ainda pendente de revisão e o revisa deliberadamente. A segunda abertura infantil não carrega as escolhas da anterior.

## Verificação
- Reproduzido em Chromium na base sem a mudança: a entrada para a prancha familiar não existe.
- Com a mudança: `node tests/e2e/followup-agreements-local.mjs` com o build autenticado, Pages Worker compilado, Miniflare e D1 descartável. Usar `FOLLOWUP_MINIFLARE` e `FOLLOWUP_WORKER` apontando para dependência e Worker locais. Cobriu importação, ordem, JSON recusado sem perder prancha, duas consultas, transferência da pergunta editada, resposta única, prazo expirado, falha/incerteza de envio, recepção sem conteúdo e revisão após novo login.
- `npm run check`, `npm run lint`, `node --import tsx --test tests/unit/child-opening-board.test.ts` e `npm run test:followup`.
- A leitura pelo Dot (PRÉ 90) é separada, sob demanda; não é integração com o app. Não houve piloto humano, tablet físico, entrega real nem prova de exportação LGPD.

## Reversão
Reverter o commit da entrega. Não há migração. Os registros aprovados previamente continuam usando o mesmo contrato de abertura e seguimento.
