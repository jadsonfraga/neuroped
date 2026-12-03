# Consulta de hoje, incremento Agenda → consulta

1. Ligar agenda e resumo por ID do agendamento confirmado. Resolver o paciente no dashboard da clínica e do profissional atuais, sem confiar em patientId da URL. Nenhuma nova gravação.
2. Criar estações Preparar, Avaliar e Encerrar sobre o resumo existente. Exame em memória, preservado ao trocar etapas; Filtro em outra aba sem enviar contexto identificável. Copiar texto para revisão, sem alterar PANTY. Abrir prontuário com o agendamento verificado.
3. Testar no Chromium com identidade sintética: entrada pela agenda, preservação da observação, prontuário certo, URL adulterada, ausência de writes. Relatos, versões e escala seguem contratos existentes. O próximo incremento cobre seleção de laudo vigente, reconciliação medicamentosa e fila clínica persistida.
Rollback: reverter este incremento. Sem migração ou ativação.

## Evidência deste incremento
- A interface abriu pela agenda com agendamento sintético. O resumo conserva fontes, evolução e pendências existentes; a medicação registrada não equivale à medicação confirmada hoje.
- O último laudo publicado vem de opção do endpoint existente, com os mesmos controles de acesso, clinicId e patientId no SQL. A leitura pede somente um laudo e só acontece ao abrir a seção.
- O guia de exame conserva anotações entre as etapas; sair/recarregar não persiste a sessão. Rascunho e observações são copiados deliberadamente no fechamento para revisão. O renderizador continua intacto.
- Combinados usam o painel e as permissões existentes. A prova no navegador diferencia recebimento pela recepção de revisão médica. O teste não envia mensagens nem escreve dados de atendimento.
- Evidência local: build, tipos (incluindo Functions), 3 testes de vínculo e Chromium para Consulta de hoje e Resumo pré-consulta. As respostas de API clínica no Chromium são sintéticas, não uma homologação de Cloudflare/D1 real.
- Limites: o Filtro abre em aba separada; não associa escala nova nem incorpora suas respostas automaticamente. Não há confirmação persistida de medicação por consulta. A prévia BoaConsulta é entrega independente. Recursos dependentes de ativação existente não foram ligados. Não houve deploy nem teste com pacientes.

## Piloto de 10 dias após aprovação
Registrar apenas totais e tempos agregados, sem identificadores: tempo de preparação e fechamento por consulta; ocorrências de vínculo errado, perda de registro e pendência sem responsável/prazo; transições que exigiram redigitação. Comparar com a rotina anterior e interromper o piloto diante de mistura de dados ou perda. Verificar também persistência, revisão e isolamento em D1 isolado antes de propor ativação em clínica.
