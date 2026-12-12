# Plano de virada BoaConsulta → NeuroPed

Revisão: 11/12/2026. Documento de trabalho para a decisão do Dr. Jadson.
Nada aqui foi executado com dado real de paciente, e nenhuma data, critério
ou canal foi decidido em nome do Dr. Jadson: o que depende dele está marcado
como **DECISÃO DO DR. JADSON**, com opções e impacto.

## 1. O que o NeuroPed precisa cobrir no dia da virada

O uso atual do BoaConsulta na clínica, segundo o pedido do Dr. Jadson:
agenda operada só pela recepção, perfil público, cadastro de pacientes,
prontuário e documentos.

| Função | Situação no NeuroPed | Evidência |
|---|---|---|
| Agenda pela recepção (marcar, remarcar, cancelar, confirmar, chegada, falta) | Existe; validação no servidor e trilha de auditoria | `npm run test:operations` |
| Paciente não se autoagenda | Marcação pública fechada por padrão no servidor | PR “Só a recepção marca” (`public-booking-reception-only.test.ts`) |
| Perfil público | Existe; sem horários, com pedido de contato da recepção | e2e `public-booking-page.mjs` |
| Pacientes e prontuário | Existe; arquivar ≠ exclusão LGPD | `patient-birth-date-and-archive.test.ts` |
| Documentos | Emissão só após conferência do Dr. Jadson; sem assinatura automática | testes de documentos/PDF |
| Queda do sistema | Lista do dia imprimível e procedimento escrito | `CONTINGENCIA_RECEPCAO.md` |
| Recuperação da base | Ensaio de backup/restauração em D1 isolado com dados sintéticos | workflow `dr-mechanism-rehearsal.yml` (último sucesso: 08/11/2026) |
| Importação do acervo do BoaConsulta | Cofre cifrado e prévia; **sem promoção** para prontuário ativo | `AUDITORIA_BOACONSULTA_NEUROPED_2026-08-10.md` |

## 2. O que migra — DECISÃO DO DR. JADSON

| Opção | O que entra no NeuroPed | Impacto | Risco |
|---|---|---|---|
| A. Só agenda futura | A recepção lança as consultas marcadas a partir da data da virada | Pouco trabalho; nenhum dado clínico copiado | Histórico fica só no BoaConsulta |
| B. Agenda futura + cadastro dos pacientes ativos | A + cadastro (nome, nascimento, responsável, contato) | Busca e prontuário novos já nascem ligados ao paciente | Exige exportação real validada e regra de duplicidade aprovada |
| C. Prontuário histórico completo | B + evoluções, documentos e anexos | Prontuário único | Maior risco; exige exportação validada campo a campo, autorização expressa e processo seguro |

Recomendação: começar por **A**; fazer **B** depois que uma exportação real
deidentificada for validada campo a campo (critérios na auditoria de
10/08/2026); manter **C** fora da virada, com o BoaConsulta disponível só
para consulta do histórico durante o prazo legal de guarda.

Qualquer opção com dado real exige autorização expressa do Dr. Jadson para
aquela importação e só roda pelo cofre cifrado já existente, nunca por
planilha, e-mail ou conversa.

## 3. Período em paralelo — DECISÃO DO DR. JADSON

- Opção 1 (recomendada): a partir da data da virada, o NeuroPed é a única
  agenda para marcar; o BoaConsulta fica só para consulta do histórico.
  Evita marcação dupla em dois sistemas.
- Opção 2: uma a duas semanas com as duas agendas abertas. Exige conferência
  diária das duas e aumenta o risco de choque de horário.

## 4. Treino da recepção (antes da data da virada)

Cada item feito pela recepção, com dados fictícios, na presença de quem treina:

1. Marcar, remarcar, cancelar e confirmar uma consulta.
2. Registrar chegada, chamar para atendimento, concluir e marcar falta.
3. Atender um pedido de contato da lista de espera e marcar a consulta.
4. Buscar paciente sem criar duplicado.
5. Imprimir a lista do dia e seguir `CONTINGENCIA_RECEPCAO.md` numa queda
   simulada.

## 5. Data da virada — DECISÃO DO DR. JADSON

Pré-requisitos antes de marcar a data: todos os itens do checklist da seção 7
marcados com evidência, treino da seção 4 concluído e ensaio de recuperação
refeito sobre a versão em produção.

## 6. Critério de retorno ao BoaConsulta — DECISÃO DO DR. JADSON

Sugestões para o Dr. Jadson escolher (nenhuma está valendo ainda):

- queda do NeuroPed que impeça atender pela folha impressa;
- perda ou inconsistência de marcação não recuperável em até um dia útil;
- falha de segurança ou de privacidade confirmada.

Como voltar: a recepção volta a marcar no BoaConsulta (que segue contratado
durante o período combinado), lança nele as marcações feitas no NeuroPed a
partir da lista do dia, e o Dr. Jadson registra a data e o motivo.

## 7. Checklist de prontidão (para o Dr. Jadson conferir e assinar)

- [ ] Etapas A–I classificadas como prontas, com evidência de testes e do SHA implantado.
- [ ] Marcação pública fechada em produção (perfil mostra “Marcação somente pela recepção”).
- [ ] Canais públicos do perfil definidos (telefone/WhatsApp oficiais) — DECISÃO DO DR. JADSON.
- [ ] Opção de migração escolhida (seção 2) e, se B ou C, exportação real validada.
- [ ] Período em paralelo escolhido (seção 3).
- [ ] Treino da recepção concluído (seção 4).
- [ ] Ensaio de recuperação refeito sobre a versão em produção.
- [ ] Smoke de exportação LGPD em produção executado pelo Dr. Jadson.
- [ ] Data da virada definida (seção 5).
- [ ] Critério de retorno definido (seção 6).

Conferido por: ______________________ Data: ____/____/______
