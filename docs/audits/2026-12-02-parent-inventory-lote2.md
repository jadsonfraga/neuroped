# Lote 2: questionários parentais e precisão por sinais

Base da implementação: primeiro lote (100 fichas) sobre a main 8424b9c. Primeiro lote preservado byte a byte. O manifesto pesquisável está em [parentInventorySecondLot.json](../../client/src/data/parentInventorySecondLot.json): 52 novos questionários, 156 perguntas diretas aos responsáveis, 52 situações, 11 faixas entre 12 e 239 meses. Em cada registro há finalidade descritiva, período de recordação, contexto, sinal, faixa, comparadores do catálogo, referência temática e diferença operacional. O banco combinado contém 152 questionários; não modifica o catálogo clínico.

## Curadoria

A linha de base continha 846 registros, 349 opções no índice clínico, 385 sinais selecionáveis e 100 rascunhos parentais. O cruzamento por identificador, texto normalizado, área, idade e informante apontou recortes específicos. Similaridade textual apenas localiza comparadores; não demonstra equivalência ou ausência universal. O manifesto pode indicar um comparador geral e não um instrumento com itens idênticos. Não foram incluídos os 48 restantes: não havia neste lote recortes adicionais com diferença e fundamentação suficientemente documentadas. Não repetir conteúdos trocando apenas idade, objeto ou local. Alertas agudos pertencem ao fluxo clínico existente, não a instrumentos novos de revisão. Sinais sem instrumento apropriado permanecem explicitamente descobertos.

## Evidência e limites por referência

- [YC-PEM, PMID 25449189](https://pubmed.ncbi.nlm.nih.gov/25449189/), DOI 10.1016/j.apmr.2014.09.031 (localizado no Consensus e conferido no PubMed): diferencia contextos de participação e apoios na primeira infância.
- [PEM-CY, PMID 22014322](https://pubmed.ncbi.nlm.nih.gov/22014322/): fundamenta o recorte de participação e barreiras ambientais, não critérios etários para o banco. Uso conceitual, inclusive nos rascunhos que alcançam idades além da amostra original.
- [PEDI-CAT/Brasil, PMID 27333475](https://pubmed.ncbi.nlm.nih.gov/27333475/): atividades diárias e mobilidade na adaptação brasileira, sem importar itens e regras.
- [PROMIS Pediatric Sleep, PMID 29546286](https://pubmed.ncbi.nlm.nih.gov/29546286/): separação entre perturbação do sono e efeito diurno. Não sustenta diagnóstico nem limiar temporal destes itens.
- [PediEAT, PMID 28953526](https://pubmed.ncbi.nlm.nih.gov/28953526/): construto de dificuldades durante refeições, apenas como referência temática.
- [STARx-P, PMID 28941954](https://pubmed.ncbi.nlm.nih.gov/28941954/): perspectivas de quem responde no preparo para transição do cuidado. A partir de 18 anos, o relato do responsável é complementar, com concordância da própria pessoa.

O estudo das medidas originais não valida perguntas novas. Prévia exclusivamente sintética, sem escore, persistência, PDF, envio ou liberação para famílias. Para novos formulários escolares, exige que o responsável tenha acompanhado diretamente a situação e aceita “não sei” e “não houve oportunidade” sem converter em normalidade.

## Escolha, evidência técnica e rollback

No banco parental, compatibilidade de idade, contexto, finalidade descritiva e informante é aplicada antes da busca; termos curados distinguem início do sono, despertar noturno e despertar precoce. Fichas antigas sem contexto curado continuam pesquisáveis sem filtro de contexto, mas não são presumidas compatíveis ao escolher um contexto. Exibe lacunas por queixa, não força a seleção e limita indicação de prévia a 9 perguntas.

No Filtro Clínico Geral, “Escolha por sinais específicos” é uma seção independente do pódio existente. Usa candidatos já filtrados pelo motor clínico; exige idade exata e informante, descarta finalidade distinta quando definida, carga desconhecida, indisponibilidade e validação pendente. Cada opção adicional cobre pelo menos mais um sinal e não repete construto, até o teto existente de 100 itens verificados. As lacunas mostradas significam ausência de correspondência direta no conjunto escolhido, não ausência universal de instrumento. A evidência usada é proveniência tal como cadastrada, não nova verificação de validade de todos os instrumentos. O novo seletor não atua no fluxo de risco agudo. Não modifica pontuação, conteúdo licenciado, IDs, links ou dados históricos.

Bateria fixa de 12 perfis parentais sintéticos: antes, 3/12 resultados esperados e 3 sugestões inelegíveis (contexto, informante, finalidade); depois, 12/12 e zero sugestões inelegíveis nesses perfis. Em teste clínico isolado, uma escala fictícia cobre o início do sono em 24 itens; outra incompatível por idade, respondente, finalidade, validação pendente ou carga não é usada para preencher a lacuna. Ao disponibilizar fonte fictícia elegível, cobre os dois sinais em 48 itens. Não corresponde a medição de desempenho clínico com pacientes.

Reversão: reverter o commit do lote 2, mantendo o lote 1; sem migração ou dado gravado.
