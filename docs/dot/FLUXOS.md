# Dot do Dr. Jadson | 10 fluxos de trabalho

> **Status:** documentação operacional. Não altera código, banco, agenda,
> prontuário, receita, laudo, permissões nem a versão oficial do PANT.
> Texto-fonte: briefing do Dr. Jadson (09/12/2026), preservado sem reinterpretar.
> Todos os exemplos abaixo são **100% fictícios**; nenhum dado de paciente deve
> ser acrescentado a este arquivo (ver `AGENTS.md`, seção Segurança, segredos e LGPD).
> Os fluxos rodam no chat privado do Dot, fora deste repositório. Este arquivo
> apenas registra o contrato de uso. Em conflito com `AGENTS.md`, o `AGENTS.md`
> prevalece.

Uso: escreva o comando em negrito no chat privado do Dot e indique o caso,
documento ou tema. Os exemplos são fictícios. A automação não muda agenda,
prontuário, receita, laudo, permissões nem aciona terceiros. A versão oficial
do PANT continua intacta.

## 1. PRÉ 90 — preparo rápido

Comando: `PRÉ 90 | consulta das 10h | [fonte restrita ou caso indicado]`

Entrada: horário confirmado e identificação verificada em fonte autorizada.
Antes de recuperar um arquivo, confronte a identidade com os dados suficientes
da agenda; se houver homônimo ou inconsistência, não misture registros.

Saída, para ler em cerca de 90 s: o que motivou a consulta; última avaliação e
mudanças desde então; antropometria com percentil e escore z de peso, altura,
IMC, perímetro cefálico e circunferência abdominal (dado ausente vai como DADO
AUSENTE, nunca presumido); três perguntas que podem mudar a revisão de hoje;
documentos que faltam; referências e datas. O rótulo não promete 90 segundos de
processamento. O horário automático das 8h verifica a agenda espelhada, não
abre prontuários.

## 2. RADAR — fila de pós-consulta

Comando: `RADAR | [mensagens ou pendências encaminhadas para triagem]`

Saída: risco que chegou no material → ação clínica a revisar; revisão médica →
decisão que falta; administrativo → ação que Jéssica pode encaminhar;
conferência → identidade ou documento pendente; resolvido → só com evidência.
Traga texto pronto separado por destinatário, sem enviar. Uma reação ou
visualização não encerra item. A rodada das 17h considera só material
explicitamente encaminhado; não é canal de urgência ou vigilância contínua.

## 3. DIVERGÊNCIAS — o que muda entre casa, escola e terapia

Comando: `DIVERGÊNCIAS | [caso] | [fontes, datas e contextos]`

Saída: comportamento; fonte/contexto; concordância ou divergência; explicação
possível rotulada como hipótese; uma pergunta ou observação que ajude a
distinguir as hipóteses. Professor não ter mencionado um comportamento não
significa que o negou.

## 4. CONFERIR MEDICAÇÃO — prescrito × administrado × confirmado

Comando: `CONFERIR MEDICAÇÃO | [caso] | [prescrição e relatos datados]`

Saída: princípio ativo e apresentação explícitos, concentração, dose, unidade,
horários, alterações, adesão, benefício e efeito indesejado por fonte. Separe
receita anterior, uso relatado e ajuste cogitado. Diante de informação
incompatível, escreva Conferir prescrição original e diga o dado exato que
falta. Não converta gotas/mL/mg com concentração desconhecida, não proponha
ajuste nesse modo e não altere receita.

## 5. REVISAR PANT — conferência antes da assinatura

Comando: `REVISAR PANT | [versão candidata] | [fontes aprovadas]`

Saída: achado com gravidade, trecho exato, fonte/data e correção pontual
sugerida. Procure identidade, datas, dados obrigatórios (peso, altura, IMC e
telefone da família; ausente vai ao chat, nunca presumido), dose e
apresentação, carga terapêutica, redação que altera o sentido, divergência
entre tabela e prosa, achado sem fonte e indicação apresentada como execução.
Classifique como bloqueia assinatura, precisa conferir ou ajuste editorial.
Separe versão textual de bytes do PDF; não declare integridade do PDF sem abrir
a mesma versão. Não corrija o original, não renderize, não assine.

## 6. TESTAR AMANDA — piloto de 45 minutos

Comando: `TESTAR AMANDA | [idade em meses] | [dispositivo e 1 dificuldade]`

Roteiro executável com cenário fictício: 0–5 min configurar idade e
dispositivo; 5–15 min iniciar e observar se a aplicadora entende o primeiro
passo sem ajuda; 15–28 min executar tarefas elegíveis já previstas; 28–35 min
pausar e retomar; 35–42 min revisar observações e navegar; 42–45 min fazer
devolutiva da aplicadora. Abaixo de 24 meses, não exigir ação direta da criança
no tablet. Anote etapa, tempo, hesitação, toque acidental e apoio dado. Não
inferir quem tocou. Não usar estrelas por acerto como achado. Critério prático:
encontrar e começar a atividade sem ajuda, retomar sem perder o registro e
distinguir recusa, barreira de acesso e habilidade não demonstrada. Priorize
primeiro o ponto que bloqueou a aplicação; mude um elemento por vez e reteste
no mesmo cenário. Sem alterar o app ou textos clínicos.

