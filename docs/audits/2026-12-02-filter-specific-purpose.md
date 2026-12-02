Base de integração: main dba83eca83d0efe700299297302943bf1765ee64 (inclui PR #1502).

# Finalidade na escolha por sinais específicos

O seletor direto já exigia correspondência exata de finalidade, mas só recebia diagnóstico ou monitorização como finalidades explícitas do perfil geral. Isso impedia pedir triagem explícita e excluía seguimento do seletor quando o perfil geral informava monitorização.

No **Filtro clínico geral**, marque um sinal com idade exata e informante, abra **Escolha por sinais específicos** e escolha **Triagem**, **Monitorização** ou **Seguimento**. A opção inicial continua herdando a finalidade geral. A escolha explícita não muda o pódio geral, a URL, as preferências/sessão ou a classificação das escalas; “Limpar” restaura a opção inicial.

A lista direta reaplica o motor clínico no contexto escolhido, inclusive a regra pós-consulta, e então exige finalidade exata, a mesma cobertura, idade, informante e elegibilidade de aplicação. Itens pendentes permanecem fora; com a finalidade selecionada sem cobertura direta, o resultado fica vazio, sem substituto de outra finalidade.

Provas reproduzíveis:
- `node --import tsx --test tests/unit/filter-specific-choice.test.ts`: cenários fictícios de finalidade para o mesmo sinal e ausência de candidato direto.
- `node tests/e2e/parent-inventory-filter.mjs`: fluxo do filtro em 390 e 1280 px, finalidade local, sem alteração da URL ou links gerais.

Rollback: reverter o commit desta mudança. Não há migração nem modificação de catálogos, limites clínicos ou dados.
