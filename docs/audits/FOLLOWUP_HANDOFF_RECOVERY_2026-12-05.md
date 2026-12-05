# Combinados: recuperação segura da transferência temporária

Base 84f38b0 (#1588). A branch não altera o fluxo de recuperação da nota de Consulta de hoje, os gates do servidor, rate limit por IP/KV ou o banco.

- Separar transporte e estados recuperáveis de leitura negada, erro de integridade ou erro desconhecido; resultado definitivo de uma das leituras paralelas tem precedência. Somente após o paciente correto e todas as páginas válidas dos eventos carregarem pode ocorrer consumo. O servidor continua sendo autoridade de autorização.
- Conferir usuário, clínica ativa, paciente, consulta (inclusive null), geração da sessão e autorização local de escrita. Mudança de conta e troca de clínica eliminam a transferência também fora do painel. Perda de permissão retira o formulário com o rascunho anterior. IDs ou campos de conteúdo não são mostrados nos avisos.
- TTL absoluto de 60 segundos contado do preparo. Retry-After é respeitado sem renovar retenção, sem retriar automaticamente e sem alterar o middleware. Cabeçalho ausente ou inválido usa espera de um minuto. Se a espera ultrapassar o TTL, a leitura ainda pode ser tentada, mas o rascunho não volta.
- Nenhuma gravação ou compartilhamento automático. Não há nova persistência, migração, log de conteúdo, envio externo ou mudança de configuração de produção.
- Teste funcional RED: API sintética devolve 503 inicial, a leitura se recupera e a pergunta fica vazia. No patch, o teste exige pergunta, destinatário e prazo intactos e confirmação desmarcada. Há cenários adicionais com segunda página, 429 e expiração, erro definitivo e reload. 429 injetado no browser testa a interface, não valida distribuição de tráfego por IP/KV.
- Reversão: reverta somente os commits do patch de Combinados, nunca o merge de #1588. Não há dados ou migração a reverter.