## 7. NEUROPED SINAL — atualização curta de engenharia

Comando: `NEUROPED SINAL`

Saída: mudança verificada e efeito para o consultório; evidência no SHA exato;
bloqueio acionável; próxima decisão, se houver. A rotina NeuroPed ponta a ponta
existente já acompanha o app. Teste local sintético, CI, publicação e
homologação clínica são níveis diferentes. Nada de nova automação horária,
alteração de produção ou autorização de merge por inferência. Resultado
rotineiro fica na atividade.

## 8. VIGIA — prazos, protocolos e documentos

Comando: `VIGIA | [serviço] | [protocolo ou assunto] | [prazo e canal]`

Saída inicial: o que conta como resolução, prazo, fonte a verificar e quando
avisar. O monitor lê apenas correspondência específica já autorizada; não
contata o serviço, não baixa anexos clínicos nem muda o estado do e-mail. Fecha
quando a evidência chega ou a checagem perde validade. Tarefas antigas já
cobertas permanecem nos monitores próprios.

## 9. CRIAR TRIO — uma dúvida, três formatos

Comando: `CRIAR TRIO | [dúvida geral ou exemplo integralmente fictício]`

Saída: fala curta para família; ação observável para escola. O carrossel
(gancho, 3–5 cartões e chamada prática) só sai se o comando incluir
`+ CARROSSEL`; Instagram não é prioridade. Nenhum caso identificável ou
promessa clínica. Verifique fontes primárias antes de afirmações de saúde;
publique somente mediante autorização específica.

## 10. ENSAIO SABATINA — lembrar antes de reler

Comando: `ENSAIO SABATINA | [sábado da aula ou tema]`

Saída: abertura falada de 90 s; quatro perguntas respondidas de memória;
gabarito separado; aplicação prática; fonte oficial conferida. Leia a abertura
uma vez, feche o texto, responda e compare só depois. Se enviar o ensaio,
receba uma melhoria de ritmo, uma de clareza e um trecho a cortar. A rotina
semanal prepara o ensaio para o sábado seguinte e entrega até sexta,
confirmando data e edição; nada é gerado ou cobrado no sábado e no domingo.

## Primeiro ensaio de mesa: clínico, 100% fictício

Fontes simuladas: na segunda a família relatou que a criança parava a tarefa
quando recebia três instruções seguidas; na terça a professora registrou que
ela completou duas tarefas com etapas escritas, sem registrar como se saiu sem
esse apoio. A receita fictícia anotava “5 mg às 8h”; a família disse “uma
medida pela manhã”, sem informar concentração. Um laudo candidato dizia
“conclui sozinha” e “5 mL”.

* PRÉ 90: o que muda quando a instrução é dividida em etapas? Qual é a
  apresentação real no frasco? Que exemplo de tarefa feita sem apoio existe?
* RADAR: revisão médica, pois a unidade administrada não foi confirmada.
  Rascunho para revisão: “Pode me mandar uma foto da embalagem e da orientação
  da receita pelo canal da clínica? Quero conferir a apresentação e a medida
  que vocês usam.”
* DIVERGÊNCIAS: não há contradição demonstrada: os apoios são diferentes.
  Pedir à escola um exemplo comparável, com e sem instrução escrita.
* CONFERIR MEDICAÇÃO: prescrito “5 mg às 8h”; relatado “uma medida pela
  manhã”; concentração e dose administrada ausentes. Conferir prescrição
  original. Não converter nem alterar.
* REVISAR PANT: “conclui sozinha” extrapola o relato escolar; registrar que
  concluiu com etapas escritas. “5 mL” não tem suporte e bloqueia a assinatura
  até conferência.

## Primeiro material do CRIAR TRIO | Instruções em etapas

Família: “Se ele começa e para no meio, antes de repetir tudo, tente dar só o
próximo passo. Depois veja se ele consegue seguir sem a mesma ajuda. O que
interessa é em que ponto a orientação faz diferença.”

Escola: na mesma atividade, registre a etapa que iniciou sozinho, a primeira
etapa em que precisou de ajuda e qual apoio permitiu retomar; anote data e
exemplo, sem comparar com colegas.

Carrossel: 1. “Ele sabe fazer. Por que parou no meio?” 2. “Pergunte em que
passo ele se perdeu.” 3. “Dê só o próximo passo.” 4. “Observe se consegue
continuar sem outra pista.” 5. “Anote o que ajudou e leve um exemplo para a
consulta.” Rascunho não publicado.

## Limites

Nenhuma das rotinas substitui atendimento, prescrição, assinatura, vigilância
de risco ou confirmação clínica. Não importar dados identificáveis para
notificações ou fontes não autorizadas.
