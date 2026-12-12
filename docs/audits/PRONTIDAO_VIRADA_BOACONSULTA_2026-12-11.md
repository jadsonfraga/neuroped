# Prontidão para substituir o BoaConsulta — linha de base de 11/12/2026

Rodada 1 do PROMPT MESTRE. Documento de evidência; não altera código, dados,
configuração nem canais públicos. Atualizar a cada merge/deploy.

Legenda: **FATO** = observado com evidência citada; **INFERÊNCIA** = deduzido,
não provado; **RECOMENDAÇÃO** = proposta técnica, sem execução.

## 1. Limites desta verificação

- O proxy da sessão de agente bloqueia `neuroped.pages.dev` e
  `superneuroped.vercel.app` (HTTP 403 no CONNECT). O SHA servido foi provado
  pelos registros do pipeline (job `deploy-cloudflare` e status de commit), não
  por requisição direta desta sessão.
- Nenhum dado real de paciente foi acessado. Nenhuma ação em produção.
- Uso em tablet físico, leitor de tela manual e fluxo real do BoaConsulta:
  **não verificados**.

## 2. Deploy efetivo

| Alvo | SHA servido | Evidência | Estado |
|---|---|---|---|
| Cloudflare Pages (canônico) | `eb89883` (#1638) | run 48839008290 (saiu da fila após ~2 h): migrações D1 0046/0047 e anteriores, "Deploy para Cloudflare Pages", "Verificar publicação pública no Cloudflare", "Validar health autenticado do backend publicado", "Validar CORS restrito do mirror oficial" e "Verificar login (auth e2e)" = success; status `NeuroPed / Cloudflare production` = success 19:38 (antes: `efe20873`, 17:36) | FATO |
| Vercel (espelho) | `eb89883` | status `NeuroPed / Vercel production` em `eb89883` = success 18:41 (antes: `efe20873`, 17:30) | FATO: canônico e espelho no mesmo SHA |
| GitHub Pages (espelho secundário) | `f92a22c` (08:11, último sucesso) | de 16:53 a 22:03, nove runs seguidas na `main` terminaram canceladas (`efe2087`, `eb89883` parcial, `c392870`, `2fc035d`, `72cb183`, `4ffbaab`, `d2a5264`, `549baa1`, `1dc48d9`); `e70a9ae` em fila às 23:19 | FATO: espelho parado; causa abaixo |
| `main` HEAD | `c392870` (#1641, 19:43) | deploy run em fila; às 19:31 havia 304 runs em fila e 21 em execução no repositório | FATO: canônico um merge atrás da main |

FATO: às 18:40 havia ~270 execuções de CI em fila e 18 em andamento. As filas
vêm quase todas de `pull_request` de cerca de 40 PRs abertas e atualizadas
continuamente; o deploy da `main` concorre pelo mesmo pool de runners.

Instrumentação de SHA: `deploy-check.json` e `/api/version` existem e são
verificados no deploy. A #1662 (aberta) acrescenta a prova pós-deploy.

### 2.1 Causa do espelho GitHub Pages parado (FATO, verificado nos logs)

- `.github/workflows/deploy.yml` usava `concurrency: github-pages` com
  `cancel-in-progress: true`. Cada merge na `main` cancelava o deploy que já
  estava rodando. Com a fila de runners cheia (100–300 runs em espera) e merges
  a cada 5–40 min, nenhum deploy chegava ao fim.
- Exemplo: na run de `d2a5264`, `assert-main`, `status-pending`, `build` e
  `deploy-frontend` foram cancelados às 21:48. O job `verify-and-report` (`if:
  always()`) publicou então o status `failure` "Build ou validação técnica
  falhou", embora nada tivesse falhado: o SHA só foi substituído.
- Cloudflare e Vercel usam `cancel-in-progress: false` (um em execução e, no
  máximo, o mais novo pendente) e continuaram publicando no mesmo período.

Correção nesta PR: `cancel-in-progress: false` no Pages e uma asserção em
`tests/unit/workflow-governance.test.mjs` que exige o mesmo padrão nos três
deploys de produção. Prova local: a asserção falha com o YAML antigo e passa
com o novo; `npm run test:cloudflare-release` verde (34 testes). A correção só
vale para o espelho depois do merge; o efeito precisa ser conferido na
primeira run do Pages que terminar.

## 3. Conferência do marco histórico (item 2.4 do prompt)

| Afirmação | Resultado |
|---|---|
| #1634 (Amanda P1/P2) mergeada com `efe20873` | FATO |
| #1634 implantada | FATO (canônico e espelho, seção 2) |
| E2E das 17 faixas em andamento | FATO: 4 PRs concorrentes (#1635, #1637, #1642, #1643); na main há só a matriz unitária `tests/unit/amanda-faixas-17.test.ts` e E2E parcial por faixa em `tests/e2e/amanda.mjs` |
| Itens 1–20 do dossiê em correção | FATO: PRs abertas, várias duplicadas (seção 5) |
| Dependabot | FATO: 6 PRs abertas (#1602–#1607) |
| Agendamento público do BoaConsulta fechado | NÃO VERIFICADO (externo). No NeuroPed, `public-booking.ts` só oferece horário com `booking_enabled = 1` (padrão 0); o valor em produção não foi lido |

## 4. Quadro A–J

| Etapa | Condição atual | Evidência | Falha/lacuna | Sev. | Depende de | Próximo teste | Estado |
|---|---|---|---|---|---|---|---|
| A Acesso e segurança | Login, sessão e auth/me verificados no deploy; rate limit no código de login/cadastro/recuperação | deploy run 48830062379; `functions/api/auth/_rateLimit.ts` | `/api/health` público expõe readiness, blockers e configuração (requisito: resposta mínima); matriz servidor × rota × método × perfil não evidenciada por completo | Média | Decisão D-15 | Matriz de autorização negativa por perfil contra Functions locais | NÃO PRONTA |
| B Agenda (recepção) | #1638 recusa preço/modalidade/duração inválidos | commit `da7a77a` | Consulta passada no fuso (#1652) e leitura por aba (#1640) abertas; dia fictício completo da recepção não evidenciado; estado do `booking_enabled` em produção não lido | Alta | D-5 | E2E do dia fictício completo com recarga | NÃO PRONTA |
| C Pacientes e prontuário | Nascimento futuro recusado e arquivados fora da lista LIVE | commit `ad87002` | Desarquivar inexistente; exclusão definitiva sem decisão; deduplicação explícita não evidenciada | Alta | D-3 | Ciclo cadastrar → atender → arquivar → recuperar sintético | NÃO PRONTA |
| D Escalas | Correções GAD-7, SNAP-IV bruto e PHQ-A apenas em PRs abertas | #1645, #1654, #1656 | Nada disso está na main | Alta | D-2, D-6 | Respostas sintéticas com cálculo manual independente | NÃO PRONTA |
| E Amanda | P1/P2 implantado; `test:amanda` 27/27 na main | `efe20873`; seção 6 | E2E das 17 faixas não mergeado; dossiê 11/16/17/18 aberto (#1665, #1657) | Alta | D-1, D-8, D-10 | Um único E2E de 17 faixas no CI | NÃO PRONTA |
| F Ferramentas | Correções de curvas, dose, marcos e 404 apenas em PRs abertas | #1661 vs #1647–#1651 | Duplicidade entre PRs | Média | — | Entradas absurdas, vírgula e limites | NÃO PRONTA |
| G Documentos/PDF | Gate de PDF do PANT e âncoras mergeados | #1626, #1631 | PANT Studio (#1653) e impressão C1 (#1655) abertos; sem comparação sintética página a página registrada | Alta | Aprovação do Dr. | PDF sintético × texto aprovado, hash e reimpressão | NÃO PRONTA |
| H Navegação | Correções de dock, busca e 404 em PRs abertas | #1641, #1659, #1648, #1632 (conflitante) | Sem inventário antes/depois consolidado | Média | — | Dez ações principais em desktop, tablet e 320 px | NÃO PRONTA |
| I Dados, backup, LGPD | Ensaio de DR existe; smoke de saúde verde | `dr-mechanism-rehearsal` último sucesso **08/11/2026**; `production-health-smoke` success 17:36 | `clinical-lgpd-readiness-audit` falha: `LGPD_EXPORT_EXECUTION_NOT_VERIFIED`; DR não repetido após 43 migrações; contingência da recepção não documentada | Alta | D-3 | Novo ensaio de DR e exportação LGPD verificada | NÃO PRONTA |
| J Migração e virada | Ponte BoaConsulta em staging cifrado, sem promoção | `docs/AUDITORIA_BOACONSULTA_NEUROPED_2026-08-10.md` | Sem inventário autorizado, paralelo, checklist ou ensaio de reversão | Crítica | D-16 a D-19 | Migração sintética de ensaio | NÃO PRONTA (bloqueada por decisão) |

Conclusão: **nenhuma etapa está pronta**. O NeuroPed não substitui o
BoaConsulta nesta data; o BoaConsulta deve permanecer disponível.

## 5. Reconciliação das PRs abertas (RECOMENDAÇÃO)

Sobreposição medida por arquivos alterados (excluídos `docs/` e
`package*.json`). Nada foi fechado nem alterado.

| Tema | PRs | Recomendação |
|---|---|---|
| E2E Amanda 17 faixas | #1635, #1637, #1642, #1643 | **Executado com autorização do Dr. Jadson em 11/12:** mantida a #1642 (46 asserções, recarga, 6 viewports, pausa e descarte; local contra build da main `eb89883`: 38/38 rodadas OK nas 17 faixas, 310 s). Fechadas #1635, #1637 e #1643 (branches preservadas) |
| LIVE nascimento futuro / arquivados | #1636, #1644 | FATO: a main já valida por `shared/patientBirthDate.ts` em `live/patients/index.ts` e `[id].ts` (#1638). **#1636 fechada** com autorização (criaria um segundo validador, `shared/patient-birth-date.ts`; branch preservada). A #1644 só agrega o E2E `patient-safety-ui.mjs`: rebase e manter apenas o teste, se passar |
| Agenda | #1652 × #1664 (6 arquivos) × #1640 | Manter #1652 atômica; retirar agenda da #1664; rebase da #1640 |
| Escalas | #1645, #1654, #1656 × #1664 | Serializar #1645 → #1656 → #1654 (`phqa.tsx` em comum); retirar escalas da #1664 |
| Ferramentas | #1661 × #1649, #1651, #1648, #1647 | Escolher um dos lados: a #1661 agrega quatro temas; as `dot/*` são atômicas |
| Amanda dossiê | #1665 × #1657 × #1579, #1586, #1611, #1612 | Serializar por `Amanda.tsx`/`TabletExamCard.tsx`; #1579 e #1586 conflitantes desde 04/12 |
| PR monolítica | #1664 (52 arquivos, 6 domínios) | Contraria o AGENTS.md (PR atômica por domínio); dividir ou fechar em favor das atômicas |
| Conflitantes antigas | #1579, #1586, #1615, #1632, #1636, #1640 | Rebase ou encerramento |

Efeito operacional: cada push em PR duplicada dispara ~20 jobs e atrasa o
deploy da main (seção 2).

### 5.1 Execução autorizada às 23:23 UTC (resposta "Sim, pode fechar")

- Fechadas sem merge, com os branches preservados:
  - #1648, #1649, #1651 e #1659, cobertas pela #1661 (mesclada às 21:45; as quatro estavam em conflito com a `main`);
  - #1657, coberta pela #1678, aberta e não rascunho. A #1665, que antes cobria a #1657, foi fechada sem merge às 22:01 e substituída pela #1678.
- Ficam abertas #1647 (Marcos) e #1650 (Inventário), que não são duplicatas. Corrige a proposta anterior desta auditoria.
- Pontos únicos que podem ser recuperados dos branches fechados:
  - a 404 da #1648 leva visitantes a `VISITOR_HOME`;
  - os E2E `not-found-navigation.mjs`, `global-search-scope.mjs` e `curvas-growth-inputs.mjs`.
- Canceladas 12 execuções em fila de commits já substituídos nas PRs de `claude/jornada-familia-atividades-diretas`, `claude/modo-facil-resultado-protegido` e `claude/versao-pais-modo-facil`. O head atual de cada PR foi reconferido antes de cada cancelamento. Nenhuma execução da `main` ou de head atual foi tocada.

## 6. Linha de base local na main `eb89883`

| Comando | Ambiente | Duração | Resultado |
|---|---|---|---|
| `npm ci` | contêiner Linux, Node 22 | 20 s | exit 0 |
| `npm run test:amanda` | idem | 1 s | exit 0, 27/27 |
| `node tests/e2e/amanda-17-faixas.mjs` (arquivo da #1642 sobre a main) | idem, Chromium headless, build local | 310 s | exit 0, 38/38 rodadas em 17 faixas |
| `npm run verify:release` | idem | 754 s | exit 0 (inclui lint, check, testes clínicos, quick-wins, auditorias de bundle e visual, E2E de renderizador, EON e Amanda) |

## 7. Decisões (sem paralisar a execução)

| # | Tema | Opções | Consequência | Recomendação técnica | Responsável | Estado |
|---|---|---|---|---|---|---|
| D-1 | Estação não verbal/social aos 4 anos | incluir / manter fora | conteúdo clínico | Manter atrás de flag desligada até aprovação | Dr. Jadson | Pendente |
| D-2 | Corte SNAP-IV e escores | somas brutas / classificação | risco de rótulo clínico | Somente somas brutas até regra aprovada | Dr. Jadson | Pendente |
| D-3 | Exclusão definitiva e desarquivar | só arquivar / desarquivar / excluir | LGPD e perda de dados | Desarquivar reversível pode avançar; exclusão definitiva exige decisão jurídica | Dr. Jadson + jurídico | Pendente |
| D-4 | Persistir escore no prontuário/PDF | sim / não | documento clínico | Não persistir até aprovação | Dr. Jadson | Pendente |
| D-5 | Retroatividade na agenda | bloquear / permitir com motivo | histórico | Bloquear por padrão; exceção só com motivo e auditoria, se aprovada | Dr. Jadson | Pendente |
| D-6 | Vínculo de rascunho | paciente+data+respondente / rótulo sem vínculo | mistura de dados | Vincular por paciente, data e respondente | Dr. Jadson (rótulo) | Pendente |
| D-7 | CAPTCHA/WAF | Turnstile / só rate limit | abuso público | Turnstile nos endpoints públicos, mantendo rate limit | Admin Cloudflare | Pendente |
| D-8 | seededOrder | fixa / sorteada | reprodutibilidade | Semente registrada por sessão | Dr. Jadson | Pendente |
| D-9 | Idade corrigida | aplicar / não | faixa e conteúdo | Regra clínica | Dr. Jadson | Pendente |
| D-10 | TabletExamCard / EON trace/assembled | variantes | UX e registro | Manter atrás de flag | Dr. Jadson | Pendente |
| D-11 | Conteúdo e nome clínico de aba | — | rótulos clínicos | Ajuste puramente visual pode avançar | Dr. Jadson | Pendente |
| D-15 | `/api/health` mínima | manter / reduzir | cliente, 5 workflows e smokes leem campos de readiness | Migrar consumidores para `/api/version` e o go-live restrito a admin; só então reduzir. Mudança técnica, em etapas | Técnico | Proposta |
| D-16 | Escopo da migração | — | — | — | Dr. Jadson | Pendente |
| D-17 | Data de virada e critério de retorno | — | — | — | Dr. Jadson | Pendente |
| D-18 | Honorário | — | — | Não alterar | Dr. Jadson | Pendente |
| D-19 | Canais públicos | — | — | Marcação só pela recepção | Dr. Jadson | Pendente |
| D-20 | Deploy do espelho GitHub Pages | cancelar em andamento / serializar | nove cancelamentos seguidos e status falso de falha (seção 2.1) | Serializar, como Cloudflare e Vercel | Técnico | Implementada nesta PR |

`deploy-check`/`version`: resolvido tecnicamente (seção 2).

## 8. Próximo trabalho executável

1. Consolidar as duplicidades da seção 5 para liberar o CI e o deploy da `eb89883`.
2. Após o deploy, confirmar o SHA no canônico e no espelho e reclassificar.
3. Etapa I: reexecutar o ensaio de DR e investigar `LGPD_EXPORT_EXECUTION_NOT_VERIFIED`.
4. D-15: plano em etapas para reduzir `/api/health` sem quebrar o deploy.

Rollback deste documento: reverter o commit; não há efeito em runtime.
