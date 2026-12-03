# NeuroPed Social Mind 2.0

O módulo oferece tarefas autorais de comunicação social. O registro descreve uma observação feita pelo profissional em uma situação particular. O banco está em desenvolvimento e segue sem validação psicométrica.

## Aplicação

- Informe a idade em meses completos. Dos 12 aos 23 meses, proponha uma observação mediada. Dos 24 aos 215 meses, selecione as tarefas diretas da faixa.
- Use o nível de suporte informado, a compreensão já demonstrada e a modalidade preferida para ordenar o ponto de partida. Filtros manuais permitem selecionar domínio, subdomínio, complexidade, demanda linguística ou modalidade de resposta.
- Apresente a história no painel infantil ou aplique a versão mediada com o recurso indicado na tarefa. Registre separadamente a resposta apresentada, os controles, a mediação, os interferentes e as observações.
- Reveja o registro por domínio e habilidade. O PDF, a impressão e o texto incluem todos os itens registrados, os respectivos identificadores e a versão do instrumento.
- O salvamento confirmado cria a avaliação e o documento interno no prontuário da clínica ativa. Quando o módulo é aberto a partir da ficha, o vínculo é conferido antes do salvamento. A avaliação integra o histórico longitudinal e os dados exportáveis já definidos pelo Clinical Core.

## Integração

Os caminhos de descoberta incluem Testes Cognitivos por Faixa Etária, catálogo de testes diretos, Cognitive Lab, área de TEA e Filtro Clínico. A descoberta respeita a idade e o contexto da consulta e mantém a ferramenta fora do ranking psicométrico.

O checkout Windows foi inspecionado em modo de leitura. A branch local `feat/social-mind-age-adaptive` continha um banco de 72 tarefas diretas, a interface e a ligação com a página por faixa etária como alterações ainda locais. A referência equivalente estava ausente no GitHub. A branch `feat/social-mind-2` reconcilia o trabalho sobre a `main`: reaproveita a abordagem de observação, o reconhecimento da solicitação de ajuda com pote transparente, a perspectiva por lados distintos e a adaptação da informação à pessoa recém-chegada. O relatório mantém a distinção do protótipo entre item aplicado e item sem registro. A organização em faixas exatas, os controles separados e os identificadores novos sustentam a versão 2.0. [Issue de implementação](https://github.com/jadsonfraga/neuroped/issues/1524)

As sequências visuais usam ilustrações esquemáticas. Em 135 tarefas, todos os quadros têm símbolos específicos do estímulo. Em 71, as alternativas também são pictóricas. O restante requer mediação do examinador com as instruções do item. Representações pictóricas e fala sintetizada não asseguram compreensão e a intervenção profissional continua disponível.

A sessão fica em memória até a ação explícita de salvar. Fechar ou recarregar a página encerra a sessão temporária. A saída da tela infantil requer um código presente no painel profissional e pressupõe acompanhamento durante a aplicação. O código separa os dois painéis na sessão do navegador.

Veja [matriz clínica](SOCIAL_MIND_2_MATRIZ_CLINICA.md), [testes](SOCIAL_MIND_2_TESTES.md) e [publicação](SOCIAL_MIND_2_DEPLOY.md).
