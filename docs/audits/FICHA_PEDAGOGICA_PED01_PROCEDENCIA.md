# Ficha pedagógica autoral — PED-01: idade, faixa, escolaridade e origem por item

Escopo: PR 2 da sequência de avaliação direta. Não trata Ditado e Leitura (PR 1), rotas, autenticação, autorização, API, D1 nem o componente `SaveToPatient`.

## Base e inventário

- Base: `origin/main` = `90252876808cb5ec06806fff701bd3b676f41213`.
- Branch: `claude/tde2-ficha-procedencia-ped01`. O SHA do commit desta PR está na descrição da PR.

| Achado | Situação | Evidência |
|---|---|---|
| PED-01: criança de 7 anos com a faixa de 12–14 inicia sem aviso | Reproduzido (RED) | Cenário 1 do E2E de procedência falhou em main: o início não era bloqueado |
| Registro salvo com a faixa no lugar da idade (`patientAge` = "12-14 anos") | Reproduzido por leitura de código | main: `patientAge={ageGroupMeta.range}` |
| Idade vazia inicia a aplicação | Reproduzido (RED) | Cenário 3 do E2E de procedência |
| Resposta pontuada (0, 1, 2) sem origem da informação | Reproduzido por leitura de código | main não tem campo de origem |
| Registros antigos sem marca de origem | Reproduzido (RED) | Cenário 1 do E2E de origem legada: a contagem de rótulos não foi 2 |
| Gravação automática no resultado | Não reproduzida | `SaveToPatient` grava só no clique (`handleSave`). Cenários "nenhuma gravação" passaram em main, como guardas |
| Relatório anexo citado no prompt | Não aplicável a esta PR; o caso de PED-01 foi verificado no código e no navegador | Ver PR 1 |

## Registros antigos (histórico verificado)

- Antes de `993e111c`, a ficha salvava com título "TDE-2 Adaptado", sem `instrumentId` nem versão. O ID derivado é `tde-2-adaptado` e a versão é o padrão `client-v1`.
- Nesses registros, `patientAge` guarda a faixa (ex.: "8-9 anos"), não a idade da criança.
- Por isso, o rótulo "Origem não registrada" usa `instrumentId = tde-2-adaptado` e versão diferente de `ficha-pedagogica-v2`.

## RED → GREEN

| Prova | RED (main) | GREEN (esta PR) |
|---|---|---|
| Unitária: `ficha-pedagogica-procedencia` | 0/6 (funções ausentes e fiação ausente) | 6/6; com `ficha-pedagogica-autoral`, 8/8 |
| E2E de procedência: `ficha-pedagogica-procedencia.mjs` | 3/9 (falham idade fora da faixa, justificativa, idade ausente, origem e contexto) | 9/9 |
| E2E de origem legada: `ficha-pedagogica-origem-legada.mjs` | 1/3 (contagem de rótulos diferente de 2; aba completa sem rótulo) | 3/3 |
| E2E existente: `ficha-pedagogica-autoral.mjs` | Não executado em main após o ajuste; não estava em CI | Ajustado para idade e origem; as asserções de estado e do PDF foram mantidas; exit 0 |

No E2E existente, a asserção do texto do item passou a exigir o sufixo de origem ("Não consegue · origem: observada pelo profissional"). Isso é mais específico, não menos.

## Gates

| Comando | Saída |
|---|---|
| `node --import tsx --test tests/unit/ficha-pedagogica-procedencia.test.ts tests/unit/ficha-pedagogica-autoral.test.ts` | 0 |
| `npm run check` | 0 |
| `npm run lint` | 0 |
| `node tests/unit/workflow-governance.test.mjs` | 0 |
| `node --import tsx --test tests/unit/route-guard-policy.test.ts tests/unit/featured-navigation.test.ts` | 0 |
| `npm run test:known-routes` | 0 |
| `npm run validate:public` | 0 |
| `npm run audit:access` | 0 |
| `npm run guard:open-access` | 0 |
| `npm run audit:navigation` | 0 |
| `npm run test:patient-safety` (inclui a segurança estática da interface do paciente) | 0 |
| `npm run test:filter` (inclui o unitário da ficha) | 0 |
| `npm run test:e2e:ficha-pedagogica-procedencia` | 0 (9/9) |
| `npm run test:e2e:ficha-pedagogica` | 0 |
| `npm run test:e2e:ficha-origem-legada` | 0 (3/3) |
| `npm run build` | 0 |

