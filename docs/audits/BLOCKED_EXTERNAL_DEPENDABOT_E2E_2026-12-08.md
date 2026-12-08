# Dependabot · bloqueio no gate E2E de release

Verificação em 8 de dezembro de 2026, na reconciliação de releases de `jadsonfraga/neuroped`.

| Sistema | Acesso necessário | Ação pendente | Impacto | Prova de conclusão |
| --- | --- | --- | --- | --- |
| GitHub Actions · Dedicated E2E account readiness | Administração dos segredos do contexto Dependabot para a conta técnica dedicada | Disponibilizar as credenciais técnicas ao fluxo autorizado ou aprovar uma execução equivalente que preserve as mesmas verificações | Seis atualizações de dependências continuam abertas e a versão em produção permanece com as dependências anteriores | O check confirma login, identidade, revogação e ausência de fallback administrativo no SHA avaliado |
| GitHub Actions · Verify NeuroPed no PR #1603 | Acesso aos logs completos do job de recuperação de persistência | Identificar a falha desse cenário com a atualização de Playwright e revalidar o PR | O PR de Playwright tem uma segunda falha além da conta E2E | O teste de recuperação em Chromium, Pages e D1 e o job completo passam no SHA avaliado |

As anotações dos seis PRs registram que o contexto do workflow não recebe `NEUROPED_E2E_EMAIL` e `NEUROPED_E2E_PASSWORD`. [#1602](https://github.com/jadsonfraga/neuroped/actions/runs/47818261498/job/146625852140) · [#1603](https://github.com/jadsonfraga/neuroped/actions/runs/47818291523/job/146625960084) · [#1604](https://github.com/jadsonfraga/neuroped/actions/runs/47818317283/job/146626046738) · [#1605](https://github.com/jadsonfraga/neuroped/actions/runs/47818335113/job/146626106674) · [#1606](https://github.com/jadsonfraga/neuroped/actions/runs/47818353392/job/146626171771) · [#1607](https://github.com/jadsonfraga/neuroped/actions/runs/47818370844/job/146626233312)

A etapa `Require clinical persistence recovery in Chromium, Pages and D1` também falhou no #1603. A API do GitHub informou a etapa e o código de saída, e o download do log completo retornou HTTP 403. [Verify NeuroPed do #1603](https://github.com/jadsonfraga/neuroped/actions/runs/47818291644/job/146625959964)
