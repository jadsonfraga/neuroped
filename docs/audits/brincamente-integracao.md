# BrincaMente · integração autenticada (sem rollout)

Empilhada no banco/guia e na interface do PR 1969. Não disponibiliza a instalação em produção: a flag BRINCAMENTE_ENABLED permanece ausente/desligada; a migração 0056 deve ser aprovada separadamente. Nenhum usuário, sessão ou banco de produção foi usado na prova.

## Contrato de segurança
- O prontuário usa o mesmo contexto clínico em que aparece o Seguimento. Exige membership ativa com escrita clínica e entitlement vigente. A recepção não ganha acesso a notas; atribuição pela recepção não está implementada quando essa permissão não existe.
- A família usa a credencial já definida pela clínica; o handler verifica Family session, credencial ativa, idade em meses completos calculada do perfil, autorização da atividade e vínculo final no SQL. A flag só encaminha no middleware login/área/saída familiares já implementados e os dois métodos do novo endpoint; não abre os demais métodos/ações. Sem flag, não há novo acesso.
- D1 confirma o registro na mesma transação com recibo de auditoria. A observação é cifrada, e o relato exibido pode ser verificado pela releitura. A mesma chave com o mesmo payload retorna o mesmo ID. Sem telas de nota e sem gravação de escolhas da criança.

## Execução verificável
O workflow dedicado compila Pages com Wrangler 4.168.0, inicia Miniflare com D1 separado, aplica a migração, abre o app no Chromium e cobre três crianças fictícias de duas clínicas. Perda de resposta é injetada só na ponte de transporte do teste, depois da confirmação da escrita real. O teste inspeciona o banco, valida o rótulo do relato no prontuário e produz prints sem pacientes reais.

## Limites de ativação
- Governança LGPD: até integrar e provar exportação íntegra e expurgo/retenção com o executor oficial, o domínio novo consta da lista de cobertura pendente; a exportação não se declara completa com linhas do BrincaMente fora do payload, e as guardas de eliminação recusam cascata silenciosa nesse caso. Isso não é comprovação de exportação ou expurgo final. Manter a flag desligada.
- Não há novo privilégio de recepção. Se a coordenação desejar liberação administrativa, desenhar um fluxo que permita atribuir sem abrir leitura de prontuário; não ampliar papel clínico para isso.
- Reversão de código: flag desligada, revert do PR aprovado. Se a migração já tiver sido aplicada num futuro rollout, manter tabelas/recibos e jamais apagar dados para desfazer código. Validar governança e fazer rollout em decisão distinta.
