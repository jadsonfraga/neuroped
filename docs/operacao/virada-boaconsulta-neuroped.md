# Virada BoaConsulta → NeuroPed — checklist operacional

Etapa J. Documento de operação da recepção e da virada de sistema.
Sem dado real de paciente, sem honorário, sem alteração de perfil público.
Complementa, sem duplicar:

- `docs/AUDITORIA_BOACONSULTA_NEUROPED_2026-08-10.md` — bridge/importação e seus limites;
- `docs/D1_DISASTER_RECOVERY_RUNBOOK.md` — restauração D1 e rehearsal;
- `docs/dataroom/BACKUP_RESTORE.md` — o que a prova sintética de restore cobre e o que não cobre;
- contingência e lista do dia (PR #1668) e agendamento só pela recepção (PR #1670).

## Princípios inegociáveis

1. **Paciente não se autoagenda.** Nenhuma etapa desta virada abre agenda
   pública, horário publicado ou marcação sem a recepção. Se qualquer tela
   oferecer autoagendamento, parar e registrar antes de seguir.
2. **Treino e prova só com dado sintético.** Nenhum prontuário real é aberto
   para treinamento, teste ou demonstração.
3. **Nada é apagado na virada.** BoaConsulta permanece como histórico de
   consulta até decisão expressa posterior; virada não é exclusão.
4. **Um sistema manda por vez.** Durante o paralelo, cada tipo de registro
   tem uma fonte oficial declarada (tabela da fase 2); divergência se
   reconcilia no dia, nunca "depois".
5. **Retorno é decisão, não fracasso.** Os critérios de retorno da fase 5
   são combinados antes; atingido um critério, volta-se sem discussão no
   calor do dia e registra-se o motivo.

## Fase 0 — Pré-condições (antes de marcar data)

- [ ] Backup/restauração: prova sintética executada e registrada
      (`python3 scripts/value_restore_verifier.py` e
      `python3 tests/unit/value-restore.test.py` verdes) e limites lidos em
      `docs/dataroom/BACKUP_RESTORE.md` — prova sintética **não** é prova de
      recuperação de produção.
- [ ] Documento clínico: reimpressão idêntica e hash verificável provados
      (`node tests/unit/renderizador-reimpressao.test.mjs` verde); manifesto
      com SHA-256 guardado junto de cada documento definitivo emitido.
- [ ] Lista do dia/contingência impressa e testada com dado sintético
      (procedimento da PR #1668): a recepção sabe operar um dia inteiro sem
      sistema a partir da lista.
- [ ] Acessos da recepção criados com papel mínimo necessário; nenhum acesso
      compartilhado; senha individual confirmada por pessoa.
- [ ] Canal único de dúvidas definido (quem responde, em quanto tempo) e
      registro de incidentes da virada aberto (data, hora, tela, o que
      aconteceu, contorno usado — sem dado clínico no registro).
- [ ] Data da virada fora de semana de retorno concentrado/feriado, com o
      médico presente no primeiro dia.

## Fase 1 — Treinamento da recepção (antes do paralelo)

Treino por tarefa, sempre com paciente sintético, cada pessoa executando —
não só assistindo. Item só é marcado quando a pessoa faz sozinha, sem ajuda,
duas vezes seguidas.

- [ ] Localizar paciente sintético e confirmar identidade antes de qualquer
      registro (nome + data de nascimento conferidos em voz alta).
- [ ] Agendar, remarcar e cancelar pela recepção; confirmar que nenhuma
      dessas ações depende de link enviado ao paciente.
- [ ] Registrar chegada, falta e encaixe autorizado; saber o que **não**
      pode prometer à família (horário, retorno, documento) sem o médico.
- [ ] Emitir/imprimir documento já aprovado e conferir: paciente certo na
      capa e no rodapé, status (rascunho × definitiva), assinatura presente
      só na definitiva; reimprimir e conferir que sai idêntico.
- [ ] Reconhecer rascunho ("RASCUNHO · NÃO LIBERADO") e nunca entregá-lo
      como documento final.
- [ ] Operar a lista do dia em papel (contingência) e depois lançar o que
      foi feito, sem duplicar registro.
- [ ] Saber o que fazer se o sistema cair no meio do atendimento: parar,
      anotar em papel com hora, avisar o canal de dúvidas, não improvisar
      em outro sistema.
- [ ] Sigilo: tela bloqueada ao sair, nenhum dado de paciente em conversa
      pessoal, foto ou planilha fora do sistema.

Evidência da fase: lista de presença por pessoa × tarefa, com data e quem
validou. Quem não completou não opera sozinho na virada.

## Fase 2 — Paralelo (dual-run), mínimo de 5 dias úteis

Fonte oficial por registro durante o paralelo — preencher antes de começar
e não mudar no meio sem registrar:

| Registro | Fonte oficial no paralelo | Conferência |
| --- | --- | --- |
| Agenda do dia | _preencher_ | recepção, início e fim do dia |
| Cadastro novo | _preencher_ | médico ou recepção sênior |
| Documento emitido | NeuroPed (manifesto + hash) | quem emitiu |
| Histórico antigo | BoaConsulta (só leitura) | — |

- [ ] Todo dia, no fechamento: agenda de amanhã conferida nos dois sistemas,
      divergência anotada e corrigida na fonte oficial, com responsável.
- [ ] Todo cadastro novo conferido contra duplicidade antes de salvar
      (mesma criança não vira dois prontuários).
- [ ] Nenhum documento definitivo emitido fora do fluxo aprovado → manifesto
      com hash.
- [ ] Incidentes registrados no mesmo dia; incidente repetido 2 dias seguidos
      vira item de decisão antes da virada, não "costume".
- [ ] Ao fim do paralelo: relatório curto — divergências encontradas,
      incidentes, tempo médio de agendamento comparado, decisão go/no-go
      assinada pelo médico.

**No-go automático** (não vira, volta à fase 1 ou 2): divergência de agenda
sem explicação no fechamento; cadastro duplicado criado; documento entregue
com paciente/status errado; recepção sem pessoa treinada em algum turno.

## Fase 3 — Virada (dia D)

- [ ] Congelamento combinado: a partir de hora marcada, agenda nova só no
      NeuroPed; BoaConsulta vira somente leitura para a recepção.
- [ ] Lista do dia impressa antes do primeiro paciente (contingência pronta,
      não improvisada).
- [ ] Médico presente ou de sobreaviso direto no primeiro turno; canal de
      dúvidas com resposta imediata nesse dia.
- [ ] Fechamento do dia D igual ao do paralelo: agenda de D+1 conferida,
      incidentes registrados, nenhum registro "para lançar depois" sem dono
      e prazo.

## Fase 4 — Pós-virada (7 e 30 dias)

- [ ] D+7: revisar incidentes, divergências e tempos; ajustar treinamento
      onde houve erro repetido; confirmar que autoagendamento continua
      fechado em todas as superfícies públicas.
- [ ] D+30: decidir, com registro, o destino do BoaConsulta (manter leitura,
      exportar histórico, encerrar) — decisão do médico, nunca automática.
- [ ] Reexecutar a prova sintética de restore e o teste de reimpressão;
      arquivar os resultados com data (evidência, não memória).
- [ ] Atualizar este checklist com o que a prática ensinou; versão nova com
      data, sem apagar a anterior.

## Fase 5 — Critérios de retorno (rollback)

Volta-se ao BoaConsulta como fonte oficial da agenda, mantendo o NeuroPed
em paralelo, se **qualquer** um ocorrer:

1. Agenda do dia divergente sem causa identificada no fechamento, 2 dias
   seguidos ou 3 dias em uma semana.
2. Documento entregue a família com paciente, status ou assinatura errados
   (um único caso basta).
3. Cadastro duplicado de paciente criado e não detectado no mesmo dia.
4. Indisponibilidade do NeuroPed por mais de meio turno sem contingência
   funcionando (lista do dia + lançamento posterior).
5. Recepção sem pessoa treinada disponível em turno de atendimento.
6. Qualquer abertura indevida de autoagendamento ao público.

Procedimento de retorno:

- [ ] Médico declara o retorno e a hora; recepção para de agendar no
      NeuroPed a partir dessa hora.
- [ ] Agenda futura já lançada no NeuroPed é transcrita e conferida no
      BoaConsulta antes do próximo dia útil — conferência por segunda
      pessoa.
- [ ] Registros clínicos já feitos no NeuroPed **permanecem** no NeuroPed;
      retorno de agenda não apaga nem move prontuário.
- [ ] Famílias afetadas são avisadas pela recepção com texto aprovado pelo
      médico (sem prometer data nova sem confirmação).
- [ ] Causa registrada e corrigida; nova tentativa só após repetir a fase
      correspondente (treino ou paralelo) e novo go/no-go.

## Comunicação com as famílias (modelo, aprovar antes de usar)

> Estamos mudando nosso sistema interno de agendamento para atender melhor.
> Nada muda para você: os agendamentos continuam sendo feitos somente pela
> nossa recepção, pelos canais de sempre. Se receber qualquer link pedindo
> para agendar por conta própria, não use e nos avise.

Sem valores, sem promessa de horário, sem link de autoagendamento.

## Decisões reservadas ao médico (não delegar)

- Data da virada e go/no-go de cada fase.
- Destino final do BoaConsulta e de qualquer histórico importado.
- Qualquer abertura de canal de agendamento ao público.
- Texto de comunicação às famílias e qualquer exceção de encaixe/retorno.

## Registro da virada

| Data | Fase | Decisão | Responsável | Evidência |
| --- | --- | --- | --- | --- |
| _preencher_ | 0 | _preencher_ | _preencher_ | _preencher_ |
