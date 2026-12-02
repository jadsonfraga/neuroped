# Filtro: Recentes e Favoritos usam o catálogo atual

Antes, o cartão “Abertos recentemente” usava o endereço e o rótulo
armazenados no navegador. Após mudanças no catálogo, uma entrada desatualizada
podia abrir outra escala, ficha externa ou rota retirada.

Agora ambos os grupos resolvem o identificador pelo mesmo catálogo de
aplicações completas usado pelo Filtro. O rótulo e a rota vêm da definição
atual, a entrada que saiu do catálogo não é mostrada e voltar a abrir um
instrumento atualiza o recente. Não são recomendações clínicas, e o modo
efêmero não lê nem mostra esses grupos. Preferências antigas continuam
legíveis; nenhum histórico clínico é alterado.

Ensaio local: `node tests/e2e/filter-shortcut-integrity.mjs` reproduziu
três atalhos em vez de um antes da mudança; depois verificou o nome, rota,
abertura do formulário e a limpeza em 390 e 1280 px. Sem dados reais.
Rollback: revert do commit; nenhum deploy ou migração necessário.
