# Convite para responder em casa: 48 horas

No prontuário LIVE do paciente, use **Escala para responder em casa**. Selecione o respondente, confira a faixa indicada no catálogo, gere o link e envie manualmente apenas ao respondente autorizado. O link é uma credencial de uso único: qualquer pessoa que o receba pode abrir o questionário, embora ele não exponha o prontuário nem o resultado. Revogue um convite ainda pendente se ele foi encaminhado incorretamente.

- O convite expira no servidor, no máximo 48 horas após a emissão; a tela mostra o prazo real. Clientes antigos que peçam um prazo maior continuam funcionando, mas recebem no máximo 48 horas. Convites já emitidos não são alterados.
- Pais/cuidador: Q-CHAT-10, PSC-17 e ARI (itens atuais em terceira pessoa). Autorrelato: GAD-7 e SMFQ. O catálogo não é ampliado; a faixa etária é informativa e não comprova indicação ou validade clínica.
- Mantém a autorização clínica existente (associação ativa, permissões de escrita, direito de uso, chave configurada e recurso habilitado); a conta proprietária não ganha bypass entre clínicas. Família sem login; consentimento e envio deliberado; respostas cifradas e pendentes de revisão.
- Não envia mensagens automaticamente, não autoriza instrumentos presenciais e não modifica questionários, pontuações ou registros históricos.

## Verificação e reversão

Exercitar `node --import tsx --test tests/unit/remote-scale-response.test.ts tests/unit/clinic-feature-flags.test.ts tests/unit/saas-remote-scale-static.test.mjs`, check, lint e build. Executar `node tests/e2e/fixtures/run-remote-scales-local.mjs` e a variante `--remote-confirmation` com Worker compilado local, Miniflare/D1, Chromium e dados fictícios. Os testes não usam o ambiente de produção.

Reversão: reverter o commit completo e republicar cliente e Worker juntos pelo fluxo normal de revisão. Nenhuma migração é necessária; os registros existentes e os prazos já gravados permanecem válidos segundo o status e o prazo de cada convite.

### Acesso integral após o envio

A aba **Convites recentes** apresenta cada pergunta e a opção marcada, em ordem, na ficha do paciente convidado. As respostas continuam disponíveis depois de recarregar a página e depois de marcar a resposta como revisada. Fechar o formulário sem enviar não gera resposta.

A jornada de navegador compara todos os pares pergunta/resposta, com opções variadas, antes e depois da releitura do servidor. Execute a mesma jornada com `NP_REMOTE_FAMILY_SCALE=q-chat-10`, `psc17` e `ari` em bancos sintéticos separados (10, 17 e 6 itens).
