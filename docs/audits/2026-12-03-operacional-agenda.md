# Auditoria operacional do NeuroPed: primeiro lote, Agenda

Base auditada: `0fa4b4bd5fa700b326df440f6e3ad2b6ac43c096`. Tudo com dados sintéticos. Este PR é atômico: altera somente o cliente da Agenda pública, a passagem opcional de `AbortSignal` e os testes desse fluxo. Não muda a disponibilidade do servidor, cobrança, permissões ou envio.

## Problemas reproduzidos e correções

- A Agenda tratava busca não iniciada, lista vazia e falha como um array vazio. Além disso, uma consulta atrasada podia repor horários da data anterior. O teste de troca de data falhou antes da correção. Agora data/serviço invalidam a seleção e cancelam a leitura antiga, e apenas um resultado atual e válido permite solicitar ou remarcar.
- Uma falha transitória de perfil deixava a família sem botão para tentar de novo. O teste com 503 falhou antes porque o botão não existia. Agora o perfil pode ser consultado novamente sem recarregar, leituras têm prazo e respostas estruturalmente incompletas não são confundidas com falta de horários.

## Evidência e limites

- Chromium com API sintética: perfil 503 e nova tentativa, mudança de data durante leitura, resposta incompleta, erro, lista vazia, ausência de POST na consulta, solicitação e remarcação simuladas, teste axe do fluxo existente.
- Chromium com Pages Functions e D1 descartável: regressão independente da Agenda interna, perda de confirmação após gravação e reconciliação sem nova solicitação. Não é prova de D1 pela página pública.
- `test:operations`: contratos e regressões do backend, incluindo delimitação do catálogo e disponibilidade pública por clínica. Não foram usados dados do consultório.
- Prontuário, Portal da Família, Exame, Escalas e Filtro: as provas já registradas e as suítes automatizadas não equivalem à homologação de cada tela e integração. O download .ics do Portal e a alteração de armazenamento da CAA ficam fora deste PR, pois ainda faltam verificações distintas. Laudos, prescrição, LGPD comercial, billing e envios não foram habilitados nem homologados neste lote.
- Reversão: reverter os commits do PR. Nenhuma migração.
