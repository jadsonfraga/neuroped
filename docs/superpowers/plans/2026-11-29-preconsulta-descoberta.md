# Pré-consulta: O que ainda preciso descobrir?

A ficha do Resumo pré-consulta mostra um trecho original recente da família e um da escola, quando disponíveis no conjunto de eventos já lido pela tela. Os registros preservam fonte, data e campo literal. Relato de formulário remoto só entra se foi aceito no prontuário, continua ativo, pertence a uma versão suportada, e a origem estruturada coincide com o tipo de respondente. Um registro `reported` devidamente atribuído é rotulado como trecho do prontuário, nunca como observação do médico nem transcrição da fala. Um campo chamado “Escolar” por si só não prova quem informou.

A pergunta inicial vem de um modelo observável: atividade, comportamento e ajuda necessária. O app não afirma que os relatos sejam contraditórios ou sobre o mesmo comportamento. Com uma só fonte, identifica qual falta e usa uma pergunta de verificação daquele relato. Sem nenhuma fonte, não sugere uma pergunta específica; o médico pode escrevê-la manualmente. Não lê PDFs/Drive, anexos, formulários pendentes/rejeitados, trechos livres sem atribuição nem outras fontes que não vieram no lote de eventos desta tela.

O médico pode editar, descartar, restaurar a sugestão ou copiar apenas a pergunta. O conteúdo não entra no antigo “Copiar resumo” ou em exportação, não é salvo em storage e não grava no prontuário. A chave de workspace separa paciente, conta, clínica e modo já no primeiro render; a troca desmonta as âncoras e o rascunho, e respostas atrasadas são ignoradas.

O incremento é útil sozinho. Ainda não transfere para um combinado persistido/verificado: até uma entrega combinada com o fluxo de Combinados, o único meio de reaproveitar a pergunta deste painel é a cópia deliberada.

## Verificação

- `npm run test:resumo-pre-consulta` verifica fontes, reprodução literal, ausência/incompatibilidade de fonte e preservação do restante do resumo.
- `npm run build:client` e `npm run test:e2e:resumo-pre-consulta` com Chromium de teste e dados 100% fictícios verificam leitura do resumo, edição, cópia, descarte e troca de paciente enquanto o próximo carregamento está pendente. Não houve uso de dados clínicos, IA externa nem requisição de escrita clínica.

Reversão: reverter o commit do painel e da sua preparação de dados. Nenhuma API, migração, contrato de fechamento ou configuração de produção foi alterada.
