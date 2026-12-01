# Combinados pós-consulta · candidato isolado

O fechamento da ficha LIVE no Prontuário oferece uma pergunta objetiva (até 600 caracteres), um responsável ou professor indicado e prazo de até 30 dias. É possível registrar sem saldo de agenda; se a ficha foi aberta da Agenda, a API exige atendimento em curso ou concluído, da clínica, do paciente e do profissional da sessão. A confirmação do destinatário é explícita e rearmada ao editar pergunta, pessoa ou prazo.

## Limites

- A aplicação não envia nada. A clínica pode compartilhar o link e o código de uso único por canais separados que já utiliza com uma pessoa autorizada. A cópia, o envio manual declarado, falha conhecida e incerteza são estados diferentes. Não existe reenvio automático. Em caso de incerteza, conferir antes de enviar novamente. Se precisar trocar o link, uma ação explícita invalida o anterior.
- Link + código autorizam exclusivamente a pergunta daquele combinado. A página não informa nome da criança, telefone, laudo, diagnóstico, outros encaminhamentos ou prontuário. O médico deve revisar a pergunta antes de incluir qualquer dado; a instrução para escola pede só a observação estritamente necessária. Não há verificação federada de identidade de escola: papel é declarado pelo convite, nome/vínculo são autodeclarados. O código separado não é autenticação institucional nem substitui conferência do destinatário.
- Recepção vinculada ao profissional vê apenas código operacional e data, sem pergunta nem resposta. Confirmar recebimento nunca grava orientação, altera o estado clínico nem encerra revisão. Médico da ficha vê pergunta, resposta literal (inclusive “não houve oportunidade”), fonte declarada, data e orientação que registrou.
- Estado persiste D1 por clínica/paciente/profissional e a escrita pública é atômica. Só existe uma resposta. Texto cifrado, sem prova de acesso em texto claro, sem autoconduta, sem canal para urgências, sem publicação de laudos.
- Rascunho externo pode preencher a interface em memória na composição com Pré-consulta; esta branch não importa nem persiste o rascunho externo. É independente da Checagem de Entendimento.

## Execução sem produção

- Migration `0046_followup_agreements.sql` e `FOLLOWUP_AGREEMENTS_ENABLED=true` são requisitos para teste. Nenhuma migração/binding/flag de produção foi alterada. Não usar com registros reais.
- **Bloqueio de ativação clínica:** integrar no export/retention/purge existentes e testar em D1 combinado. A proteção por FK impede eliminação silenciosa do registro clínico pela exclusão do paciente; não afirma portabilidade e descarte concluídos. Não ampliar privilégios do export para responder diretamente ao titular fora do processo já autorizado.
- Reversão: desligar a flag e voltar o código; não apagar, publicar nem retroceder a migração com dados. A autorização de implantação continua separada.
- Testes: `node --import tsx tests/unit/followup-agreements.test.ts`, `npm run check`, `VITE_AUTH_MODE=remote VITE_API_URL="" npm run build:client`. O harness `tests/e2e/followup-agreements-local.mjs` exige `FOLLOWUP_MINIFLARE` e `FOLLOWUP_WORKER` apontando ao bundle local de Pages; usa Chromium contra D1 isolado e bloqueia domínios externos.
- A chave estrangeira composta depende do índice `ux_live_patients_clinic_patient_scope`. As fixtures de persistência clínica, escalas remotas e agenda pública recriam esse índice antes de importar os registros sintéticos. Com a 0046 presente, passaram os fluxos de abertura da consulta, confirmação de escalas remotas, reserva pública e Combinados em Chromium e D1 local.
