# CI — re-run da frente Novidades (PR da rota pública, 18/12/2026)

Registro de incidente de infraestrutura no CI, no padrão do incidente da
Camada C (CI_RERUN_CAMADA_C_2026-12-18.md): os vermelhos da primeira rodada
NÃO são do diff. São mortes precoces de runner nos passos iniciais
(checkout/npm ci), antes de qualquer teste da frente executar.

## Evidência (rodada 1, head 96a55519)

Quatro jobs concluídos como `failure` em tempo incompatível com a carga
real de cada um — todos iniciados no mesmo minuto (00:33Z):

| Job | Duração | URL |
| --- | --- | --- |
| portal-alfabetizacao | 31 s | https://github.com/jadsonfraga/neuroped/actions/runs/50418875896/job/155563847526 |
| superpowers-proof | 62 s | https://github.com/jadsonfraga/neuroped/actions/runs/50418875502/job/155563845709 |
| Build & Lint | 123 s | https://github.com/jadsonfraga/neuroped/actions/runs/50418876182/job/155563848529 |
| TypeScript, catalog, access, identity, assets, clinical tests and build (Verify) | 173 s | https://github.com/jadsonfraga/neuroped/actions/runs/50418875790/job/155563846813 |

O Verify sozinho leva ~24 min quando executa (rodada da Camada C, mesmo
dia); portal-alfabetizacao roda npm ci + testes + e2e. Nenhum dos quatro
pode ter chegado aos testes em 31–173 s. Na mesma rodada, 20+ checks
passaram — intermitência de rede do runner, mesmo padrão dos jobs
155416319885/155416319064/155416318744/155416319156/155416318984 da
Camada C (github.com:443, RPC/curl 92, early EOF, git exit 128).

## Conduta

Este commit de registro re-dispara a rodada integral. Nenhum teste foi
enfraquecido, nenhum arquivo da frente foi alterado por causa dos
vermelhos. Se os mesmos jobs morrerem cedo de novo, a leitura do log de
um deles (navegador logado) nomeia o passo exato.

## Correção do registro (mesma noite, após leitura do comentário do PR Check)

A rodada 2 repetiu mortes precoces (portal-alfabetizacao 31 s pela 3ª vez;
Build & Lint 99 s; Verify 4 min 39 s; tenant-isolation 4 min 27 s), MAS o
comentário automático do PR Check (tabela de etapas) nomeou uma falha REAL
desta frente, que a primeira versão deste registro não podia ver sem o log:

- **Etapa "Acesso fail-closed" ❌** — o guarda independente
  `scripts/guards/validate-public-split.mjs` mantém o contrato exato das
  rotas públicas (`MUST_BE_PUBLIC`): uma rota nova na allowlist sem registro
  no contrato é rejeitada por desenho ("Rota pública não aprovada pelo
  contrato independente"). As demais etapas do PR Check passaram
  (TypeScript ✅, Build ✅, Lint ✅, Functions ✅, Conecta ✅, Clinical
  Core ✅, Agenda ✅, Migrations ✅).

**Correção na causa raiz:** `/novidades` e `/novidades-neuropediatria`
registradas em `MUST_BE_PUBLIC` com a justificativa da frente (página
editorial do PubMed, sem dado clínico) — o guarda volta a passar localmente
(38 rotas públicas exatas) sem nenhuma trava removida: o contrato continua
rejeitando qualquer rota pública não registrada.

Os demais vermelhos seguem com a assinatura de morte precoce de runner
(início no mesmo minuto, duração incompatível com a carga), sem relação
com esta correção; a rodada seguinte a este commit os reexecuta.
