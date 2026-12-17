# Plano de virada BoaConsulta → NeuroPed

Revisão: 12/12/2026 (14:24 -03). Documento de trabalho para a decisão do
Dr. Jadson. Nada aqui foi executado com dado real de paciente, e nenhuma
data, critério ou canal foi decidido em nome do Dr. Jadson: o que depende
dele está marcado como **DECISÃO DO DR. JADSON**, com opções e impacto.

**Estado em 12/12/2026: virada da agenda NO-GO · aposentadoria do
BoaConsulta NO-GO.** São duas decisões independentes: o GO da agenda não
autoriza aposentar nem cancelar o BoaConsulta.

## 1. Regras já decididas (não reabrir sem ordem expressa)

- Paciente não se autoagenda em nenhum canal. Público só deixa pedido de
  contato / lista de espera, **sem reserva de horário**; só a recepção
  autenticada converte pedido em consulta. Nenhuma flag habilita
  autoagendamento.
- Durante o paralelo, o **BoaConsulta é a fonte oficial** e o NeuroPed é
  conferência. Um horário, um sistema, um aviso: nenhuma família recebe
  dois avisos nem dois horários.
- Retorno nunca apaga, move ou reescreve prontuário em nenhum sistema;
  registros da janela ficam preservados e marcados como não oficiais.
- EEG, vídeo-EEG e Nesplora são serviços abandonados: não anunciar, não
  migrar como serviço.
- Receita eletrônica Mevo integrada só conta como substituta após
  parceria/homologação e receita de teste autorizada pelo Dr. Jadson
  validada e dispensada em farmácia de verdade. Camada atrás de flag
  desligada não emite receita.
- Economia de R$ 160/mês só existe após aposentadoria aprovada, menos
  integração Mevo, domínio, certificado e Play quando existirem, sem
  preço inventado. Antes disso, economia é R$ 0.

## 2. O que migra — DECISÃO DO DR. JADSON

| Opção | O que entra no NeuroPed | Impacto | Risco |
|---|---|---|---|
| A. Só agenda futura | Consultas marcadas a partir da data da virada, conferidas por conciliação simulada sem escrita | Pouco trabalho; nenhum dado clínico copiado | Histórico fica só no BoaConsulta |
| B. Agenda futura + cadastro dos pacientes ativos | A + cadastro (nome, nascimento, responsável, contato) | Busca e prontuário novos já nascem ligados ao paciente | Exige exportação real autorizada e regra de duplicidade aprovada |
| C. Prontuário histórico completo | B + evoluções, documentos e anexos | Prontuário único | Maior risco; fora da virada, exige validação campo a campo e autorização expressa |

Recomendação: começar por **A** na virada; **B** só depois de conciliação
sobre exportação real autorizada; **C** fora da virada, com destino do
histórico/anexos e prazo de retenção definidos por escrito antes de
qualquer aposentadoria. Vínculo só por ID comprovado — nome ou telefone
nunca juntam registros; anexo ausente é indisponível, nunca migrado;
prescrição histórica não é medicação em uso.

## 3. Paralelo e treinamento (antes da virada)

1. Publicação provada pelo mesmo SHA servido + smoke público, com
   autoagendamento fechado e contato/lista sem reserva.
2. Conciliação da agenda futura simulada (sem escrita) sobre exportação
   autorizada; divergências com dono e encerramento.
3. Recepção treinada com dados fictícios: marcar, remarcar, cancelar,
   confirmar, chegada, falta, converter pedido de contato, buscar sem
   duplicar, imprimir lista do dia e seguir a contingência em queda
   simulada (queda → papel → retorno → lançamento sem duplicar).
4. **Cinco dias úteis em paralelo** com BoaConsulta oficial, abertura e
   fechamento conferidos e assinados, divergência registrada com dono.
5. Avisos às famílias homologados com provedor e destinatário de teste
   autorizados, ou contingência manual aprovada e ensaiada.
6. Procedimento de retorno ensaiado uma vez com a recepção.

## 4. GO / NO-GO da virada da agenda — DECISÃO DO DR. JADSON

GO somente se todos forem verdadeiros:

- [ ] Mesmo SHA publicado e provado + smoke público.
- [ ] Autoagendamento fechado; contato/lista de espera sem reserva.
- [ ] 5 dias úteis de paralelo completos, abertura/fechamento assinados.
- [ ] Zero agendamento perdido ou duplicado; zero divergência sem
      explicação; nenhum erro de associação de paciente; nenhuma família
      com dois avisos ou dois horários.
- [ ] Recepção declara por escrito que opera a rotina sem ajuda.
- [ ] Avisos funcionando ou contingência manual aprovada.
- [ ] Retorno ensaiado e procedimento impresso conhecido pela recepção.

Qualquer falha = NO-GO: BoaConsulta segue oficial, motivo registrado,
causa corrigida e contagem dos 5 dias reiniciada.

## 5. Retorno

Quem decide é o Dr. Jadson; a recepção executa e registra. Parar novas
marcações no NeuroPed, declarar o BoaConsulta fonte oficial com data/hora,
reconciliar a janela pós-corte com duas pessoas antes de avisar qualquer
família, avisar cada família uma única vez com o horário final, preservar
registros marcados como não oficiais e registrar o episódio. Nova
tentativa só após corrigir a causa e repetir o paralelo de 5 dias.

## 6. Aposentadoria do BoaConsulta — decisão expressa e separada

Só após: virada estável; receita Mevo integrada validada em farmácia em
teste autorizado; histórico, anexos e recuperação de produção com destino
comprovado (restore sintético não prova produção); presença pública
substituta publicada e correta; financeiro/recibos, relatórios e avisos
hoje no BoaConsulta confirmados com a recepção e com destino; retenção
legal do acervo definida por escrito. Cancelar a assinatura é ato do
Dr. Jadson, nunca consequência automática do GO da agenda.

Conferido por: ______________________ Data: ____/____/______
