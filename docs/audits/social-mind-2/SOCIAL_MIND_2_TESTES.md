# Testes do Social Mind 2.0

A comparação parte da `main` em `e811a4cb`. Os pipelines de release, isolamento, filtro e publicação passaram para esse commit. A auditoria LGPD já registrava a execução da exportação não verificada. [CI de referência](https://github.com/jadsonfraga/neuroped/actions/runs/47093540754) · [Auditoria de referência](https://github.com/jadsonfraga/neuroped/actions/runs/47096659855)

A branch incorpora `2ac63d7e`, que protege o prontuário contra a gravação de itens incompletos. [PR da correção](https://github.com/jadsonfraga/neuroped/pull/1517)

## Verificações do módulo

- `npm run test:social-mind` cobre inventário, identificadores únicos, meses inclusivos, domínios, distribuição, controle de falsa crença, filtros e representação entregue à tela da criança.
- `node tests/e2e/social-mind.mjs` cobre aplicação no navegador, controle profissional e responsividade.
- `node tests/e2e/social-mind-navigation.mjs` cobre as entradas do catálogo, Cogteste, TEA, filtro e página por idade.
- `node tests/e2e/prontuario-release-gate.mjs --social-mind` exercita o aplicativo, as Pages Functions compiladas e o D1 descartável com dados sintéticos.

## Resultados locais

| Verificação | Evidência |
| --- | --- |
| Integridade do banco e descoberta | 14 testes aprovados. |
| Chromium, tela profissional e infantil | Acesso por idade e perfis 1 e 2, código de retorno, controles, escolha pictórica, recusa, resolução de rascunho e Axe na tela infantil com 320 px e texto ampliado. |
| Chromium, catálogo e filtros | Cinco entradas abertas no build autenticado, com testes de 23, 24, 215 e 216 meses e repasse do contexto da ficha. Uma entrada genérica limpa a idade e o paciente anteriores. |
| Pages Functions e D1 descartável | 16 tarefas registradas antes do envio, recusa sem gravação, avaliação e documento privado preservados após nova sessão. Itens estáveis, versão do instrumento e escopo de paciente e clínica conferidos. |
| Regressão | `test:clinical`, `test:filter`, `test:interactive`, `test:cognitive`, `test:direct-track`, `audit:access` e `guard:open-access` aprovados nas verificações locais. |

A verificação de deploy e seus resultados ficam vinculados no PR e no [registro de publicação](SOCIAL_MIND_2_DEPLOY.md).

A execução de `npm run verify` passou pelos gates anteriores ao Lighthouse. O SNAP marcou 223 ms de tempo de bloqueio e interrompeu a execução. A auditoria isolada, com a mesma configuração, passou com 125 ms no SNAP e 123 ms no CARS. O limite é 160 ms. Build, renderizador, modo fácil, escalas de visitante, SNAP, auditoria do PIN, shell offline e guarda de baseline passaram na sequência. A auditoria de design passou com o baseline original de 214. [Auditoria de filtro do commit-base](https://github.com/jadsonfraga/neuroped/actions/runs/47111029937)
