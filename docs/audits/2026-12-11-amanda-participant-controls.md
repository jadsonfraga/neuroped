# Amanda — controles da tela compartilhada (auditoria 11/12, itens 16–18)

Base verificada `eb89883e4f5c58476df3404be9c182656802bfc5`. Dados exclusivamente fictícios, sem gravação clínica. O PR #1639 toca Amanda, mas no head analisado `4eecc25` conserva o fechamento nativo e o rótulo genérico de criança; conciliar antes de integrar, sem sobrescrever aquela frente.

| Item | Antes, Chromium | Depois, critério de regressão |
|---|---|---|
| 16 | Em pareamento aos 24 meses, toque breve não fecha; Escape fechou o diálogo imediatamente e a seleção transitória sumiu ao reabrir. Cena Só tablet aos 72 meses também fechou por Escape. A anotação da aplicadora permaneceu. | Escape não sai de diálogo de participante protegido; a escolha em andamento não se perde. Retorno intencional por pressionar o controle continua disponível com teclado/leitor de tela e por pressionar e segurar com toque. A saída devolve o foco ao acionador. |
| 17 | Cena longa aos 72 meses: botão começa no pixel vertical 756 em 974×521 e 974×577 e só aparece após rolar internamente. No pareamento de 24 meses o botão já era alcançável; não se generaliza a todos os recursos. | Controles fixos no topo da área rolável, dica de rolagem e controle clicável no início e após rolar nesses dois recortes. |
| 18 | Aos 180 meses o texto dizia “Ajustar para esta criança”. | Texto neutro e dica correspondente em Amanda a partir de 144 meses; não é critério clínico nem muda tarefas. Outros consumidores conservam os textos e comportamentos existentes. |

A proteção aplica-se aos diálogos nativos de participante. O DIRECT-5 usa modal próprio que já pausa em Escape e não foi alterado; roteiros apenas da equipe não ganham a trava da tela compartilhada. Não foram alterados estímulos, lugares na sequência, regras de observação, dados, mídia ou permissões.

Prova: `npm run test:e2e:amanda` em Chromium com conta e dados sintéticos no servidor local, sem novo serviço ou armazenamento. Asserções novas entram no teste de navegador existente. Viewport emulada não substitui ensaio em tablet físico ou leitor de tela manual.

Rollback: reverter o commit deste domínio; nenhuma migração.
