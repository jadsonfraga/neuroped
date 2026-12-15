# Recepção NeuroPed · treino e ensaio de expediente

**Este documento não autoriza a virada, não marca datas e não substitui
o procedimento de contingência da clínica.** O BoaConsulta permanece
como fonte oficial durante o paralelo. Nunca duplique confirmação para
família nem use dados reais em teste.

## Preparação do treino (10 min)

- Responsável: líder da recepção. Observador: outra pessoa que conheça a agenda,
  com acesso de leitura e sem credencial compartilhada. Apoio técnico: plantão
  do NeuroPed. Use ambiente local/homologação isolada e identidades fictícias.
- Escolha o dia e o profissional; confirme horário local de Petrolina
  (America/Recife). Compare permissões das duas sessões de recepção.
- Defina o resultado esperado **antes do primeiro clique**. Para o cenário de
  teste: A 09h concluída (pedido → encaixe às 08h → remarcado);
  B 10h cancelada; C 11h faltou. São **três registros**, nenhum às 08h no
  fechamento. Não confundir “cancelada” preservada no histórico com exclusão.

## Roteiro de balcão (executar e checar, não só assistir)

| Ação | O que conferir antes de seguir |
|---|---|
| Pedido público | A família deixa contato, não escolhe reserva. O pedido entra em Espera; agenda ainda tem zero horários ocupados por ele. |
| Encaixe | Recepção confirma profissional, serviço, data e horário e converte na aba Espera. O pedido não dá direito ao horário antes da confirmação. |
| Remarcação | Abra a mesma consulta, escolha o horário novo e confirme. Releia com a outra sessão: só um ID, horário antigo liberado e novo registrado. |
| Marcação/queda antes da gravação | Não anuncie sucesso. Mantenha o rascunho; releia pelo horário e pela criança fictícia. Se não gravou e não há conflito, faça uma nova tentativa consciente. |
| Queda depois de gravar | Não clique de novo. Confirme pela agenda relida na outra sessão e só então marque a pendência como resolvida. Se não houver leitura confiável, use a lista em papel, sem prometer vaga. |
| Chegada e conclusão | Na Recepção do dia, confira profissional e identidade, registre chegada, chame para atendimento e conclua só depois do término. |
| Falta e cancelamento | Marque falta somente após conferir o dia e que a pessoa não compareceu. Cancele pela agenda sem apagar o registro; confira o horário liberado e o status preservado. |
| Contingência | Imprima no início e após alterações relevantes. Durante a queda, anote hora, ação e pendência. Ao voltar, confira cada registro antes de lançar; não repita uma ação apenas porque a resposta se perdeu. |

Ao encerrar o treino, cada pessoa deve executar o fluxo em seu próprio login,
sem ajuda em duas rodadas. O observador marca **provado / precisa repetir /
impedimento técnico**, com horário, tela, passo e ação seguinte. Não anexar
dados de família ao registro de incidente. A folha real, se usada em paralelo
autorizado, segue [o procedimento de contingência](CONTINGENCIA_RECEPCAO.md).

### Conferência registro a registro

Use identificador interno verificado por pessoa autorizada, nunca só o nome.
Na ficha de treino: `ID fictício | profissional | dia/hora esperada | status esperado | dia/hora real | status real | divergência | responsável | conferido às`.
Cruze também totais por status e pesquise duplicidade por identidade.
“Contagem igual” não fecha divergência por linha. Na queda, marque na folha
qual ação ficou “a conferir”; nunca atribua “gravada” por ausência de erro.

## Cinco dias úteis de operação em paralelo (plano, não iniciado)

**Fonte oficial única: BoaConsulta.** Recepção registra e confirma somente
pelo fluxo oficial. No NeuroPed, simular com dados fictícios ou conferir em
modo de observação autorizado, sem registrar marcações reais em duplicidade,
emitir avisos ou importar cadastros por conta própria. Defina a cada manhã
quem confere, o canal interno de incidentes e quem substitui o responsável.

| Dia útil | Exercício principal | Evidência no fechamento |
|---|---|---|
| 1 | Independência: perfis mínimos, profissional/dia, abertura e fechamento | Ficha por operador e comparação por linha |
| 2 | Pedido público, encaixe e remarcação em duas sessões | Pedido sem reserva, identidade única, horário anterior e novo |
| 3 | Chegada, atendimento, conclusão, cancelamento e falta | Status e horário por registro, sem misturar profissionais |
| 4 | Queda antes/depois da gravação e papel → releitura | Uma única ação confirmada onde houve gravação; nenhum reenvio cego |
| 5 | Expediente completo, revisão das diferenças e repetição dos casos bloqueados | Lista assinada pela equipe, com divergências resolvidas ou escaladas |

**Ritmo diário:** comparar antes do primeiro atendimento, verificar pendências
no meio do dia e reconciliar registro a registro ao fechar. Qualquer
desobediência à fonte oficial, duplicidade, perda, atraso que impeça o
atendimento ou acesso indevido para o exercício e vai para líder da recepção
e responsável técnico. O médico recebe a evidência, as ressalvas e as
pendências; cabe a ele decidir se e quando muda a fonte oficial ou cancela
o BoaConsulta. Este plano não declara prontidão nem economia.

## Automação local do expediente

Build: `VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false VITE_API_URL='' VITE_ZONE=full npm run build:client`.
Ensaio: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/caminho/chromium node --import tsx tests/e2e/recepcao-expediente.test.ts`.
O ensaio usa o cliente compilado, handlers reais e SQLite em memória com a
interface D1 da fixture. Não é teste de infraestrutura Cloudflare, envio de
notificação, impressora física ou desempenho humano. Não é permitida URL
externa, credenciais reais, reinício em ambiente de produção ou virada.