Não executados: tablet físico, celular, jornadas de Ditado e Leitura (PR 1, outra branch) e os gates de Amanda, OBS-10 e jornada de exame. Nenhum arquivo desses domínios foi alterado.

## Controles que permaneceram iguais

- `SaveToPatient`: sem alteração. As props são as mesmas (`scaleName`, `responses`, `instrumentId`, `instrumentVersion`, `observational`, `patientAge`). Só o valor de `patientAge` mudou.
- Gravação: continua exclusivamente no clique do botão. Não há efeito que grave na página (teste estático e cenários "nenhuma gravação").
- Versão e identificador: `ficha-pedagogica-v2` e `tde-2-adaptado` mantidos.
- Rotas, guarda de acesso, autenticação, autorização, API, Pages Functions e D1: sem alteração.
- Armazenamento: nenhum uso novo.
- Itens clínicos (`AGE_DATA`) e textos dos itens: sem alteração.
- `scripts/lib/synthetic-clinical-api.mjs`: única mudança é a opção retrocompatível `assessments` (padrão: a semeadura atual).

## O que muda no registro salvo

- `patientAge` passa a ser a idade da criança ("7 anos"). Antes era a faixa do material.
- Três linhas de contexto, cada uma com pergunta própria: "Contexto · idade cronológica", "Contexto · faixa do material" (com a justificativa, quando houver) e "Contexto · escolaridade" ("Não informada" quando vazia).
- Cada item pontuado traz a origem no texto: "Consegue · origem: observada pelo profissional". Itens "Não observado" e sem registro não recebem origem.
- Revisão parcial continua permitida. Toda resposta pontuada precisa de origem antes da revisão.

## Rollback

Reverter o commit desta PR com `git revert`. Ele remove o workflow, o script e os ajustes. Não há migração e nenhum dado existente é alterado. Registros já salvos com o novo formato continuam válidos como texto.

## Riscos e lacunas (não resolvidos nesta PR)

1. **Política clínica da faixa incompatível.** A justificativa libera qualquer faixa fora da idade, sem limite. Manter, restringir ou bloquear é decisão médica.
2. **Origem como texto.** A origem vai dentro do texto da resposta, porque o esquema do `SaveToPatient` não tem campo estruturado. Consultar por origem exige interpretar texto. Um campo estruturado exigiria mudança de API e D1, fora do escopo.
3. **Idade dos registros antigos.** `patientAge` antigo guarda a faixa. A idade de um registro legado não é confiável. Não corrigi, porque isso exigiria gravação automática, o que a PR proíbe.
4. **Registros legados no modo local.** Resultados locais sem `instrumentId` não recebem o rótulo.
5. **Duplicação de faixas.** `AGE_BAND` repete os IDs de `AGE_GROUPS`. Mantê-los sincronizados é manutenção manual.
6. **Opções de origem e textos de contexto** são decisões de desenho. Precisam de revisão clínica.
7. **Não testado em dispositivo.** Tablet físico e celular não foram usados. Os testes rodam em Chromium com API simulada.
8. **Registro legado real.** A prova do rótulo usa um registro sintético injetado na API simulada, não um registro salvo de verdade.
9. **Conteúdo clínico dos itens** não foi revisado nesta PR.
10. **Sem issue de rastreamento vinculada.** O AGENTS.md pede uma; não foi encontrada e não criei uma.

## Correção posterior: justificativa vinculada à seleção

Seguimento do [PR #1621](https://github.com/jadsonfraga/neuroped/pull/1621). Trocar a idade cronológica
ou a faixa escolhida descarta a justificativa anterior. Voltar à faixa anterior não
a restaura. Editar somente a escrita da mesma idade numérica não invalida o texto.
A regra de elegibilidade da ficha, a procedência das respostas e o contexto já congelado
no início da aplicação não mudam.

Na base `070171a`, os dois novos cenários retornaram RED (9/11); com a correção,
os 11 passaram no Chromium com API simulada e dados exclusivamente sintéticos.
Passaram também a ficha autoral com PDF e os três cenários de origem legada.
Não houve gravação em prontuário real, teste em dispositivo físico ou migração.

Reversão: `git revert <commit-da-correção>` restaura o comportamento anterior sem
reescrever registros existentes.
