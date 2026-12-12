# Reconciliação de PRs — snapshot REST de 12/12/2026

> Inventário de trabalho, não autorização de merge. Snapshot às 20:35 UTC. Nenhuma branch foi apagada e nenhuma PR foi fechada por este inventário.

## Estado de publicação e fila

- `main`: `bd2a0e071b1c7a5b36e6eda6f260113ba0cd4c25` (#1747).
- Cloudflare `/deploy-check.json`: `0d4530806d0f9cacd25d6fd57553ccce3d3edce4`; `/api/version`: `0d45308`.
- GitHub Actions REST: 297 `queued`, 18 `in_progress`, 11 `pending`. CI da `main` run `49020910914` com Build & Test e Code Quality `queued`; deploy Cloudflare `49020910915` `pending`.
- REST via conector GitHub. `gh api` indisponível: `GH_TOKEN` inválido e `gh` sem login ao removê-lo. O conector não oferece cancelamento de runs; nenhuma run foi cancelada.

## Inventário por head atual no snapshot

Checks: sucesso/falha/pendente/pulado (total REST). `mergeable_state=unknown` indica cálculo pendente, não aprovação. Destino B? é hipótese; não fechar sem cherry-pick/diff, comentário e registro final.

| PR e título | branch / SHA head | draft / base | mergeable / state | checks S/F/P/K (total) | domínio | última atividade UTC | destino de trabalho |
|---|---|---|---|---|---|---|---|
| #1783 fix(pwa): offline honesto com allowlist de cache | `feat/pwa-offline-honesto` / `250a4be08d94` | não / `feat/pwa-atualizacao-segura` | true / unstable | 0/0/10/0 (10) | Android/PWA | 2026-12-12T20:30:14Z | A? merge após prova |
| #1782 fix(pwa): atualizacao sem interromper avaliacao | `feat/pwa-atualizacao-segura` / `df89b278b766` | não / `feat/pwa-manifesto-coerente` | true / unstable | 0/0/10/0 (10) | Android/PWA | 2026-12-12T20:29:00Z | A? merge após prova |
| #1781 fix(pwa): manifesto coerente, maskable com safe-zone e precache enxuto | `feat/pwa-manifesto-coerente` / `71b530f398b1` | não / `main` | true / blocked | 0/0/25/1 (26) | Android/PWA | 2026-12-12T20:27:42Z | A? merge após prova |
| #1780 feat(android): segurança de dados item a item, ficha completa e ativos da loja | `feat/android-play-auditoria-dados` / `cc37642d9429` | não / `main` | true / blocked | 0/0/11/0 (11) | Android/PWA | 2026-12-12T20:24:01Z | A? merge após prova |
| #1778 feat(renderizador): reimpressão idêntica + checklist de virada (sucessora da #1672, atualizada com a main) | `claude/reimpressao-hash-sucessora` / `7e5f6bfd9158` | não / `main` | true / blocked | 0/0/23/1 (24) | documentos | 2026-12-12T20:19:01Z | A? merge após prova |
| #1777 test(etapa-a): contrato da superfície pública da API com middleware real | `test/etapa-a-superficie-publica-api` / `b1ae6ae225a3` | não / `main` | true / blocked | 0/0/19/0 (19) | CI | 2026-12-12T20:12:28Z | A? merge após prova |
| #1776 ci(fila): execução obsoleta de PR é substituída pelo push novo, sem tocar na main | `claude/actions-concurrency-pr` / `d10001c12971` | não / `main` | true / blocked | 1/0/41/1 (43) | CI | 2026-12-12T20:18:58Z | A? merge após prova |
| #1775 test(producao): smoke publicado confere manifesto PWA e ícone maskable | `test/pwa-smoke-producao` / `164a629ab764` | sim / `feat/pwa-icones-maskable-id` | true / clean | 0/0/0/1 (1) | Android/PWA | 2026-12-12T19:23:45Z | A? merge após prova |
| #1774 docs(android): segurança dos dados, roteiro de assinatura, atos do titular e gráfico 1024×500 | `docs/play-seguranca-dados-lancamento` / `cbd780d86d3a` | sim / `main` | true / blocked | 1/0/9/1 (11) | Android/PWA | 2026-12-12T19:59:47Z | B? #1780 |
| #1773 feat(pwa): convite de instalação discreto com caminho do iPhone/iPad | `feat/pwa-convite-instalacao-plataforma` / `5e6fce22a225` | sim / `main` | true / unstable | 9/0/8/1 (18) | Android/PWA | 2026-12-12T20:10:34Z | A? merge após prova |
| #1772 feat(pwa): id estável e ícones maskable com área segura | `feat/pwa-icones-maskable-id` / `10f86ade90e8` | sim / `main` | true / unstable | 12/0/3/1 (16) | Android/PWA | 2026-12-12T20:35:18Z | B? #1781 |
| #1771 Super NeuroPad: busca visual sem cartões duplicados durante a partida | `fix/super-neuropad-chaves-busca-circuito` / `24229d4f8dd1` | sim / `main` | true / unstable | 15/0/1/1 (17) | escalas | 2026-12-12T20:02:40Z | A? merge após prova |
| #1770 feat(pre-pos): PRE em prosa e resumo pos-consulta da familia com trava de aprovacao | `feat/pre-pos-consulta-prosa-20261212` / `42dd141fcaf4` | não / `main` | true / unstable | 26/0/1/0 (27) | documentos | 2026-12-12T19:55:57Z | A? merge após prova |
| #1769 feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada (reconcilia #1672) | `reconcile/pr1672-reimpressao-v2` / `b2b6ce93ed38` | não / `main` | true / unstable | 23/0/1/0 (24) | documentos | 2026-12-12T19:33:33Z | B? #1778 |
| #1768 Amanda: camada de rigor do Circuito 60 (protocolo v1.1, calibração, QC, auditoria, treinamento) | `feat/circuito-amanda-60-rigor` / `8201e24f2453` | não / `feat/circuito-amanda-60` | true / clean | 9/0/0/0 (9) | Amanda | 2026-12-12T18:11:10Z | A? merge após prova |
| #1767 feat(recepção): lembrete de consulta próxima gerado pela recepção, manual e sem duplicar | `feat/recepcao-lembrete-20261212` / `da29504841f3` | não / `main` | true / unstable | 29/0/1/1 (31) | agenda | 2026-12-12T19:42:45Z | A? merge após prova |
| #1766 Amanda: governança do Circuito 60 (versão, qualidade, faixa, trilha, treino) | `claude/circuito60-governanca-1797098606` / `d764893f164a` | sim / `main` | true / unstable | 14/0/1/1 (16) | Amanda | 2026-12-12T20:32:10Z | B? #1768 |
| #1765 feat(pant): auditoria 5-A e aprovação ligada ao hash antes do PDF definitivo | `feat/pant-fluxo-aprovacao-hash-5a` / `af9d6eaee524` | não / `main` | true / unstable | 23/0/1/0 (24) | documentos | 2026-12-12T19:30:47Z | A? merge após prova |
| #1764 feat(fotos): fotos profissionais aprovadas nas posições combinadas, sem desconfigurar | `feat/fotos-aprovadas-20261212` / `f78313d0c090` | não / `main` | true / blocked | 0/0/25/0 (25) | identidade | 2026-12-12T20:24:07Z | A? merge após prova |
| #1763 feat(pragmática): nexo das 48 cenas com a avaliação por faixa etária | `feat/pragmatica-nexo-avaliacao` / `2cf43fa5da74` | não / `feat/pragmatica-cenas-animadas` | false / dirty | 0/0/0/0 (0) | escalas | 2026-12-12T20:35:01Z | A? merge após prova |
| #1762 feat(fotos): fotografia profissional aprovada como melhoria aditiva, sem desconfigurar | `feat/fotos-profissionais-aditivo` / `1d4ac5dd75c0` | não / `main` | true / unstable | 19/0/1/1 (21) | identidade | 2026-12-12T18:46:22Z | B? #1764 |
| #1761 fix(identidade): identidade pública única, contato/lista de espera sem reserva (v5) | `fix/identidade-publica-v5` / `950e65863093` | não / `main` | true / unstable | 40/0/1/3 (44) | agenda | 2026-12-12T18:20:54Z | A? merge após prova |
| #1760 docs(virada): plano alinhado aos critérios vigentes (NO-GO, paralelo 5 dias, Mevo) | `docs/virada-plano-criterios-20261212` / `0636734d4e80` | sim / `main` | true / unstable | 11/0/1/1 (13) | docs | 2026-12-12T18:32:45Z | A? merge após prova |
| #1758 fix(lista-de-espera): pedido público sem segunda linha no reenvio e com teto por origem | `claude/project-thread-b8dud5` / `55cbbb9748ec` | não / `main` | true / clean | 24/0/0/2 (26) | agenda | 2026-12-12T18:19:59Z | A? merge após prova |
| #1757 feat(pragmática): cenas animadas com enredo por faixa etária e registro de compreensão | `feat/pragmatica-cenas-animadas` / `83a183c76b3f` | não / `main` | true / blocked | 1/0/26/0 (27) | escalas | 2026-12-12T20:04:14Z | A? merge após prova |
| #1756 Amanda: matriz observacional de cinco domínios atrás de flag | `feat/circuito-amanda-60` / `16841e4846e3` | não / `main` | true / unstable | 23/0/1/0 (24) | Amanda | 2026-12-12T18:52:06Z | A? merge após prova |
| #1754 Circuito Amanda 60: piloto de preparo e revisão na rota existente | `dot/circuito-amanda-60-base` / `6a17b015094d` | sim / `main` | true / unstable | 35/0/1/2 (38) | Amanda | 2026-12-12T19:23:16Z | B? #1756 |
| #1753 Amanda: manter a prévia temporária fora do prontuário | `dot/amanda-previa-sem-gravacao` / `73ac3da85704` | não / `main` | true / blocked | 0/0/16/0 (16) | Amanda | 2026-12-12T20:15:11Z | A? merge após prova |
| #1752 fix(pacientes): recusar cadastro duplicado por nome e nascimento (409) | `fix/paciente-duplicado-nome-nascimento` / `a05a2432f127` | não / `main` | true / unstable | 23/1/1/0 (25) | pacientes | 2026-12-12T19:03:36Z | A? merge após prova |
| #1751 Etapa G: avisar na folha quando a leitura da recepção não foi atualizada | `dot/virada-contingencia-leitura` / `28b1b18c5e51` | não / `main` | true / unstable | 16/0/1/0 (17) | avisos | 2026-12-12T17:27:32Z | A? merge após prova |
| #1750 fix(security): remove erro bruto dos logs de pacientes LIVE | `fix/live-patient-error-log-redaction-20261212` / `f9f16f5207e3` | não / `main` | true / unstable | 24/0/1/1 (26) | segurança/privacidade | 2026-12-12T17:33:13Z | A? merge após prova |
| #1749 Etapa D: ICED-8 não trata idade padrão legada como confirmada | `dot/virada-iced-idade-legado` / `116bfd23bee4` | não / `main` | true / clean | 18/0/0/0 (18) | escalas | 2026-12-12T17:06:59Z | A? merge após prova |
| #1748 Etapa I: impedir duplicação na conciliação da agenda por origem | `dot/virada-id-origem` / `725851ba4e8a` | não / `main` | true / clean | 14/0/0/0 (14) | conciliação | 2026-12-12T17:15:44Z | A? merge após prova |
| #1745 Super NeuroPad: comandos da aplicadora exigem segurar 1 s | `claude/super-neuropad-adult-controls` / `576c29760c82` | não / `main` | true / blocked | 0/0/17/0 (17) | escalas | 2026-12-12T20:30:27Z | A? merge após prova |
| #1744 feat(privacidade): exclusão de conta com página pública e solicitação autenticada | `feat/exclusao-de-conta-privacidade` / `47f46b42e1da` | não / `main` | true / unstable | 31/0/2/1 (34) | segurança/privacidade | 2026-12-12T20:10:24Z | A? merge após prova |
| #1741 fix(privacidade): backup exportado de pacientes sai cifrado por senha | `fix/backup-cifrado` / `64cafc94758a` | sim / `main` | true / unstable | 10/0/14/1 (25) | segurança/privacidade | 2026-12-12T20:25:31Z | A? merge após prova |
| #1738 fix(aviso): 'Uso educativo' só nas áreas públicas; área profissional ganha aviso próprio | `fix/aviso-educativo-x-profissional` / `9691f0ad91ab` | sim / `main` | true / blocked | 16/0/10/1 (27) | identidade | 2026-12-12T19:23:41Z | A? merge após prova |
| #1704 Reconciliar #1677 com main e preservar foco no tablet | `dot/reconciliar-1677-foco-tablet` / `4a8ffdb69721` | sim / `main` | false / dirty | 38/4/0/5 (47) | multidomínio | 2026-12-12T11:13:34Z | A? merge após prova |
| #1677 fix: falhas altas e médias dos testes fictícios de 2026-12-11 (substitui #1664) | `fix/altas-medias-2026-12-11-v3` / `a07e2a8a3bdd` | não / `main` | false / dirty | 41/2/0/4 (47) | multidomínio | 2026-12-11T22:39:25Z | B? #1704 |
| #1673 fix(agenda): check-in/falta só no dia da consulta e vínculo de prontuário sem sobrescrita | `fix/pronto-bc-dia-clinica` / `45140b27e857` | não / `main` | false / dirty | 23/2/0/1 (26) | agenda | 2026-12-11T20:08:22Z | A? merge após prova |
| #1672 feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada BoaConsulta (G/I/J) | `feat/gij-documento-backup-virada` / `f9dd99fe4198` | não / `main` | false / dirty | 22/0/0/0 (22) | documentos | 2026-12-11T22:31:32Z | B? #1778 |
| #1658 Pré-consulta: mostrar intake pendente, último diário e falhas de leitura | `dot/issue-1380-preconsulta-metadados` / `22ab7f26a223` | sim / `main` | false / dirty | 22/1/0/3 (26) | pacientes | 2026-12-11T21:11:18Z | A? merge após prova |
| #1655 Receita C1: identificar corretamente a via impressa sem assinatura eletrônica | `dot/auditoria-11dez-c1-impressao-transparente` / `21f3ed415d6a` | sim / `main` | true / clean | 14/0/0/1 (15) | documentos | 2026-12-11T20:03:09Z | A? merge após prova |
| #1654 PHQ-A: mostrar respostas uma vez e preservar a trava do item 9 | `dot/auditoria-11dez-phqa-resposta-unica` / `d61af9126bc9` | sim / `main` | false / dirty | 13/0/0/1 (14) | escalas | 2026-12-11T18:28:01Z | A? merge após prova |
| #1653 PANT Studio: separar rascunho local da emissão oficial | `dot/auditoria-11dez-pant-studio-revisao` / `fccca454e24c` | sim / `main` | true / clean | 13/0/0/1 (14) | documentos | 2026-12-11T18:28:19Z | A? merge após prova |
| #1652 fix(agenda): recusar consulta manual passada no fuso da clínica | `fix/agenda-future-20261211` / `32e88b164106` | sim / `main` | false / dirty | 25/0/0/1 (26) | agenda | 2026-12-11T19:05:27Z | A? merge após prova |
| #1650 Inventário: rastrear revisão pelo dia, branch e SHA | `dot/auditoria-11dez-rastreabilidade` / `c9af6c9a8369` | sim / `main` | true / clean | 13/0/0/1 (14) | CI | 2026-12-11T20:12:49Z | A? merge após prova |
| #1647 Marcos: iniciar observações como não avaliadas | `dot/auditoria-11dez-marcos-nao-avaliados` / `e1e9c62ff69e` | sim / `main` | true / clean | 13/0/0/1 (14) | escalas | 2026-12-11T20:37:18Z | A? merge após prova |
| #1646 Catálogo: alcançar todos os resultados do filtro | `dot/auditoria-11dez-catalogo-previa` / `848fa19e525d` | sim / `main` | true / clean | 14/0/0/1 (15) | escalas | 2026-12-11T20:37:17Z | A? merge após prova |
| #1645 fix(scales): show GAD-7 score and SNAP-IV raw totals without duplicate answers | `fix/scale-results-20261211` / `c2b3e9100e87` | sim / `main` | false / dirty | 21/0/0/1 (22) | escalas | 2026-12-11T18:19:38Z | A? merge após prova |
| #1644 fix(patients): bloquear nascimento futuro e ocultar arquivados no LIVE | `fix/live-patient-safety-20261211` / `e4ec195b15f0` | sim / `main` | true / clean | 25/0/0/1 (26) | pacientes | 2026-12-11T18:38:14Z | A? merge após prova |
| #1615 test: exigir E2E completo dos questionários remotos no release | `fix/remote-scale-e2e-release-gate` / `a25b3d00d375` | não / `main` | false / dirty | 20/3/0/0 (23) | CI | 2026-12-09T13:44:17Z | A? merge após prova |
| #1614 Cliente Zero: conecta a primeira palavra à devolução escolar | `dot/cliente-zero-duas-consultas` / `a34353799ab7` | sim / `main` | true / clean | 16/0/0/1 (17) | documentos | 2026-12-09T13:29:45Z | A? merge após prova |
| #1612 Amanda PR B: capítulos de acolhimento fora do estímulo | `codex/amanda-experience-b` / `96e1c158dbbe` | sim / `codex/amanda-operation-a` | true / clean | 1/0/0/1 (2) | Amanda | 2026-12-08T19:27:25Z | A? merge após prova |
| #1611 Amanda PR A: orientação de acesso e recursos por etapa | `codex/amanda-operation-a` / `300b1d523d17` | sim / `main` | false / dirty | 14/0/0/1 (15) | Amanda | 2026-12-08T19:27:28Z | A? merge após prova |
| #1607 chore(deps): bump @signpdf/signpdf from 4.0.0 to 4.1.0 | `dependabot/npm_and_yarn/signpdf/signpdf-4.1.0` / `d9cc77979b40` | não / `main` | true / blocked | 20/1/0/0 (21) | deps | 2026-12-07T12:34:51Z | A? merge após prova |
| #1606 chore(deps): bump @types/bcrypt from 5.0.2 to 6.0.0 | `dependabot/npm_and_yarn/types/bcrypt-6.0.0` / `938b369bc63d` | não / `main` | true / blocked | 20/1/0/0 (21) | deps | 2026-12-07T12:36:31Z | A? merge após prova |
| #1605 chore(deps): bump postgres from 3.4.9 to 4.2.0 | `dependabot/npm_and_yarn/postgres-4.2.0` / `9bacf9875960` | não / `main` | true / blocked | 20/1/0/0 (21) | deps | 2026-12-07T12:21:52Z | A? merge após prova |
| #1603 chore(deps): bump playwright from 1.64.1 to 1.65.2 | `dependabot/npm_and_yarn/playwright-1.65.2` / `d53c924aa988` | não / `main` | true / blocked | 21/1/0/0 (22) | deps | 2026-12-11T22:00:27Z | A? merge após prova |
| #1602 chore(deps): bump @vitejs/plugin-react from 6.3.0 to 6.3.1 | `dependabot/npm_and_yarn/vitejs/plugin-react-6.3.1` / `8481641eb2a9` | não / `main` | true / blocked | 20/1/0/0 (21) | deps | 2026-12-07T12:17:26Z | A? merge após prova |
| #1586 Amanda: reconciliar o roteiro de 4 anos (#1579) com a captura já mesclada | `claude/amanda-4-years-audit-9we8fk` / `aeb7994e4808` | sim / `main` | false / dirty | 14/0/0/1 (15) | Amanda | 2026-12-04T22:25:21Z | B? #1611 |
| #1579 Amanda: preservar respostas e revisar o roteiro de 4 anos | `fix/amanda-observacoes-4-anos` / `882e73cacc77` | sim / `main` | false / dirty | 14/0/0/1 (15) | Amanda | 2026-12-04T19:27:23Z | B? #1611 |

## Arquivos alterados por PR

Listas REST de `pulls/{n}/files`, incluindo docs e package. A matriz posterior exclui esses arquivos.

### #1783 — fix(pwa): offline honesto com allowlist de cache

- `client/public/offline.html`
- `client/public/sw.js`
- `package.json`
- `tests/unit/pwa-sw-offline.test.mjs`

### #1782 — fix(pwa): atualizacao sem interromper avaliacao

- `client/public/sw.js`
- `client/src/components/ServiceWorkerManager.tsx`
- `package.json`
- `tests/unit/pwa-update-static.test.mjs`

### #1781 — fix(pwa): manifesto coerente, maskable com safe-zone e precache enxuto

- `client/public/icon-maskable.svg`
- `client/public/manifest.json`
- `client/public/screenshots/inicio-narrow.svg`
- `client/public/screenshots/inicio-wide.svg`
- `client/public/sw.js`
- `package.json`
- `tests/unit/pwa-manifest-static.test.mjs`

### #1780 — feat(android): segurança de dados item a item, ficha completa e ativos da loja

- `android-twa/README.md`
- `android-twa/scripts/generate-store-assets.py`
- `android-twa/store/checklist-loja-google-play.md`
- `android-twa/store/ficha-loja-pt-br.md`
- `android-twa/store/lancamento-e-assinatura.md`
- `android-twa/store/privacidade-lacunas-e-minuta.md`
- `android-twa/store/seguranca-de-dados.md`
- `tests/unit/android-twa-static.test.mjs`

### #1778 — feat(renderizador): reimpressão idêntica + checklist de virada (sucessora da #1672, atualizada com a main)

- `client/src/lib/renderizador/document.d.mts`
- `client/src/lib/renderizador/document.mjs`
- `client/src/pages/renderizador.tsx`
- `docs/operacao/virada-boaconsulta-neuroped.md`
- `package.json`
- `tests/unit/renderizador-reimpressao.test.mjs`

### #1777 — test(etapa-a): contrato da superfície pública da API com middleware real

- `package.json`
- `tests/unit/api-public-surface-contract.test.ts`

### #1776 — ci(fila): execução obsoleta de PR é substituída pelo push novo, sem tocar na main

- `.github/workflows/agenda-neuroped-contract.yml`
- `.github/workflows/atividades-auditoria-e2e.yml`
- `.github/workflows/atividades-guiadas.yml`
- `.github/workflows/biblioteca-clinica-qa.yml`
- `.github/workflows/boaconsulta-import-pr.yml`
- `.github/workflows/cloudflare-release-diagnostic.yml`
- `.github/workflows/consulta-hoje-pr.yml`
- `.github/workflows/deep-audit-regressions.yml`
- `.github/workflows/direct5.yml`
- `.github/workflows/encounter-closure-pilot.yml`
- `.github/workflows/escuta-runtime.yml`
- `.github/workflows/especialidades-premium.yml`
- `.github/workflows/metadata-observability.yml`
- `.github/workflows/modo-facil.yml`
- `.github/workflows/mutismo-seletivo-200.yml`
- `.github/workflows/open-pr-reconciliation.yml`
- `.github/workflows/pant-intake-python.yml`
- `.github/workflows/pant-windows-desktop.yml`
- `.github/workflows/pdf-caa-contract.yml`
- `.github/workflows/pr-check.yml`
- `.github/workflows/runtime-readiness.yml`
- `.github/workflows/saas-billing-contract.yml`
- `.github/workflows/saas-tenant-lifecycle.yml`
- `.github/workflows/scale-pdf-contract.yml`
- `.github/workflows/social-mind-pr.yml`
- `.github/workflows/sonda-dez-consolidation.yml`
- `.github/workflows/sonda-dez-digital.yml`
- `.github/workflows/test-and-build.yml`
- `.github/workflows/visual-reset.yml`
- `package.json`
- `tests/unit/workflow-pr-concurrency.test.mjs`

### #1775 — test(producao): smoke publicado confere manifesto PWA e ícone maskable

- `scripts/ci/published-health-core.mjs`
- `tests/unit/published-health-core.test.mjs`

### #1774 — docs(android): segurança dos dados, roteiro de assinatura, atos do titular e gráfico 1024×500

- `android-twa/store/atos-do-dr-jadson.md`
- `android-twa/store/ficha-loja-pt-br.md`
- `android-twa/store/grafico-destaque-1024x500.png`
- `android-twa/store/lancamento-e-assinatura.md`
- `android-twa/store/seguranca-dados-play.md`
- `docs/audits/BLOCKED_EXTERNAL_PLAY_AAB_2026-12-12.md`
- `tests/unit/android-twa-static.test.mjs`

### #1773 — feat(pwa): convite de instalação discreto com caminho do iPhone/iPad

- `.github/workflows/pwa-android-contract.yml`
- `android-twa/scripts/prepare.mjs`
- `android-twa/twa-manifest.template.json`
- `client/public/icon-maskable-192.png`
- `client/public/icon-maskable-512.png`
- `client/public/manifest.json`
- `client/src/components/InstallPrompt.tsx`
- `client/src/lib/installPromptPolicy.ts`
- `client/src/styles/flow-os.css`
- `tests/unit/install-prompt-policy.test.ts`
- `tests/unit/pwa-manifest-static.test.mjs`

### #1772 — feat(pwa): id estável e ícones maskable com área segura

- `.github/workflows/pwa-android-contract.yml`
- `android-twa/scripts/prepare.mjs`
- `android-twa/twa-manifest.template.json`
- `client/public/icon-maskable-192.png`
- `client/public/icon-maskable-512.png`
- `client/public/manifest.json`
- `tests/unit/pwa-manifest-static.test.mjs`

### #1771 — Super NeuroPad: busca visual sem cartões duplicados durante a partida

- `client/src/pages/super-neuropad-game.tsx`
- `tests/e2e/super-neuropad-game.mjs`
- `tests/unit/super-neuropad-clinical-circuit.test.ts`

### #1770 — feat(pre-pos): PRE em prosa e resumo pos-consulta da familia com trava de aprovacao

- `client/src/components/clinical/ConsultaProsaPanel.tsx`
- `client/src/components/clinical/FamilyPortalPanel.tsx`
- `client/src/components/clinical/PatientCockpit.tsx`
- `client/src/lib/consultaProsa.ts`
- `client/src/pages/resumo-pre-consulta.tsx`
- `package.json`
- `shared/family-portal.ts`
- `tests/unit/pre-pos-consulta-prosa.test.ts`

### #1769 — feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada (reconcilia #1672)

- `client/src/lib/renderizador/document.d.mts`
- `client/src/lib/renderizador/document.mjs`
- `client/src/pages/renderizador.tsx`
- `docs/operacao/virada-boaconsulta-neuroped.md`
- `package.json`
- `tests/unit/renderizador-reimpressao.test.mjs`

### #1768 — Amanda: camada de rigor do Circuito 60 (protocolo v1.1, calibração, QC, auditoria, treinamento)

- `client/src/features/amanda/Circuito60.tsx`
- `client/src/features/amanda/circuito60Rigor.ts`
- `docs/circuito-amanda-60.md`
- `package.json`
- `tests/unit/circuito-amanda-60-rigor.test.ts`

### #1767 — feat(recepção): lembrete de consulta próxima gerado pela recepção, manual e sem duplicar

- `client/src/pages/agenda.tsx`
- `functions/api/operations/_core.ts`
- `functions/api/operations/_notificationDelivery.ts`
- `functions/api/operations/index.ts`
- `package.json`
- `shared/operations.ts`
- `tests/unit/operations-lembrete-recepcao.test.ts`

### #1766 — Amanda: governança do Circuito 60 (versão, qualidade, faixa, trilha, treino)

- `.github/workflows/direct5.yml`
- `client/src/features/amanda/circuito60Governanca.ts`
- `client/src/features/amanda/circuito60Treino.ts`
- `docs/clinical/CIRCUITO_AMANDA_60_GOVERNANCA.md`
- `tests/unit/circuito-amanda-60-governanca.test.ts`

### #1765 — feat(pant): auditoria 5-A e aprovação ligada ao hash antes do PDF definitivo

- `client/src/lib/laudo/fluxoPant.ts`
- `client/src/pages/renderizador.tsx`
- `package.json`
- `tests/unit/pant-fluxo-aprovacao.test.ts`

### #1764 — feat(fotos): fotos profissionais aprovadas nas posições combinadas, sem desconfigurar

- `attached_assets/images/dr-jadson-avatar-editorial.svg`
- `attached_assets/images/dr-jadson-consultorio-capa.svg`
- `attached_assets/images/dr-jadson-corredor-capa.svg`
- `attached_assets/images/dr-jadson-retrato-editorial.svg`
- `attached_assets/images/dr-jadson-selfie-brinquedos.svg`
- `client/src/components/BrandAssets.tsx`
- `client/src/components/Layout.tsx`
- `client/src/components/PageHero.tsx`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/social-mind/SocialMind.tsx`
- `client/src/pages/agendar.tsx`
- `client/src/pages/home.tsx`
- `client/src/pages/sobre.tsx`
- `scripts/audit-design.mjs`
- `tests/unit/fotos-aprovadas-20261212.test.mjs`

### #1763 — feat(pragmática): nexo das 48 cenas com a avaliação por faixa etária

- `.env.example`
- `client/src/features/social-mind/PragmaticScenes.css`
- `client/src/features/social-mind/PragmaticScenes.tsx`
- `client/src/features/social-mind/SocialMind.tsx`
- `client/src/features/social-mind/pragmaticNexus.ts`
- `client/src/features/social-mind/pragmaticScenes.ts`
- `client/src/styles/tokens.css`
- `docs/clinical/PRAGMATICA_CENAS_NEXO.md`
- `tests/unit/pragmatica-cenas.test.ts`
- `tests/unit/pragmatica-nexo.test.ts`

### #1762 — feat(fotos): fotografia profissional aprovada como melhoria aditiva, sem desconfigurar

- `client/src/components/PageHero.tsx`
- `client/src/pages/agendar.tsx`
- `client/src/pages/sobre.tsx`
- `tests/unit/fotos-profissionais-aditivo.test.mjs`

### #1761 — fix(identidade): identidade pública única, contato/lista de espera sem reserva (v5)

- `client/src/data/navigation.ts`
- `client/src/lib/publicRoutes.ts`
- `client/src/pages/agendar.tsx`
- `client/src/pages/marcacao.tsx`
- `client/src/pages/servicos-clinica.tsx`
- `client/src/pages/sobre.tsx`
- `client/src/security/routeGuardPolicy.ts`
- `functions/api/operations/_core.ts`
- `functions/api/public-booking.ts`
- `package.json`
- `scripts/guards/assert-open-access.mjs`
- `scripts/guards/audit-access-policy.mjs`
- `scripts/guards/audit-institutional-identity.mjs`
- `scripts/guards/validate-public-split.mjs`
- `shared/operations.ts`
- `shared/public-identity.ts`
- `tests/e2e/fixtures/public-booking-audit.mjs`
- `tests/e2e/public-booking-audit.mjs`
- `tests/e2e/public-booking-page.mjs`
- `tests/unit/deep-audit-regressions-static.test.mjs`
- `tests/unit/institutional-booking-activation.test.ts`
- `tests/unit/institutional-contact-ui.test.mjs`
- `tests/unit/operations-integration-static.test.mjs`
- `tests/unit/operations-notification-email.test.ts`
- `tests/unit/operations-staff-agenda.test.ts`
- `tests/unit/operations-tenant-isolation.test.ts`
- `tests/unit/operations-waitlist-status-guard.test.ts`
- `tests/unit/public-booking-billing-gate.test.ts`
- `tests/unit/public-booking-clinic-regressions.ts`
- `tests/unit/public-booking-page-static.test.mjs`
- `tests/unit/public-booking-reception-only.test.ts`
- `tests/unit/public-identity-guard.test.mjs`
- `tests/unit/quick-wins-static.test.mjs`
- `tests/unit/secretaria-marcacao-navigation.test.mjs`

### #1760 — docs(virada): plano alinhado aos critérios vigentes (NO-GO, paralelo 5 dias, Mevo)

- `docs/operacao/PLANO_VIRADA_BOACONSULTA.md`

### #1758 — fix(lista-de-espera): pedido público sem segunda linha no reenvio e com teto por origem

- `functions/api/_publicWaitlistGuard.ts`
- `functions/api/public-booking.ts`
- `package.json`
- `tests/unit/public-waitlist-guard.test.ts`

### #1757 — feat(pragmática): cenas animadas com enredo por faixa etária e registro de compreensão

- `.env.example`
- `client/src/features/social-mind/PragmaticScenes.css`
- `client/src/features/social-mind/PragmaticScenes.tsx`
- `client/src/features/social-mind/SocialMind.tsx`
- `client/src/features/social-mind/pragmaticScenes.ts`
- `client/src/styles/tokens.css`
- `package.json`
- `tests/unit/pragmatica-cenas.test.ts`

### #1756 — Amanda: matriz observacional de cinco domínios atrás de flag

- `.env.example`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/Circuito60.tsx`
- `client/src/features/amanda/circuito60.ts`
- `docs/circuito-amanda-60.md`
- `docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md`
- `package.json`
- `scripts/circuito-amanda-matrix.mts`
- `tests/e2e/circuito-amanda-60.mjs`
- `tests/unit/circuito-amanda-60.test.ts`

### #1754 — Circuito Amanda 60: piloto de preparo e revisão na rota existente

- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/Circuito60Panel.tsx`
- `client/src/features/amanda/circuito.ts`
- `client/src/pages/configuracoes.tsx`
- `docs/clinical/amanda-circuito-60-matriz.md`
- `docs/superpowers/plans/2026-12-12-amanda-circuito-60.md`
- `functions/api/tenant/_features.ts`
- `functions/api/tenants/[id]/features.ts`
- `package.json`
- `scripts/lib/synthetic-clinical-api.mjs`
- `shared/clinicFeatures.ts`
- `shared/permissions.ts`
- `tests/e2e/amanda-17-faixas.mjs`
- `tests/unit/amanda-audit-v18.test.ts`
- `tests/unit/clinic-feature-flags.test.ts`
- `tests/unit/tenant-permissions.test.ts`

### #1753 — Amanda: manter a prévia temporária fora do prontuário

- `client/src/features/amanda/FindingsPreview.tsx`
- `tests/e2e/amanda.mjs`

### #1752 — fix(pacientes): recusar cadastro duplicado por nome e nascimento (409)

- `functions/api/live/patients/index.ts`
- `package.json`
- `scripts/ops/cliente-zero-published-smoke.ts`
- `tests/unit/cliente-zero-published-smoke.test.ts`
- `tests/unit/patient-duplicate-identity.test.ts`

## Provas de sobreposição (20:45 UTC)

### #1677 → #1704: ancestralidade, sem perda de autoria

- Heads examinados: #1677 `a07e2a8a3b`, #1704 `4a8ffdb697`.
- `git merge-base --is-ancestor a07e2a8a3b 4a8ffdb697` → exit 0. Os commits originais da #1677 estão no histórico da #1704, com autores preservados.
- #1704 continua draft e seus checks falharam no snapshot. Destino **B condicionado** ao merge da #1704; #1677 permanece aberta e a branch intacta.

### #1672 × #1769: efeito equivalente, fechamento só após merge

- REST `pulls/1672/files` e `pulls/1769/files`: mesmos seis caminhos.
- Comparação das linhas `+/-` de cada patch: idênticas em `document.d.mts`, `document.mjs`, `renderizador.tsx`, `virada-boaconsulta-neuroped.md` e `renderizador-reimpressao.test.mjs` (9, 58, 2, 178 e 192 linhas, respectivamente).
- Em `package.json`, a #1769 preserva a linha `test:hardening-regressions` mais nova da `main` e acrescenta `renderizador-reimpressao.test.mjs`; a #1672 partia de linha anterior, sem o teste `navegacao-refino-abas-static.test.mjs`. Nenhum teste do lado novo é removido.
- A #1769 é squash sobre `2fd9dbab`, sem ancestralidade da #1672. Classificação segura da #1672: **C somente após a #1769 integrar a main** e o teste de hash passar. Não declarar incorporação por cherry-pick que não ocorreu.
- #1778 já foi fechada por outro ator com comentário de diff idêntico à #1769 e branch preservada; não reabrir.

### #1762 × #1764: sobreposição sem equivalência

- Arquivos comuns: `PageHero.tsx`, `agendar.tsx`, `sobre.tsx`; as linhas `+/-` diferem nos três.
- #1762 traz `fotos-profissionais-aditivo.test.mjs`; #1764 traz outros ativos SVG, `BrandAssets.tsx`, `Layout.tsx`, home, Amanda, SocialMind, auditoria de design e outro teste. Nenhuma é superada pela outra só com a prova atual. Destino **pendente de incorporação testada**, sem fechamento.

## Fila obsoleta e publicação (20:44 UTC)

- `main`: `c3108515802b095e5a361adad9b6691a42a4a071` (#1751). CI push `49023978198` `queued`; deploy Cloudflare `49023978203` `pending`. `/deploy-check.json` ainda servia `0d4530806d0f9cacd25d6fd57553ccce3d3edce4`.
- REST: 341 runs `queued` encontradas nas páginas 1–4 consultadas. Comparação com todos os heads de PRs abertas e a `main` do mesmo snapshot: 12 runs `pull_request` obsoletas, todas de teste/verify. Nenhuma é deploy da `main` ou migração. **Zero cancelada**, pois a operação REST autenticada não está disponível no conector e `gh api` não tem credencial válida.

| run ID | workflow | SHA obsoleto |
|---:|---|---|
| 49021414696 | Test, Lint & Build | `3261eba9e5196436906abb3dcbff6246a61b847d` |
| 49021088761 | Test, Lint & Build | `d4e70192484f20a9edc3ce359e99a2f2ba69b832` |
| 49021018066 | Test, Lint & Build | `7e5f6bfd9158f100f2b05d9106561c0bbf95ade8` |
| 49015566592 | Test, Lint & Build | `5b7d5a63d0c12e8cee239d3f7d72890777230639` |
| 49007882077 | Test, Lint & Build | `a1a7fec2e44237aa25d8fbcee27df20fa330763f` |
| 49006894149 | Verify NeuroPed | `a05a2432f127db84a25cdf2dcfe66d7b3384ef65` |
| 49006891340 | Test, Lint & Build | `84ead9fa7187e95a9198337d79e6411ccd03b816` |
| 49006153532 | Test, Lint & Build | `989fae5fea2485a21a663e7831399b61a52bd1e3` |
| 49004558697 | Test, Lint & Build | `e3ac1af5d9f02341301d9e74823339f43bce86a4` |
| 49002194202 | Test, Lint & Build | `86e6df0633d3bed81a008190acf54d1eeb109a93` |
| 49002070621 | Test, Lint & Build | `8b67d32cec3e426a9c1bf644c8ea9a61c92e568e` |
| 49002057647 | Test, Lint & Build | `775ef4d160247d8322bf41c761ddd3a79175fc45` |

Antes de qualquer cancelamento futuro, reconferir estado `queued`, head de todas as PRs abertas e SHA da `main`; IDs deste snapshot não são autorização automática após mudança de estado.

## Sucessoras recentes — comparação de patch (20:46 UTC)

- #1615 × #1785: mesmos quatro arquivos. A linha do workflow é idêntica; `package.json` conserva os gates novos da `main` e acrescenta `test:e2e:scale-remote`. O E2E mantém o modo remoto, adaptando a lista de modos a novos modos da `main`. O teste unitário passou de busca textual no gate para conferir a jornada familiar e a propagação do ID por escala. **Ainda não é equivalência byte a byte**; não fechar #1615 até teste e merge da sucessora.
- #1673 × #1786: mesmos sete arquivos; a regra em `functions/api/operations/index.ts`, o gate de equipe e o teste principal de dia clínico têm linhas de patch idênticas. `package.json` preserva os scripts adicionais da `main`. Dois testes da sucessora foram reescritos para o dia da consulta e não repetem byte a byte o ensaio antigo de falta após a data. Verificar explicitamente esse contrato antes de classificar #1673 como superada. Nenhuma PR fechada aqui.

### #1751 — Etapa G: avisar na folha quando a leitura da recepção não foi atualizada

- `client/src/components/AgendaReceptionDay.tsx`
- `client/src/lib/agendaReception.ts`
- `docs/operacao/CONTINGENCIA_RECEPCAO.md`
- `tests/e2e/agenda-robustez-abas.mjs`
- `tests/unit/agenda-contingency-sheet.test.ts`

### #1750 — fix(security): remove erro bruto dos logs de pacientes LIVE

- `docs/audits/2026-12-12-live-patient-log-redaction.md`
- `functions/api/live/patients/[id].ts`
- `functions/api/live/patients/index.ts`
- `package.json`
- `tests/unit/live-patient-log-redaction.test.ts`

### #1749 — Etapa D: ICED-8 não trata idade padrão legada como confirmada

- `client/src/pages/dyslexia-risk.tsx`
- `tests/e2e/dyslexia-game.mjs`

### #1748 — Etapa I: impedir duplicação na conciliação da agenda por origem

- `.github/workflows/boaconsulta-import-pr.yml`
- `shared/agenda-reconciliation.ts`
- `tests/unit/conciliacao-virada.test.ts`

### #1745 — Super NeuroPad: comandos da aplicadora exigem segurar 1 s

- `client/src/components/AdultHoldButton.tsx`
- `client/src/features/dyslexia-risk/game/DyslexiaGame.tsx`
- `client/src/features/super-neuropad/VisualSearchBonusPanel.tsx`
- `client/src/pages/super-neuropad-game.tsx`
- `tests/e2e/super-neuropad-game.mjs`
- `tests/unit/super-neuropad-adult-hold.test.ts`

### #1744 — feat(privacidade): exclusão de conta com página pública e solicitação autenticada

- `client/src/App.tsx`
- `client/src/components/LegalDocumentPage.tsx`
- `client/src/lib/publicRoutes.ts`
- `client/src/pages/exclusao-de-conta.tsx`
- `client/src/security/knownRoutes.ts`
- `db/migrations/0048_account_deletion_requests.sql`
- `functions/api/auth/account-deletion-request.ts`
- `package.json`
- `scripts/guards/assert-open-access.mjs`
- `scripts/guards/validate-public-split.mjs`
- `shared/legal.ts`
- `tests/unit/account-deletion-request.test.ts`

### #1741 — fix(privacidade): backup exportado de pacientes sai cifrado por senha

- `.github/workflows/backup-cifrado-e2e.yml`
- `client/src/components/BackupPassphraseDialog.tsx`
- `client/src/lib/encryptedBackup.ts`
- `client/src/pages/pacientes.tsx`
- `package.json`
- `scripts/guards/assert-open-access.mjs`
- `tests/e2e/backup-cifrado.mjs`
- `tests/unit/encrypted-backup.test.ts`
- `tests/unit/patient-ui-safety-static.test.mjs`

### #1738 — fix(aviso): 'Uso educativo' só nas áreas públicas; área profissional ganha aviso próprio

- `client/src/components/Layout.tsx`
- `client/src/styles/visual-reset.css`
- `package.json`
- `tests/unit/aviso-educativo-x-profissional.test.mjs`

### #1704 — Reconciliar #1677 com main e preservar foco no tablet

- `client/src/components/GenericScale.tsx`
- `client/src/components/MobilePrimaryDock.tsx`
- `client/src/components/ScaleDraftLoading.tsx`
- `client/src/data/descricoesMelhoradas.ts`
- `client/src/data/escalasComDescricaoDetalhada.ts`
- `client/src/data/scales.ts`
- `client/src/data/testesDiretosRecommendations.ts`
- `client/src/data/testesPaisRecommendations.ts`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/hooks/useSecureScaleDraft.ts`
- `client/src/hooks/useSondaExitGuard.ts`
- `client/src/lib/scaleDraftCore.ts`
- `client/src/pages/agenda.tsx`
- `client/src/pages/ferramenta-tablet.tsx`
- `client/src/pages/filtro-engine.tsx`
- `client/src/pages/gad7.tsx`
- `client/src/pages/paciente-detalhe.tsx`
- `client/src/pages/pacientes.tsx`
- `client/src/pages/snap.tsx`
- `client/src/styles/flow-os.css`
- `client/src/styles/premium-app-shell-v12.css`
- `client/src/styles/sidebar-v13.css`
- `functions/api/auth/_rateLimit.ts`
- `functions/api/auth/signup.ts`
- `functions/api/live/patients/[id].ts`
- `functions/api/live/patients/_validation.ts`
- `functions/api/live/patients/index.ts`
- `functions/api/operations/_core.ts`
- `functions/api/operations/index.ts`
- `functions/api/public-booking.ts`
- `package.json`
- `scripts/audit-visual-authenticated.mjs`
- `shared/schema.ts`
- `tests/clinical/test-auxiliary-age-band.mjs`
- `tests/clinical/test-scale-response-delivery.mjs`
- `tests/e2e/exam-tablet.mjs`
- `tests/e2e/snap-native-answers.mjs`
- `tests/unit/agenda-responses-contract.test.ts`
- `tests/unit/amanda-exit-guard-static.test.mjs`
- `tests/unit/dossie-escalas-10-15.test.mjs`
- `tests/unit/flow-os-navigation-static.test.mjs`
- `tests/unit/live-tenant-isolation-adversarial.test.ts`
- `tests/unit/operations-clinic-day.test.ts`
- `tests/unit/operations-entrada-invalida.test.ts`
- `tests/unit/operations-financial-report.test.ts`
- `tests/unit/operations-integration-static.test.mjs`
- `tests/unit/operations-reception-day.test.ts`
- `tests/unit/operations-staff-agenda.test.ts`
- `tests/unit/operations-tenant-isolation.test.ts`
- `tests/unit/patient-ui-safety-static.test.mjs`
- `tests/unit/public-attempt-limit.test.ts`
- `tests/unit/scale-draft-core.test.ts`
- `tests/unit/scale-metadata-consistency.test.ts`
- `tests/unit/scale-score-draft.test.ts`

### #1677 — fix: falhas altas e médias dos testes fictícios de 2026-12-11 (substitui #1664)

- `client/src/components/GenericScale.tsx`
- `client/src/components/Layout.tsx`
- `client/src/components/MobilePrimaryDock.tsx`
- `client/src/components/ScaleDraftLoading.tsx`
- `client/src/data/descricoesMelhoradas.ts`
- `client/src/data/escalasComDescricaoDetalhada.ts`
- `client/src/data/scales.ts`
- `client/src/data/testesDiretosRecommendations.ts`
- `client/src/data/testesPaisRecommendations.ts`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/hooks/useSecureScaleDraft.ts`
- `client/src/hooks/useSondaExitGuard.ts`
- `client/src/lib/scaleDraftCore.ts`
- `client/src/pages/agenda.tsx`
- `client/src/pages/escalas-neuropsiquiatria.tsx`
- `client/src/pages/filtro-engine.tsx`
- `client/src/pages/gad7.tsx`
- `client/src/pages/paciente-detalhe.tsx`
- `client/src/pages/pacientes.tsx`
- `client/src/pages/snap.tsx`
- `client/src/styles/flow-os.css`
- `client/src/styles/premium-app-shell-v12.css`
- `client/src/styles/sidebar-v13.css`
- `functions/api/auth/_rateLimit.ts`
- `functions/api/auth/signup.ts`
- `functions/api/live/patients/[id].ts`
- `functions/api/live/patients/_validation.ts`
- `functions/api/live/patients/index.ts`
- `functions/api/operations/_core.ts`
- `functions/api/operations/index.ts`
- `functions/api/public-booking.ts`
- `package.json`
- `scripts/audit-visual-authenticated.mjs`
- `shared/schema.ts`
- `tests/clinical/test-auxiliary-age-band.mjs`
- `tests/clinical/test-scale-response-delivery.mjs`
- `tests/e2e/snap-native-answers.mjs`
- `tests/unit/amanda-exit-guard-static.test.mjs`
- `tests/unit/dossie-escalas-10-15.test.mjs`
- `tests/unit/flow-os-navigation-static.test.mjs`
- `tests/unit/live-tenant-isolation-adversarial.test.ts`
- `tests/unit/operations-clinic-day.test.ts`
- `tests/unit/operations-entrada-invalida.test.ts`
- `tests/unit/operations-financial-report.test.ts`
- `tests/unit/operations-integration-static.test.mjs`
- `tests/unit/operations-reception-day.test.ts`
- `tests/unit/operations-staff-agenda.test.ts`
- `tests/unit/operations-tenant-isolation.test.ts`
- `tests/unit/patient-ui-safety-static.test.mjs`
- `tests/unit/public-attempt-limit.test.ts`
- `tests/unit/scale-draft-core.test.ts`
- `tests/unit/scale-metadata-consistency.test.ts`
- `tests/unit/scale-score-draft.test.ts`

### #1673 — fix(agenda): check-in/falta só no dia da consulta e vínculo de prontuário sem sobrescrita

- `functions/api/operations/index.ts`
- `package.json`
- `tests/unit/operations-delegated-staff-gate.test.ts`
- `tests/unit/operations-dia-clinica.test.ts`
- `tests/unit/operations-financial-report.test.ts`
- `tests/unit/operations-notification-email.test.ts`

### #1672 — feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada BoaConsulta (G/I/J)

- `client/src/lib/renderizador/document.d.mts`
- `client/src/lib/renderizador/document.mjs`
- `client/src/pages/renderizador.tsx`
- `docs/operacao/virada-boaconsulta-neuroped.md`
- `package.json`
- `tests/unit/renderizador-reimpressao.test.mjs`

### #1658 — Pré-consulta: mostrar intake pendente, último diário e falhas de leitura

- `.github/workflows/consulta-hoje-pr.yml`
- `client/src/components/clinical/PrevisitLiveSources.tsx`
- `client/src/components/clinical/RemoteIntakePanel.tsx`
- `client/src/lib/resumoPreConsulta/resumo.ts`
- `client/src/pages/resumo-pre-consulta.tsx`
- `docs/audits/2026-12-11-resumo-pre-consulta-fontes.md`
- `functions/api/live/diaries/index.ts`
- `functions/api/live/intake/index.ts`
- `shared/previsit-summary.ts`
- `tests/e2e/live-consulta-hoje.mjs`
- `tests/e2e/live-diary-return-evidence.mjs`
- `tests/e2e/previsit-live-metadata.mjs`
- `tests/unit/previsit-live-metadata.test.ts`

### #1655 — Receita C1: identificar corretamente a via impressa sem assinatura eletrônica

- `client/src/pages/receita-c1-express.tsx`
- `client/src/pages/receita-c1.tsx`
- `tests/e2e/live-c1-unverified-block.mjs`
- `tests/unit/receita-c1-compliance-static.test.mjs`

### #1654 — PHQ-A: mostrar respostas uma vez e preservar a trava do item 9

- `.github/workflows/verify.yml`
- `client/src/pages/phqa.tsx`
- `tests/e2e/phqa-safety-responses.mjs`

### #1653 — PANT Studio: separar rascunho local da emissão oficial

- `client/src/pages/renderizador.tsx`
- `docs/audits/2026-12-11-pant-studio-draft-only.md`
- `tests/e2e/renderizador-pdf.mjs`
- `tests/unit/renderizador-navigation-static.test.mjs`

### #1652 — fix(agenda): recusar consulta manual passada no fuso da clínica

- `client/src/lib/agendaDateTime.ts`
- `client/src/pages/agenda.tsx`
- `docs/audits/2026-12-11-agenda-future.md`
- `functions/api/operations/index.ts`
- `package.json`
- `tests/unit/agenda-date-time.test.ts`
- `tests/unit/operations-clinic-day.test.ts`
- `tests/unit/operations-entrada-invalida.test.ts`
- `tests/unit/operations-reception-day.test.ts`
- `tests/unit/operations-tenant-isolation.test.ts`

### #1650 — Inventário: rastrear revisão pelo dia, branch e SHA

- `.github/workflows/daily-authorial-inventory.yml`
- `.github/workflows/daily-authorial-watchdog.yml`
- `tests/unit/daily-inventory-regressions.test.ts`
- `tests/unit/daily-review-tracking.test.mjs`

### #1647 — Marcos: iniciar observações como não avaliadas

- `.github/workflows/verify.yml`
- `client/src/pages/marcos-desenvolvimento.tsx`
- `tests/e2e/marcos-desenvolvimento-observation.mjs`

### #1646 — Catálogo: alcançar todos os resultados do filtro

- `.github/workflows/filter-spiral.yml`
- `client/src/pages/escalas-neuropsiquiatria.tsx`
- `client/src/pages/filtro-engine.tsx`
- `tests/e2e/filter-catalog-preview.mjs`

### #1645 — fix(scales): show GAD-7 score and SNAP-IV raw totals without duplicate answers

- `client/src/components/GenericScale.tsx`
- `client/src/lib/dedicatedScaleResults.ts`
- `client/src/pages/gad7.tsx`
- `client/src/pages/snap.tsx`
- `docs/audits/2026-12-11-scale-results.md`
- `package.json`
- `tests/clinical/test-scale-response-delivery.mjs`
- `tests/e2e/gad7-result.mjs`
- `tests/e2e/snap-native-answers.mjs`
- `tests/unit/dedicated-scale-results.test.ts`

### #1644 — fix(patients): bloquear nascimento futuro e ocultar arquivados no LIVE

- `client/src/pages/pacientes.tsx`
- `docs/audits/2026-12-11-live-patient-safety.md`
- `functions/api/live/patients/index.ts`
- `package.json`
- `tests/e2e/patient-safety-ui.mjs`
- `tests/unit/_multiclinic-fixture.ts`
- `tests/unit/live-patient-discovery.test.ts`

### #1615 — test: exigir E2E completo dos questionários remotos no release

- `.github/workflows/verify.yml`
- `package.json`
- `tests/e2e/prontuario-release-gate.mjs`
- `tests/unit/remote-scale-release-gate.test.mjs`

### #1614 — Cliente Zero: conecta a primeira palavra à devolução escolar

- `client/src/components/clinical/OpenChildEncounterPanel.tsx`
- `client/src/lib/childOpeningBoard.ts`
- `client/src/pages/prontuario.tsx`
- `client/src/pages/resumo-pre-consulta.tsx`
- `docs/audits/CLIENTE_ZERO_DUAS_CONSULTAS.md`
- `tests/e2e/fixtures/followup.mts`
- `tests/e2e/followup-agreements-local.mjs`
- `tests/unit/child-opening-board.test.ts`

### #1612 — Amanda PR B: capítulos de acolhimento fora do estímulo

- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/AmandaUi.tsx`
- `client/src/features/amanda/amanda.css`
- `docs/audits/AMANDA_A_B_2026-12-08.md`
- `docs/audits/images/amanda-after-1024.png`
- `docs/audits/images/amanda-before-1024.png`
- `docs/clinical/AMANDA_17_FAIXAS_PROPOSTA.md`
- `docs/clinical/AMANDA_V1.md`
- `tests/e2e/amanda.mjs`
- `tests/unit/amanda-experience.test.tsx`

### #1611 — Amanda PR A: orientação de acesso e recursos por etapa

- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/observation.ts`
- `client/src/features/amanda/plan.ts`
- `tests/e2e/amanda.mjs`
- `tests/unit/amanda-operation.test.ts`

### #1607 — chore(deps): bump @signpdf/signpdf from 4.0.0 to 4.1.0

- `package-lock.json`
- `package.json`

### #1606 — chore(deps): bump @types/bcrypt from 5.0.2 to 6.0.0

- `package-lock.json`
- `package.json`

### #1605 — chore(deps): bump postgres from 3.4.9 to 4.2.0

- `package-lock.json`
- `package.json`

### #1603 — chore(deps): bump playwright from 1.64.1 to 1.65.2

- `package-lock.json`
- `package.json`

### #1602 — chore(deps): bump @vitejs/plugin-react from 6.3.0 to 6.3.1

- `package-lock.json`
- `package.json`

### #1586 — Amanda: reconciliar o roteiro de 4 anos (#1579) com a captura já mesclada

- `client/src/components/ExamActivityResources.tsx`
- `client/src/components/TabletExamCard.tsx`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/InteractionReview.tsx`
- `client/src/features/amanda/interaction.ts`
- `client/src/features/amanda/observation.ts`
- `client/src/features/amanda/plan.ts`
- `docs/clinical/AMANDA_V1.md`
- `tests/e2e/amanda.mjs`
- `tests/unit/amanda.test.ts`

### #1579 — Amanda: preservar respostas e revisar o roteiro de 4 anos

- `client/src/components/ExamActivityResources.tsx`
- `client/src/components/TabletExamCard.tsx`
- `client/src/features/amanda/Amanda.tsx`
- `client/src/features/amanda/AttemptRecords.tsx`
- `client/src/features/amanda/observation.ts`
- `client/src/features/amanda/plan.ts`
- `client/src/features/direct5/Direct5.tsx`
- `client/src/features/eon-digital/EonDigital.tsx`
- `client/src/features/eon-digital/singleMission.ts`
- `docs/clinical/AMANDA_V1.md`
- `tests/e2e/amanda.mjs`
- `tests/unit/amanda.test.ts`

## Matriz de sobreposição por arquivo

Pares com interseção de arquivos alterados, excluindo `docs/` e qualquer `package*.json`. Interseção não prova duplicação sem comparar os diffs.

| PRs | arquivos comuns | nomes |
|---|---:|---|
| #1586 × #1579 | 7 | `client/src/components/ExamActivityResources.tsx`<br>`client/src/components/TabletExamCard.tsx`<br>`client/src/features/amanda/Amanda.tsx`<br>`client/src/features/amanda/observation.ts`<br>`client/src/features/amanda/plan.ts`<br>`tests/e2e/amanda.mjs`<br>`tests/unit/amanda.test.ts` |
| #1611 × #1579 | 4 | `client/src/features/amanda/Amanda.tsx`<br>`client/src/features/amanda/observation.ts`<br>`client/src/features/amanda/plan.ts`<br>`tests/e2e/amanda.mjs` |
| #1611 × #1586 | 4 | `client/src/features/amanda/Amanda.tsx`<br>`client/src/features/amanda/observation.ts`<br>`client/src/features/amanda/plan.ts`<br>`tests/e2e/amanda.mjs` |
| #1612 × #1579 | 2 | `client/src/features/amanda/Amanda.tsx`<br>`tests/e2e/amanda.mjs` |
| #1612 × #1586 | 2 | `client/src/features/amanda/Amanda.tsx`<br>`tests/e2e/amanda.mjs` |
| #1612 × #1611 | 2 | `client/src/features/amanda/Amanda.tsx`<br>`tests/e2e/amanda.mjs` |
| #1647 × #1615 | 1 | `.github/workflows/verify.yml` |
| #1654 × #1615 | 1 | `.github/workflows/verify.yml` |
| #1654 × #1647 | 1 | `.github/workflows/verify.yml` |
| #1658 × #1614 | 1 | `client/src/pages/resumo-pre-consulta.tsx` |
| #1672 × #1653 | 1 | `client/src/pages/renderizador.tsx` |
| #1673 × #1652 | 1 | `functions/api/operations/index.ts` |
| #1677 × #1579 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1677 × #1586 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1677 × #1611 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1677 × #1612 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1677 × #1644 | 2 | `client/src/pages/pacientes.tsx`<br>`functions/api/live/patients/index.ts` |
| #1677 × #1645 | 5 | `client/src/components/GenericScale.tsx`<br>`client/src/pages/gad7.tsx`<br>`client/src/pages/snap.tsx`<br>`tests/clinical/test-scale-response-delivery.mjs`<br>`tests/e2e/snap-native-answers.mjs` |
| #1677 × #1646 | 2 | `client/src/pages/escalas-neuropsiquiatria.tsx`<br>`client/src/pages/filtro-engine.tsx` |
| #1677 × #1652 | 6 | `client/src/pages/agenda.tsx`<br>`functions/api/operations/index.ts`<br>`tests/unit/operations-clinic-day.test.ts`<br>`tests/unit/operations-entrada-invalida.test.ts`<br>`tests/unit/operations-reception-day.test.ts`<br>`tests/unit/operations-tenant-isolation.test.ts` |
| #1677 × #1673 | 2 | `functions/api/operations/index.ts`<br>`tests/unit/operations-financial-report.test.ts` |
| #1704 × #1579 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1704 × #1586 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1704 × #1611 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1704 × #1612 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1704 × #1644 | 2 | `client/src/pages/pacientes.tsx`<br>`functions/api/live/patients/index.ts` |
| #1704 × #1645 | 5 | `client/src/components/GenericScale.tsx`<br>`client/src/pages/gad7.tsx`<br>`client/src/pages/snap.tsx`<br>`tests/clinical/test-scale-response-delivery.mjs`<br>`tests/e2e/snap-native-answers.mjs` |
| #1704 × #1646 | 1 | `client/src/pages/filtro-engine.tsx` |
| #1704 × #1652 | 6 | `client/src/pages/agenda.tsx`<br>`functions/api/operations/index.ts`<br>`tests/unit/operations-clinic-day.test.ts`<br>`tests/unit/operations-entrada-invalida.test.ts`<br>`tests/unit/operations-reception-day.test.ts`<br>`tests/unit/operations-tenant-isolation.test.ts` |
| #1704 × #1673 | 2 | `functions/api/operations/index.ts`<br>`tests/unit/operations-financial-report.test.ts` |
| #1704 × #1677 | 50 | `client/src/components/GenericScale.tsx`<br>`client/src/components/MobilePrimaryDock.tsx`<br>`client/src/components/ScaleDraftLoading.tsx`<br>`client/src/data/descricoesMelhoradas.ts`<br>`client/src/data/escalasComDescricaoDetalhada.ts`<br>`client/src/data/scales.ts`<br>`client/src/data/testesDiretosRecommendations.ts`<br>`client/src/data/testesPaisRecommendations.ts`<br>`client/src/features/amanda/Amanda.tsx`<br>`client/src/hooks/useSecureScaleDraft.ts`<br>`client/src/hooks/useSondaExitGuard.ts`<br>`client/src/lib/scaleDraftCore.ts`<br>`client/src/pages/agenda.tsx`<br>`client/src/pages/filtro-engine.tsx`<br>`client/src/pages/gad7.tsx`<br>`client/src/pages/paciente-detalhe.tsx`<br>`client/src/pages/pacientes.tsx`<br>`client/src/pages/snap.tsx`<br>`client/src/styles/flow-os.css`<br>`client/src/styles/premium-app-shell-v12.css`<br>`client/src/styles/sidebar-v13.css`<br>`functions/api/auth/_rateLimit.ts`<br>`functions/api/auth/signup.ts`<br>`functions/api/live/patients/[id].ts`<br>`functions/api/live/patients/_validation.ts`<br>`functions/api/live/patients/index.ts`<br>`functions/api/operations/_core.ts`<br>`functions/api/operations/index.ts`<br>`functions/api/public-booking.ts`<br>`scripts/audit-visual-authenticated.mjs`<br>`shared/schema.ts`<br>`tests/clinical/test-auxiliary-age-band.mjs`<br>`tests/clinical/test-scale-response-delivery.mjs`<br>`tests/e2e/snap-native-answers.mjs`<br>`tests/unit/amanda-exit-guard-static.test.mjs`<br>`tests/unit/dossie-escalas-10-15.test.mjs`<br>`tests/unit/flow-os-navigation-static.test.mjs`<br>`tests/unit/live-tenant-isolation-adversarial.test.ts`<br>`tests/unit/operations-clinic-day.test.ts`<br>`tests/unit/operations-entrada-invalida.test.ts`<br>`tests/unit/operations-financial-report.test.ts`<br>`tests/unit/operations-integration-static.test.mjs`<br>`tests/unit/operations-reception-day.test.ts`<br>`tests/unit/operations-staff-agenda.test.ts`<br>`tests/unit/operations-tenant-isolation.test.ts`<br>`tests/unit/patient-ui-safety-static.test.mjs`<br>`tests/unit/public-attempt-limit.test.ts`<br>`tests/unit/scale-draft-core.test.ts`<br>`tests/unit/scale-metadata-consistency.test.ts`<br>`tests/unit/scale-score-draft.test.ts` |
| #1738 × #1677 | 1 | `client/src/components/Layout.tsx` |
| #1741 × #1644 | 1 | `client/src/pages/pacientes.tsx` |
| #1741 × #1677 | 2 | `client/src/pages/pacientes.tsx`<br>`tests/unit/patient-ui-safety-static.test.mjs` |
| #1741 × #1704 | 2 | `client/src/pages/pacientes.tsx`<br>`tests/unit/patient-ui-safety-static.test.mjs` |
| #1744 × #1741 | 1 | `scripts/guards/assert-open-access.mjs` |
| #1750 × #1644 | 1 | `functions/api/live/patients/index.ts` |
| #1750 × #1677 | 2 | `functions/api/live/patients/[id].ts`<br>`functions/api/live/patients/index.ts` |
| #1750 × #1704 | 2 | `functions/api/live/patients/[id].ts`<br>`functions/api/live/patients/index.ts` |
| #1752 × #1644 | 1 | `functions/api/live/patients/index.ts` |
| #1752 × #1677 | 1 | `functions/api/live/patients/index.ts` |
| #1752 × #1704 | 1 | `functions/api/live/patients/index.ts` |
| #1752 × #1750 | 1 | `functions/api/live/patients/index.ts` |
| #1753 × #1579 | 1 | `tests/e2e/amanda.mjs` |
| #1753 × #1586 | 1 | `tests/e2e/amanda.mjs` |
| #1753 × #1611 | 1 | `tests/e2e/amanda.mjs` |
| #1753 × #1612 | 1 | `tests/e2e/amanda.mjs` |
| #1754 × #1579 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1754 × #1586 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1754 × #1611 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1754 × #1612 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1754 × #1677 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1754 × #1704 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1579 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1586 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1611 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1612 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1677 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1704 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1756 × #1754 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1757 × #1756 | 1 | `.env.example` |
| #1758 × #1677 | 1 | `functions/api/public-booking.ts` |
| #1758 × #1704 | 1 | `functions/api/public-booking.ts` |
| #1761 × #1652 | 1 | `tests/unit/operations-tenant-isolation.test.ts` |
| #1761 × #1673 | 1 | `tests/unit/operations-notification-email.test.ts` |
| #1761 × #1677 | 5 | `functions/api/operations/_core.ts`<br>`functions/api/public-booking.ts`<br>`tests/unit/operations-integration-static.test.mjs`<br>`tests/unit/operations-staff-agenda.test.ts`<br>`tests/unit/operations-tenant-isolation.test.ts` |
| #1761 × #1704 | 5 | `functions/api/operations/_core.ts`<br>`functions/api/public-booking.ts`<br>`tests/unit/operations-integration-static.test.mjs`<br>`tests/unit/operations-staff-agenda.test.ts`<br>`tests/unit/operations-tenant-isolation.test.ts` |
| #1761 × #1741 | 1 | `scripts/guards/assert-open-access.mjs` |
| #1761 × #1744 | 3 | `client/src/lib/publicRoutes.ts`<br>`scripts/guards/assert-open-access.mjs`<br>`scripts/guards/validate-public-split.mjs` |
| #1761 × #1758 | 1 | `functions/api/public-booking.ts` |
| #1762 × #1761 | 2 | `client/src/pages/agendar.tsx`<br>`client/src/pages/sobre.tsx` |
| #1763 × #1756 | 1 | `.env.example` |
| #1763 × #1757 | 7 | `.env.example`<br>`client/src/features/social-mind/PragmaticScenes.css`<br>`client/src/features/social-mind/PragmaticScenes.tsx`<br>`client/src/features/social-mind/SocialMind.tsx`<br>`client/src/features/social-mind/pragmaticScenes.ts`<br>`client/src/styles/tokens.css`<br>`tests/unit/pragmatica-cenas.test.ts` |
| #1764 × #1579 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1586 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1611 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1612 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1677 | 2 | `client/src/components/Layout.tsx`<br>`client/src/features/amanda/Amanda.tsx` |
| #1764 × #1704 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1738 | 1 | `client/src/components/Layout.tsx` |
| #1764 × #1754 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1756 | 1 | `client/src/features/amanda/Amanda.tsx` |
| #1764 × #1757 | 1 | `client/src/features/social-mind/SocialMind.tsx` |
| #1764 × #1761 | 2 | `client/src/pages/agendar.tsx`<br>`client/src/pages/sobre.tsx` |
| #1764 × #1762 | 3 | `client/src/components/PageHero.tsx`<br>`client/src/pages/agendar.tsx`<br>`client/src/pages/sobre.tsx` |
| #1764 × #1763 | 1 | `client/src/features/social-mind/SocialMind.tsx` |
| #1765 × #1653 | 1 | `client/src/pages/renderizador.tsx` |
| #1765 × #1672 | 1 | `client/src/pages/renderizador.tsx` |
| #1767 × #1652 | 2 | `client/src/pages/agenda.tsx`<br>`functions/api/operations/index.ts` |
| #1767 × #1673 | 1 | `functions/api/operations/index.ts` |
| #1767 × #1677 | 3 | `client/src/pages/agenda.tsx`<br>`functions/api/operations/_core.ts`<br>`functions/api/operations/index.ts` |
| #1767 × #1704 | 3 | `client/src/pages/agenda.tsx`<br>`functions/api/operations/_core.ts`<br>`functions/api/operations/index.ts` |
| #1767 × #1761 | 2 | `functions/api/operations/_core.ts`<br>`shared/operations.ts` |
| #1768 × #1756 | 1 | `client/src/features/amanda/Circuito60.tsx` |
| #1769 × #1653 | 1 | `client/src/pages/renderizador.tsx` |
| #1769 × #1672 | 4 | `client/src/lib/renderizador/document.d.mts`<br>`client/src/lib/renderizador/document.mjs`<br>`client/src/pages/renderizador.tsx`<br>`tests/unit/renderizador-reimpressao.test.mjs` |
| #1769 × #1765 | 1 | `client/src/pages/renderizador.tsx` |
| #1770 × #1614 | 1 | `client/src/pages/resumo-pre-consulta.tsx` |
| #1770 × #1658 | 1 | `client/src/pages/resumo-pre-consulta.tsx` |
| #1771 × #1745 | 2 | `client/src/pages/super-neuropad-game.tsx`<br>`tests/e2e/super-neuropad-game.mjs` |
| #1773 × #1677 | 1 | `client/src/styles/flow-os.css` |
| #1773 × #1704 | 1 | `client/src/styles/flow-os.css` |
| #1773 × #1772 | 7 | `.github/workflows/pwa-android-contract.yml`<br>`android-twa/scripts/prepare.mjs`<br>`android-twa/twa-manifest.template.json`<br>`client/public/icon-maskable-192.png`<br>`client/public/icon-maskable-512.png`<br>`client/public/manifest.json`<br>`tests/unit/pwa-manifest-static.test.mjs` |
| #1776 × #1658 | 1 | `.github/workflows/consulta-hoje-pr.yml` |
| #1776 × #1748 | 1 | `.github/workflows/boaconsulta-import-pr.yml` |
| #1776 × #1766 | 1 | `.github/workflows/direct5.yml` |
| #1778 × #1653 | 1 | `client/src/pages/renderizador.tsx` |
| #1778 × #1672 | 4 | `client/src/lib/renderizador/document.d.mts`<br>`client/src/lib/renderizador/document.mjs`<br>`client/src/pages/renderizador.tsx`<br>`tests/unit/renderizador-reimpressao.test.mjs` |
| #1778 × #1765 | 1 | `client/src/pages/renderizador.tsx` |
| #1778 × #1769 | 4 | `client/src/lib/renderizador/document.d.mts`<br>`client/src/lib/renderizador/document.mjs`<br>`client/src/pages/renderizador.tsx`<br>`tests/unit/renderizador-reimpressao.test.mjs` |
| #1780 × #1774 | 3 | `android-twa/store/ficha-loja-pt-br.md`<br>`android-twa/store/lancamento-e-assinatura.md`<br>`tests/unit/android-twa-static.test.mjs` |
| #1781 × #1772 | 2 | `client/public/manifest.json`<br>`tests/unit/pwa-manifest-static.test.mjs` |
| #1781 × #1773 | 2 | `client/public/manifest.json`<br>`tests/unit/pwa-manifest-static.test.mjs` |
| #1782 × #1781 | 1 | `client/public/sw.js` |
| #1783 × #1781 | 1 | `client/public/sw.js` |
| #1783 × #1782 | 1 | `client/public/sw.js` |

## Grupos que exigem prova antes de fechar

- Fotos #1762 × #1764: comparar conteúdo e ativos aprovados; não fechar só pela coincidência de arquivos.
- Reimpressão #1672 × #1769 × #1778: sucessora mais recente #1778; provar preservação por diff e teste de hash antes de comentar e fechar as anteriores.
- Circuito Amanda #1754 × #1756 × #1766 × #1768: #1768 empilhada em #1756; conteúdo clínico e lacunas declaradas exigem revisão separada.
- Pragmática #1757 → #1763: base não é `main`; manter ordem base → topo.
- Altas/médias #1677 × #1704: 50 arquivos comuns, ambos com CI falho; não fechar sem diff e recuperação de autoria.
- Controles do adulto #1745 → #1746: #1746 não estava aberta neste snapshot; conferir o destino dela antes de declarar #1745 superada.
- PWA #1772 × #1773 × #1775 × #1781–#1783: #1775 depende da branch #1772; resolver manifesto, ícones e offline em ordem.
- Auditorias #1644–#1658: comparar efeito com `main` por diff/teste; PR antiga verde não prova necessidade atual.
- Dependabot #1602–#1607: atualizar uma por vez, preservando scripts e lockfile.

## Bloqueios do ciclo serial

- Nenhum novo merge enquanto `bd2a0e07` não passar CI de `main`, Cloudflare não servir esse SHA e o smoke sintético não passar.
- Cancelamento de runs obsoletas: falta operação REST autenticada neste ambiente; o conector não expõe cancelamento e o CLI não tem credencial válida. Nunca cancelar deploy da `main` nem migração.
- Fechamento por incorporação/superação: requer branch preservada, prova por diff/teste, comentário REST na PR e atualização deste registro. Nenhum fechamento foi executado.

Rollback do inventário: reverter apenas este documento; não há alteração de runtime.

## Delta observado após o snapshot (20:40 UTC)

- `main` avançou para `72f4800bf2c8386e27ea9ed2866f96761e2e393c` (#1758); Cloudflare ainda servia `0d453080`. Deploy da nova `main`: run `49023567758` `pending`.
- #1748 mergeada em `0c625e51b839d0c90154d0f03372f636e3b20dbc`; #1749 em `6c4f7b122ab075fddaaaabe81919bbfb5ba7680c`; #1758 em `72f4800bf2c8386e27ea9ed2866f96761e2e393c`. Foram merges concorrentes externos a este worktree; os registros do snapshot acima permanecem históricos.
- #1778 foi fechada sem merge às 20:37 por `jadsonfraga`, com comentário de prova: diff de linhas +/- idêntico ao da #1769 (`fcb36708ba`), mesma resolução de `package.json`; branch `claude/reimpressao-hash-sucessora` preservada. **Destino correto da #1672 passa a ser #1769**, sujeito ao merge desta. A #1769 permanece aberta.
- #1752 moveu head de `a05a2432` para `9cee5c33`, ficou `dirty` com a `main` e ainda não tinha check-runs no novo head. Não usar o CI antigo.
- #1784–#1786 abriram depois do snapshot. Metadados REST abaixo; nenhuma delas foi mergeada nesta reconciliação.

| PR | branch / SHA | draft / base | mergeable / state | checks S/F/P/K (total) | domínio | última atividade UTC | destino de trabalho |
|---|---|---|---|---|---|---|---|
| #1784 feat(pwa): instalacao guiada iOS Android desktop | `feat/pwa-instalacao-guiada` / `3ac4c23ae371` | não / `feat/pwa-offline-honesto` | true / unstable | 0/0/9/0 (9) | Android/PWA | 2026-12-12T20:36:29Z | A? merge após prova |
| #1785 test: gate E2E completo dos questionários remotos (sucessora da #1615) | `fix/falhas-1615-sucessora` / `799def1f6c38` | não / `main` | ? / unknown | 0/0/21/0 (21) | CI/escalas | 2026-12-12T20:36:33Z | A? sucessora da #1615; provar incorporação antes de fechar #1615 |
| #1786 fix(agenda): check-in/falta só no dia da consulta (sucessora da #1673) | `fix/falhas-1673-sucessora` / `73d45ef93a5f` | não / `main` | ? / unknown | 0/0/23/0 (23) | agenda | 2026-12-12T20:38:31Z | A? merge após prova |

### Arquivos #1784

- `client/src/components/InstallPrompt.tsx`
- `package.json`
- `tests/unit/pwa-install-static.test.mjs`

### Arquivos #1785

- `.github/workflows/verify.yml`
- `package.json`
- `tests/e2e/prontuario-release-gate.mjs`
- `tests/unit/remote-scale-release-gate.test.mjs`

### Arquivos #1786

- `functions/api/operations/index.ts`
- `package.json`
- `tests/unit/operations-delegated-staff-gate.test.ts`
- `tests/unit/operations-dia-clinica.test.ts`
- `tests/unit/operations-financial-report.test.ts`
- `tests/unit/operations-jornada-recepcao.test.ts`
- `tests/unit/operations-notification-email.test.ts`

A alteração do head #1752 inclui:

- `functions/api/live/patients/index.ts`
- `package.json`
- `scripts/ops/cliente-zero-published-smoke.ts`
- `tests/e2e/live-consultorio.mjs`
- `tests/unit/cliente-zero-published-smoke.test.ts`
- `tests/unit/patient-duplicate-identity.test.ts`

## Ciclo serial #1750 — 20:50 UTC

- Segurança/log de paciente LIVE. Branch preservada: `fix/live-patient-error-log-redaction-20261212`.
- A branch foi atualizada por merge de `main` (`c3108515802b095e5a361adad9b6691a42a4a071`), sem reescrever histórico e sem conflito. Head enviado: `b8cb2f527ee4a36d8a05f40b67cc555f8b745083`. REST confirma base `c3108515`, `mergeable=true`, `mergeable_state=blocked` por checks pendentes.
- Diferença contra `main`: cinco arquivos no escopo (endpoint e índice de pacientes LIVE, teste de regressão, script em `package.json`, auditoria). `git diff --check` passou; sem alteração de migração, permissão ou flag MEVO.
- Testes locais no head enviado: `npm ci --no-audit --no-fund` exit 0 (~11,9 s); `npm run check` exit 0 (~29,3 s); `npm run lint` exit 0 (~20,3 s); `npm run test:patient-safety` exit 0 (~3,9 s); `npm run test:quick-wins` exit 0 (~58 s) com execução fora do sandbox restrito. Na execução restrita, `catalog-validation-census.test.mjs` recebeu saída vazia de processo filho; executado isoladamente fora dessa restrição passou 4/4, sem mudar teste, timeout ou asserção.
- Às 20:50 UTC, 22 workflows no head `b8cb2f52` estavam `queued`, inclusive `Test, Lint & Build` (`49024542503`) e `Verify NeuroPed` (`49024542542`). **Destino pendente de CI integralmente verde no head final. Nenhum merge desta PR foi feito.**

## PR independente #1777 — gate local, aguardando CI

- Prioridade CI. #1750 continua bloqueada por fila externa documentada em `BLOCKED_EXTERNAL_CI_QUEUE_2026-12-12.md`; nenhuma PR foi mergeada fora de ordem.
- Branch original preservada: `test/etapa-a-superficie-publica-api`. Head anterior `b1ae6ae225a3cec3b5fba44b27116ce8843b1795`; atualização por merge de `main` `c3108515802b095e5a361adad9b6691a42a4a071`, sem rebase/force-push. Head enviado por fast-forward: `b35293994b4ab8217636a3257d9e9e07bdf2e2db`.
- Teste de domínio antes da atualização: exit 0, 87 rotas, 17 públicas, 345 combinações rota × método anônimas negadas, 8 sósias negadas. Após atualização: mesmo resultado, exit 0 (~0,2 s).
- Gates no head enviado: `npm ci --no-audit --no-fund` exit 0 (~9 s, fora da restrição de escrita do cache nativo); `npm run check` exit 0 (~27,7 s); `npm run lint` exit 0 (~18,6 s); `npm run test:quick-wins` exit 0 (~58 s). Primeira tentativa de `npm ci` no sandbox restrito falhou na escrita de log/cache de `better-sqlite3`; não houve alteração no pacote ou teste para contornar.
- Diff contra `main`: só `tests/unit/api-public-surface-contract.test.ts` (195 linhas novas) e `package.json` (um comando de teste). Comparação estruturada dos scripts: 95 comandos da `main` preservados, um acrescentado, nenhum removido. `git diff --check` exit 0.
- **Destino A pendente:** só mergear depois do CI integralmente verde no head `b3529399` e nova conferência de base/head. Nenhum merge ou fechamento realizado.

## Verificações de duplicata e empilhamento

- #1644 continua necessária: o diff contém filtragem de cadastro legado com nascimento futuro em `functions/api/live/patients/index.ts`, teste D1 correspondente, E2E de interface e ícone de arquivamento. A auditoria da própria branch diz que apenas a validação compartilhada já entrou na `main` via #1638. Não há prova de superação integral; nenhum fechamento.
- #1746 estava **mergeada na branch base #1745**, e não na `main`: REST de #1746 retorna `merged_at=2026-12-12T20:30:25Z`, commit `576c29760c82f397d0e91de31ec15df1c727c7f9`, base `claude/super-neuropad-adult-controls`. O head atual da #1745 é esse mesmo SHA. Assim, a #1745 contém a #1746 e segue aberta para integrar ambas à `main`; nenhuma branch foi apagada por esta reconciliação.
