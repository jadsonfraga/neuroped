# Resultados SNAP-IV e GAD-7

A tela SNAP-IV do repositório contém 18 perguntas: 9 de desatenção e 9 de hiperatividade/impulsividade. O resultado agora mostra somente as somas brutas desses dois blocos e do total, sem corte, classificação ou diagnóstico. As fontes do projeto trazem regras de corte conflitantes; a escolha da regra canônica continua reservada ao Dr. Jadson.

O GAD-7 exibe o total e a classificação pela função de cálculo que já existia na própria página, sem alterar limiares ou textos. O escore fica apenas na tela de revisão; as respostas enviadas a `ClinicalReport` e `SaveToPatient` continuam sem escore, conforme a decisão pendente sobre prontuário/PDF.

Nas duas telas, o componente de relatório apresenta a lista completa de perguntas e respostas. A segunda lista visível foi removida, sem remover respostas nem a opção de exportar respostas.

Provas: `npm run test:scale-responses`, `npm run test:e2e:snap-answers` e `npm run test:e2e:gad7-result`, com dados sintéticos. Reversão: reverter o commit deste PR; não há migração nem alteração de respostas persistidas.
