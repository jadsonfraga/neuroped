# Aba Habilidades Sociais no Exame Neurológico e Mental

A nova aba fica dentro do exame, após escolher a idade. O exame neurológico e
do estado mental continua com os mesmos itens, classificação, preparo e
recursos; o registro de habilidades sociais tem campos próprios e usa os
mesmos estados de observação, sem inferência automática. O roteiro social
é descritivo, por faixa (17), sem norma, escore ou critério diagnóstico.
A atividade externa Observação Social e o Social Mind não foram alterados.

O registro de ambas as abas é compartilhado pela mesma sessão temporária,
mas separado na revisão. Alterar a aba não limpa nenhum campo. A primeira
anotação ou classificação trava a idade até encerrar; a limpeza explícita
zera ambos os registros. Sair continua protegido pelo aviso de perda de
registros. Nada é salvo no prontuário ou enviado automaticamente.

Validação: ausência da aba reproduzida no navegador antes da alteração.
O teste `tests/e2e/exam-visit-session.mjs` cobre controle por teclado,
visibilidade separada, retenção de ambas as abas, resumo com fontes
separadas, encerramento, 17 faixas e nenhuma escrita clínica em sessão
sintética. Sem mudanças em dados, permissões, migrações, ou fluxos de emissão.
Rollback: reverter apenas o commit desta entrega.
