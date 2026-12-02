# Histórico local BoaConsulta

A equipe acessa **Resumo pré-consulta → Abrir histórico da BoaConsulta (prévia local)**. O atalho abre outra aba sem carregar o ID, nome ou URL da ficha atual. A ferramenta aceita um ZIP de planilhas XLSX ou os arquivos XLSX extraídos. Confirme planilha, aba e colunas antes de pesquisar pelo identificador externo exato. Não use nome, CPF, telefone ou e-mail como identificador de junção.

A prévia mostra, na mesma linha do tempo, atendimentos explicitamente registrados, agenda histórica ou a conferir e prescrições históricas. Cada entrada inclui planilha e aba de origem. Não infere status de consulta, vínculo de responsável, uso atual de medicamento, quantidade de receitas a partir de linhas sem ID ou existência de anexos. O ID de paciente tem de ocorrer exatamente uma vez no cadastro; o mesmo ID de receita com datas/horas incompatíveis fica fora da prévia com contagem explícita. Linhas sem ID próprio continuam visíveis separadamente e não são agrupadas por ID de atendimento. Datas inválidas ficam fora e são contadas; não confundir uma prévia com o acervo original.

## Execução

- [x] Provar o contrato de unicidade, registro distinto de agenda e agrupamento conservador.
- [x] Implementar abertura ZIP/XLSX, conferência de colunas, leitura incremental e prévia local, sem transmissão ou persistência.
- [x] Testar via Chromium com ZIP sintético de 230.685 linhas de prescrição e 789.420.395 bytes de XML (perfil ampliado); provar última linha, ausência de agrupamento por ID do atendimento, limpeza e ausência de envio.
- [x] Testar a abertura pelo resumo pré-consulta com sessão sintética, sem encaminhar a identidade da ficha.
- [x] Confirmar no próprio Windows as chaves de paciente das planilhas de cadastro, atendimentos, agenda e prescrições. Não confundir o ID de atendimento com o ID de receita.
- [ ] Conferir o mapa das demais planilhas e reconciliar os IDs do BoaConsulta com os IDs do prontuário de destino.
- [ ] Deliberar separadamente se a clínica precisa de histórico persistente. Antes disso, não importar o acervo para prontuário ativo.

## Segurança e operação

CSP sem conexões, sem APIs, armazenamento do browser, download ou upload. A ferramenta abre fora do shell do service worker. Registros escolhidos são exibidos como texto; não há fórmulas, vínculo com a ficha ativa, movimentação na agenda, alterações no Bridge, novas dependências, migração ou secret. O diretório público é distinto do Bridge anterior para não acionar o workflow de provisionamento D1 do Bridge.

Perfil suportado: ZIP comum UTF-8, sem criptografia, até 256 MB, aberto em navegador com `DecompressionStream("deflate-raw")`; XLSX de até 96 MB cada (XML de aba até 192 MiB, ou 768 MiB somente para a seção Prescrições com os cabeçalhos reconhecidos; 500 mil linhas incluindo cabeçalho). Rejeita componentes incoerentes e checa CRC quando os lê integralmente. Valores de fórmula não são executados nem usados como vínculo. Até 12 itens exibidos por ID de receita, com trechos de até 360 caracteres. A conferência estrutural do ZIP real foi executada no Windows, com saída somente agregada. O ZIP não foi copiado ou transmitido e não houve gravação clínica.

Rollback: reverter o squash desta entrega, sem mudança de dados ou migração.
