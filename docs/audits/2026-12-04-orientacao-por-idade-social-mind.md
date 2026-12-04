# Social Mind e novas abas de avaliação por idade

## Escopo e diagnóstico

A revisão parte da versão de produção `200225e5`. O histórico de 48 horas identifica o Social Mind 2.0, as seis entradas de comunicação e tablet e os módulos EON Digital e DIRECT-5. A revisão concentra-se nas superfícies de aplicação e observação. Agenda, Consulta de Hoje e alterações de catálogo são fluxos separados. O teste de navegação confere os atalhos pelo filtro, catálogo e Cogteste.

No Social Mind de 48–59 meses, a mesma tela servia tanto para uma história digital quanto para propostas que dependiam de fichas, objetos ou posições físicas. Parte das histórias usava frases longas antes de dizer como responder. Na primeira cena do laço, o desenho repetia o cesto que a narrativa apresentava como único. Em tela estreita, a ação principal podia ficar encoberta pelo conteúdo e pelas ações secundárias.

| Superfície | Alteração |
| --- | --- |
| Social Mind | Dezesseis propostas de 4 anos têm cenas e convites mais diretos. As opções de escolha dessa faixa têm representação visual. As propostas com material apresentam o preparo no painel profissional. |
| Pragmática via Social Mind | Usa o mesmo fluxo de cenas, opções e devolução da tela. O recorte por domínio permanece. |
| Habilidades Sociais | O roteiro destaca como propor a interação. Aos 3 anos, um boneco chega para brincar. Aos 4, criança e adulto alternam numa história curta. Aos 5, a criança escolhe um papel numa brincadeira de lanchonete. |
| Só tablet | A abertura destaca a preparação por idade e quem usa a tela. Abaixo de 2 anos, a equipe permanece como destinatária do tablet. |
| Observação Motora | O roteiro da equipe indica o contexto de observação e oferece avanço explícito para revisar oportunidade, visibilidade e apoio. |
| Guia Neurológico | O guia da equipe mantém os limites do exame por tablet e facilita avançar para a revisão desses limites. |
| EON Digital | Cada missão destaca a próxima ação da criança ou a vez da assistente. A orientação usa a idade do módulo, inclusive quando há adaptação documentada. |
| DIRECT-5 | As quarenta oportunidades têm instruções infantis próprias. Nas tarefas de memória espacial, a tela pede para observar antes de ocultar e pede para indicar a posição depois. Os roteiros da aplicadora continuam disponíveis no painel profissional. |

## Orientação por idade

| Faixa | Condução da aplicação |
| --- | --- |
| Até 23 meses | Observar a interação com cuidador familiar no contexto habitual. A tela fica com a equipe. |
| 2 anos | Um objeto ou uma ação por vez, com palavras curtas e resposta por gesto, ação ou comunicação habitual. |
| 3 anos | Uma cena curta, participantes identificáveis e um convite concreto. |
| 4 anos | Uma pequena missão com personagem, acontecimento e ação explícita. O adulto pode ler, e a criança pode escolher, indicar, mostrar ou contar. Jogos de referência e a posição da seta podem exigir objetos reais. |
| 5 anos | Dois momentos da história, com tempo para mostrar, escolher ou contar o que acontece depois. |
| 6 anos | Jogo ou situação escolar com uma regra ou um combinado por vez. |
| 7 anos | Separar o que aconteceu antes e depois e pedir um próximo passo concreto. |
| 8–9 anos | Comparar o que cada personagem viu ou combinou. |
| 10–11 anos | Distinguir a escolha da explicação sobre a perspectiva de cada personagem. |
| 12–13 anos | Discutir uma situação hipotética de convivência em linguagem direta. |
| 14–15 anos | Explorar interpretações possíveis de uma situação fictícia. |
| 16–17 anos | Comparar alternativas numa situação de grupo ou escola. |
| 18–19 anos nos guias da equipe | Usar situações fictícias de compromisso ou trabalho em dupla. |

Os marcadores indicam a etapa da atividade. O treino de toque em pré-escolares usa uma folha fora da história e fica fora do registro. Rever cenas registra uma nota de mediação no painel profissional. A seleção na tela registra a escolha literal. Permanecem a verificação de compreensão, a distinção entre recusa e ausência de oportunidade e a decisão clínica humana. A apresentação revisada é identificada no relatório do Social Mind.

## Verificação e reversão

Usar dados sintéticos nos ensaios de Chromium, revisão, salvamento e releitura em D1 efêmero. Conferir que critérios clínicos e credenciais de devolução fiquem fora da tela infantil. Verificar o acesso ao botão principal sem rolagem no primeiro quadro do Social Mind em 320 px, a condução por toque e teclado e a possibilidade de parar. A mudança se limita à apresentação, condução e registro descritivo. A reversão pode ser feita por commit, sem migração de banco.

A validação local passou em TypeScript, lint, build e testes do filtro. As suítes dirigidas passaram em 16 testes do Social Mind, 11 testes do DIRECT-5, EON e roteamento etário e 107 testes dos guias. O Chromium percorreu as 16 tarefas do Social Mind aos 4 anos, as 40 oportunidades do DIRECT-5, as 32 missões do EON, os 34 cartões do Só tablet em 17 faixas e 55 combinações de idade e aba. A tela infantil revisada passou no Axe e manteve o botão principal visível em 320 px. Os ensaios do Social Mind e do DIRECT-5 confirmaram gravação e releitura privadas em D1 descartável.

As cenas revisadas e os roteiros de condução aguardam validação clínica antes da publicação. Os ensaios usaram dados sintéticos e a produção segue na versão anterior a esta revisão.
