# Filtro: troca de aba não é troca de perfil

O Filtro Geral só lia a URL ao montar. Uma mudança de link na mesma tela
podia manter a idade e as escalas do perfil anterior, mesmo com uma idade
inválida explícita no link. A aba Geral agora reinicializa quando os filtros
da URL mudam por navegação, inclusive Voltar/Avançar. Trocar só de subaba
não reinicializa: preserva a busca privada e demais critérios na sessão.
O espelho que o próprio filtro escreve não gera navegação nem reabre a tela.

Um link diferente hidrata todos os critérios no primeiro render e não
empresta valores do perfil anterior. Idade inválida continua bloqueando
recomendações. Critérios estruturados continuam no link; texto livre não.

Navegador local: `node tests/e2e/filter-tab-profile.mjs`, 390 e 1280 px, com
navegação por Geral, REGULA, Acervo, link de idade inválida e histórico.
Antes, a idade a conferir não aparecia após trocar o link na mesma tela.
Reversão: revert do commit. Sem banco, migração ou alteração clínica.
