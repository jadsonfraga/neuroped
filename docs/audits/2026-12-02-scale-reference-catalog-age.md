# Catálogo de referência: faixa etária explícita

A aba de referência truncava todos os limites do catálogo principal em 216
meses, mas usava outros limites na lista de contingência. Idades sem informação
numérica correspondiam a todas as faixas; fichas com unidades explícitas eram
renderizadas com “anos” acrescentado ao final.

Esta mudança é só da listagem de referência. O controle 18–19 anos completos
abrange 216–239 meses e só encontra um instrumento quando a faixa declarada na
sua ficha coincide com parte da faixa selecionada. Isso não é indicação clínica
para todas as idades da faixa. Texto ausente ou que depende de versão, idade
corrigida ou regras etárias adicionais exige revisão individual; a ficha
permanece pesquisável sem filtro etário. O filtro clínico geral mantém o seu
catálogo curado e seus critérios de segurança, sem importar esta interpretação
textual. Não mudam itens, acervos, normas, escores nem licenciamento.

Teste de navegador com catálogo local real:
`node tests/e2e/catalog-scale-age.mjs`, em 390 e 1280 px. A espera por uma
faixa de 18–19 falhava na versão anterior; a versão corrigida também testa
faixa documental que inclui 19 anos, remoção de idade indeterminada da
seleção, sufixo correto, reset e ausência de rolagem horizontal.

Reversão: revert do commit, sem migração, dados clínicos ou ajustes de produção.
