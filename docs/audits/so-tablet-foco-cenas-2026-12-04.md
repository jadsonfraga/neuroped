# Só tablet: foco ao abrir e fechar cenas

A cena abre antes de montar seu conteúdo. No Chromium, o foco inicial
não chegava ao título da atividade, deixando pouca indicação de onde
começar com teclado ou leitor de tela. A mudança move o foco para o
título depois da montagem e o devolve ao botão que abriu a cena quando
ela fecha, inclusive por Escape ou toque, sem deslocar a rolagem.

O teste de navegador percorre as 34 atividades nas 17 faixas e verifica
o título em foco e o retorno por Escape. Também verifica o fechamento
por toque no botão da cena, preservando as checagens de acesso,
prancha, pausa, roteiro presencial e ausência de escrita clínica.

A validação usa front-end local e API sintética. Não é prova de uma
sessão clínica em produção nem substitui teste com leitor de tela real.
A alteração não muda conteúdo clínico, APIs, papéis ou dados. Para
reverter, reverta apenas o commit desta alteração.
