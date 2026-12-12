# Bloqueio externo — fila de GitHub Actions, 12/12/2026

## Gate afetado

- Reconciliação serial das PRs: #1750 é a próxima PR de segurança. Head final enviado `b8cb2f527ee4a36d8a05f40b67cc555f8b745083`, base `c3108515802b095e5a361adad9b6691a42a4a071`, `mergeable=true`, `mergeable_state=blocked`.
- Às 20:50 UTC, os 22 workflows da #1750 estavam `queued`; `Test, Lint & Build` run `49024542503` e `Verify NeuroPed` run `49024542542`. Sem conclusão, é proibido declarar CI verde ou fazer merge.
- REST `/actions/runs?status=queued&per_page=1` retornou `total_count=462` às 20:50 UTC. O CI de push da `main`, run `49023978198`, estava `queued`; o deploy Cloudflare da `main`, run `49023978203`, estava `pending` para `c3108515`.
- Produção consultada diretamente: `/deploy-check.json` = `0d4530806d0f9cacd25d6fd57553ccce3d3edce4` (run `48989207566`, 16:03:48 UTC); `/api/version` = `0d45308`. A `main` ainda não estava servida.

## Ação exata e prova de resolução

1. Deixar a fila processar sem novo disparo. Só cancelar runs em fila cujo `head_sha` já não seja o head de nenhuma PR aberta; conferir esse estado imediatamente antes de cada cancelamento. Os 12 IDs candidatos constam em `RECONCILIACAO_PRS_2026-12-12.md`. Não cancelar deploy da `main` nem migração.
2. Este ambiente tem GitHub REST GET via conector, push Git e merge PR via conector. O conector não expõe cancelamento de workflow; `gh api` local está sem credencial válida. Portanto, nenhum run foi cancelado nesta sessão.
3. Provar a liberação quando todos os checks exigidos no **head atual** da #1750 estiverem `success`/conclusão aceitável, sem falha ou pendência; conferir head e base antes do squash merge. Depois, conferir `main` e os dois endpoints de versão no mesmo SHA e executar smoke sintético.

Não houve skip, retry, timeout ampliado, publicação paralela ou cancelamento de run.

## Releitura após avanço independente

- #1777 (contrato da API pública) foi atualizada e passou os gates locais, head `b35293994b4ab8217636a3257d9e9e07bdf2e2db`. REST: 16 workflows `queued`, 2 `pending`, incluindo `Test, Lint & Build` queued e `Verify NeuroPed` pending. Sem merge.
- Nova consulta REST encontrou 468 runs `queued`. #1750 continuava com 22 `queued`; ambas as PRs seguem abertas e `mergeable_state=blocked`.
- `main` permaneceu `c3108515802b095e5a361adad9b6691a42a4a071`, deploy run `49023978203` `pending`, enquanto os dois endpoints públicos ainda serviam `0d453080`.
- A prova desta reconciliação foi preservada na branch remota `reconcile/prs-20261212`, sem abertura de PR nem deploy novo.
