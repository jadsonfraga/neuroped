# Amanda v1 — curadoria observacional da avaliação direta

**Estado:** piloto técnico para revisão médica; sem validação psicométrica. Não é bateria padronizada, examinação médica nem protocolo que exija aplicar todos os itens.

**Entrada:** Destaques → Amanda ou `/amanda`. Perfil profissional, admin ou assistente autenticado em sessão remota, sujeito à política clínica e à clínica ativa. Biblioteca/reader, visitante e modo local não recebem acesso. Sem nova permissão no backend.

## Seleção por idade e duração

O dossiê operacional de 04/12/2026 é a fonte de curadoria; os nomes das 17 faixas e os cartões vêm do Só tablet. A seleção aceita idade cronológica em meses completos. Com zero meses, a equipe informa em qual lado do limite de 28 dias está. A Amanda não usa a faixa de 19 anos para representar idade de 20.

| Faixa | Tempo máximo planejado | Curadoria |
| --- | ---: | --- |
| Nascimento–11 meses, 5 faixas | 14 min | Uma oportunidade de interação habitual, movimento que já acontece, segundo convite breve se a criança estiver disponível; tela só para a equipe. |
| 12–23 meses, 3 faixas | 22 min | Cartões mediados do Só tablet, observação motora, oportunidade breve de troca inspirada na Sonda. A equipe pode encerrar antes e não exige tela, toque, fala ou desempenho. |
| 2 anos | 45 min | Torre dos amigos, marcação livre, pareamento, amostra de memória visoespacial do DIRECT-5 e observação do movimento espontâneo. |
| 3 anos | 45 min | Detetive da floresta, traço-modelo, compreensão visual, amostra de função de objetos do DIRECT-5 e observação espontânea. |
| 4 anos | 45 min | História em três cenas, escolha de traços, ação em figura, mudança de regra do DIRECT-5 e observação espontânea. |
| 5 anos | 45 min | Equipe do mapa, desenho em turnos, relação funcional entre figuras, situação de causa e consequência do DIRECT-5 e observação espontânea. |
| 6–8 anos | 45 min | Reparo de comunicação, Só tablet, pranchas distintas de letras, numerais e conjuntos, observação espontânea. |
| 9–11 anos | 45 min | Explicar a pista que faltava, Só tablet, instrução escrita, planejamento e comparação de conjuntos. |
| 12–14 anos | 45 min | Ambiguidade de pedido, acesso à resposta, leitura funcional, planejamento e distribuição de quantidades. |
| 15–17 anos | 45 min | Negociar mudanças, comparar amostras escrita e oral separadamente, planejar e ajustar tempo. |
| 18–19 anos | 45 min | Comunicação funcional autoral, orientação escrita e planejamento de compromissos. Não abre nem extrapola o banco de Pragmática. |

A previsão inclui apresentação e observação/contextualização; não é medida de latência. Interromper ao recusar ou quando não houver oportunidade. A sessão pode ser pausada, encerrada cedo e revisada mesmo incompleta. Ao atingir o limite, o estímulo é encerrado. A revisão permite completar manualmente o registro da última atividade sem reabrir o estímulo, interpretar toques ou atribuir nota de desempenho. Nos menores, as janelas são tetos operacionais, não recomendação de exposição nem duração mínima.

## Fonte, registro e limites

- Integra o mesmo cartão ilustrado do **Só tablet**, a superfície de uma missão do **EON** e o painel de estímulo de uma tarefa **DIRECT-5** para as quatro idades elegíveis. Não inicia as baterias de origem, importa “pontuação”, atribui automaticamente toques à criança ou usa a gravação clínica do DIRECT-5.
- Reconhecimento visual, Alfabeto, Números, leitura e quantidade têm amostras breves próprias, inspiradas nas funções do dossiê. As tarefas sociais de Amanda não reproduzem o banco protegido de Pragmática; a referência etária cessa aos 215 meses. Exame neurológico presencial, jogos de treino temporizados, instrumentos com escore e ficha pedagógica historicamente rotulada como TDE-2 não compõem este roteiro.
- A assistente registra o que aconteceu, via de resposta, compreensão e apoio em campos separados. Não houve oportunidade, recusa, etapa pulada, ausência de registro e habilidade não demonstrada nesta oportunidade são estados distintos. A revisão não atribui normalidade a campos vazios, não usa classificações clínicas e informa se não houve registro.
- As notas permanecem em estado React da sessão corrente, sem API, armazenamento no navegador, prontuário, mídia, identificação ou envio. Não informe nome ou documento no texto livre. Logout, troca de clínica ou saída descartam a sessão; a saída voluntária avisa se há roteiro aberto.
- Os recursos de origem continuam disponíveis nas abas próprias; nenhuma tabela D1, escala validada, papel de escrita, lançamento clínico ou banner público foi alterado.

## Validação e reversão

Cobertura de contratos: plano para cada um dos 240 meses elegíveis, faixas neonatais separadas, limites de EON/DIRECT/Pragmática, tempo e acesso. Jornada sintética Chromium: entrada em Destaques, neonatal mediado, seleção das tarefas aos 48/84/216 meses, pausa, retorno ao registro após estímulo, fechamento do estímulo DIRECT-5 no limite e conclusão manual do registro na revisão, revisão parcial, ausência de persistência ou escrita e bloqueio reader. O painel Amanda usa apenas front-end e não tem fluxo D1 a testar. Revisão clínica, tablet físico e implantação não integram esta prova. Reversão: reverter este PR; não há migração nem dado persistido a desfazer.
