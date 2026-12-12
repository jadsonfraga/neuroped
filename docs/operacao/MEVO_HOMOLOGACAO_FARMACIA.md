# Mevo — checklist de homologação e validação em farmácia

Estado em 2026-12-12: solicitação de integração enviada à Mevo em
12/12/2026 às 11:04 (America/Recife), aguardando resposta. Sem parceria,
credencial ou sandbox, a flag `mevo_prescription` permanece **desligada**
e nenhuma receita real sai do NeuroPed. Este checklist não autoriza
contrato, custo, emissão real nem assinatura pelo Dr. Jadson — cada item
marcado **[Dr.]** é decisão/ato dele.

## 1. Resposta da Mevo (bloqueio externo atual)

- [ ] Modelo comercial por escrito: custo de integração e mensalidade da
  clínica/PEP (não presumir gratuidade do consultório particular).
- [ ] Documentação técnica oficial (API/SDK/iframe), ambiente de
  homologação e credenciais de teste.
- [ ] Tipos cobertos no contrato: simples, antimicrobiano/retenção,
  Controle Especial e Notificações A/B1/B2/Especial; exigências de
  autorização da Vigilância local e numeração SNCR (RDC 1.000/2025).
- [ ] Regras de cancelamento, expiração, reuso (receita dispensada não
  reutilizável) e retorno de status ao prontuário (quem/quando).
- [ ] **[Dr.]** Aprovar contrato e custo antes de qualquer assinatura.

## 2. Homologação com dados sintéticos (antes de ligar a flag)

- [ ] Emitir prescrição sintética de cada tipo contratado; conferir
  vínculo clínica/paciente/atendimento/prescritor no registro.
- [ ] Idempotência: repetir o envio do mesmo rascunho não duplica emissão;
  reutilizar o identificador com conteúdo diferente é recusado
  (`PRESCRIPTION_DRAFT_CONFLICT`, coberto em
  `tests/unit/mevo-prescription.test.ts`).
- [ ] Notificação sem numeração SNCR do provedor é bloqueada, nunca
  emitida com número inventado (`PRESCRIPTION_SNCR_UNAVAILABLE`).
- [ ] Erro do provedor não grava emissão parcial; retentativa usa o mesmo
  rascunho sem duplicar.
- [ ] Cancelamento antes da dispensação; dispensada não cancela.
- [ ] Status (emitida/dispensada/cancelada) volta ao prontuário com
  quem/quando; log sem dado clínico desnecessário.
- [ ] Certificado ICP-Brasil do Dr. Jadson assina no fluxo do provedor;
  nenhuma assinatura automática pelo sistema.

## 3. Validação em farmácia de verdade (aceite final da etapa E)

- [ ] **[Dr.]** Autorizar uma receita de teste real, com medicamento e
  farmácia escolhidos por ele.
- [ ] Família/paciente de teste apresenta link/QR; farmácia valida e
  dispensa pelo portal do dispensador.
- [ ] Segunda apresentação do mesmo link/QR é recusada (sem reuso).
- [ ] Evidência arquivada: data/hora, farmácia, status retornado ao
  prontuário, sem expor dado clínico além do necessário.
- [ ] Só depois disso ligar `mevo_prescription` para a clínica e
  reclassificar a etapa E como PRONTA.

## 4. O que continua proibido até o aceite

- Emitir receita real pelo NeuroPed, assinar pelo médico, inventar
  numeração SNCR, aceitar preço/termo em nome do Dr. Jadson ou declarar
  "receita aceita em farmácia" sem a evidência do item 3.
- Aposentar o BoaConsulta por causa da receita: aposentadoria segue
  NO-GO enquanto o item 3 não estiver provado (ver
  `docs/audits/BLOCKED_EXTERNAL_MEVO_INTEGRACAO_2026-12-12.md`).
