# Escalas: prévia de segurança não conclui uma aplicação incompleta

Base: `dfc406f60d3eccafdfa049f1419368006b734edf`.

Na rota clínica do PHQ-9 do cuidador, o item 9 já tem metadado de sentinela e alerta imediato. Com os outros oito itens vazios, o botão de abrir o registro chamava a conclusão normal, mostrava “Avaliação concluída” e montava controles de salvamento e exportação. A conclusão também limpava o rascunho armazenado. A prévia parcial agora fica no alerta, mostra as respostas que o dispararam e explicita a incompletude. Não escreve, não gera relatório e não encerra a aplicação. A saída para revisar preserva as respostas em memória na mesma sessão. A orientação imediata permanece visível e independe de terminar o questionário. Uma aplicação completa, com ou sem sentinela, continua disponível pelos caminhos existentes.

## Reprodução

Execute `npm run test:e2e:scale-safety-partial` em checkout com as dependências e o Chromium do Playwright instalados. O lançador prepara o build autenticado, compila as Pages Functions com Wrangler 4.168.0 e cria um D1 descartável exclusivo da execução; o Worker bloqueia tráfego externo e a prova falha se houver tentativa. Para reutilizar instalação local da versão fixada, use `NEUROPED_E2E_TOOLCHAIN_ROOT` apontando para a pasta de prefixo das ferramentas.

Os comandos de Prontuário e Laudo e o gate já obrigatório do CI continuam com seus casos originais. O modo de Escalas fica independente até ser medido junto à verificação obrigatória no navegador oficial do CI. O build, a fixture e os bancos não apontam para produção.

O cenário primeiro seleciona só a sentinela, confirma o alerta antes de completar, abre a prévia, confere zero escritas e volta à resposta preservada. Depois conclui uma aplicação sem resposta positiva, salva uma avaliação e um documento privado, e confere ambos em uma sessão nova. Um último controle abre o alerta com todos os itens completos e comprova que o acesso ao resultado sinalizado continua disponível.

## Limites e reversão

Nenhuma mudança em itens, opções, pontuação, categorias, orientação clínica, registros passados, acesso remoto por link ou compatibilidade de instrumentos. Texto ou emoji de alerta sem metadado estruturado não ganhou regra automática. Não se avaliou a interpretação clínica dos itens. Reverter a correção da interface não exige migração, mas reintroduz o falso estado de conclusão. Para retirar somente o modo de execução independente, reverta o commit do lançador: a correção da interface e as provas anteriores de Prontuário e Laudo permanecem.

## Revalidação pós-#1448

Base publicada: `fdf485a8dd5f538e508c5a8662eb87aff2102474`. O comando focal torna-se uma etapa separada e bloqueante de Verify NeuroPed, com timeout de oito minutos. A etapa anterior de recuperação de Prontuário e Laudo permanece com os mesmos cenários, comandos e asserções. A etapa nova executa apenas em ambiente sintético e não altera publicação, alertas clínicos, migrações ou dados de produção.

No checkout composto, o comando focal passou 1/1, com o cenário em 14,0 s, Chromium 138, Wrangler 4.168.0, Pages e D1 isolado. Confirmou alerta imediato e zero gravações no caso incompleto, seleção preservada ao voltar, resultado positivo completo sem alteração de regra e releitura em nova sessão do controle completo sem alerta. A execução integral do novo workflow deve ser conferida no GitHub no SHA da branch; este ensaio não é prova de produção.

## Revalidação pós-#1458

A base do repositório avançou para `d0642af3b3d69a1326bd2290216b26e02136f264` durante a verificação anterior. O delta de Escalas foi reaplicado isoladamente e sem alterações funcionais adicionais. O E2E em Chromium, Pages e D1 sintético passou 1/1 após compilar a árvore combinada (cenário em 14,6 s). Os checks remotos da árvore anterior não autorizam deploy deste novo SHA. A publicação deste PR não substitui a verificação das dependências e dos riscos de integrar a nova base.
