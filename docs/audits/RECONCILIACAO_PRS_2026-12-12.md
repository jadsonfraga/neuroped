# Reconciliação integral das PRs abertas — 2026-12-12 (Frente D)

Documento de inventário (exceção documental ao congelamento de PR de funcionalidade nova).
Não altera código, dados, configuração nem canais públicos. Sem dado real de paciente.
Legenda: **FATO** = observado via REST nesta frente; **INFERÊNCIA** = deduzido; **RECOMENDAÇÃO** = proposta, sem execução.

## 1. Estado de referência (FATO)

| Item | Valor |
|---|---|
| Repositório | `jadsonfraga/neuroped` |
| `main` no inventário | `bd2a0e071b1c7a5b36e6eda6f260113ba0cd4c25` (confirmado por `ls-remote` e pelo coordenador) |
| `main` ao criar a branch | `72f4800bf2c8386e27ea9ed2866f96761e2e393c` — avançou durante esta frente (merge concorrente); a branch `reconcile/inventario-prs-20261212` nasceu desse SHA. Reconferir PRs abertas antes de executar a fila |
| Produção servida | `0d453080`, deploy 16:03Z (relato do coordenador; **não reverificado por requisição direta nesta frente**) |
| PRs abertas | **62** (`list_pull_requests` state=open, perPage=100, 2026-12-12 ~17:36 -03; #1579–#1783) |
| Draft / prontas | 26 draft / 36 prontas |
| Empilhadas (base ≠ main) | #1612→#1611, #1763→#1757, #1768→#1756, #1775→#1772, #1782→#1781, #1783→#1782 |
| Fila CI | Amostra da seção 4: maioria dos checks amostrados em `queued`; fila serial é o gargalo (coerente com PRONTIDAO §2) |

INFERÊNCIA: produção (`0d453080`) está atrás da `main` (`bd2a0e07`); nada mergeado depois do deploy de 16:03Z pode ser chamado de publicado sem prova de SHA servido + smoke.

## 2. Regras vinculantes lidas nesta frente

- `AGENTS.md` (canônico, lido na `main` `bd2a0e07`): Cloudflare Pages Functions + D1 é produção/API; Vercel é espelho no mesmo SHA, nunca autoridade; tenant só de identidade autenticada; migrações forward-only; segredos separados e fail-closed; LGPD só `completed` após efeito físico verificado; verdade clínica (sem norma/escore/corte inventado); PRs pequenas, atômicas, por domínio, com rollback — proibido monolito multi-domínio, commit direto/force-push em main, verde via skip/`|| true`; pronto = escopo único + testes verdes verificáveis + sem PHI + rollback + docs; bloqueio externo vira `BLOCKED_EXTERNAL_*` em `docs/audits/`.
- `CLAUDE.md` (lido na `main`): `AGENTS.md` é a autoridade; conferir PR/branch/SHA atuais antes de reconstruir; preservar trabalho não enviado; respeitar autorização mais recente — preparar/validar não autoriza merge/deploy; não confundir teste, merge, deploy, ativação e validação clínica.
- `docs/audits/PRONTIDAO_VIRADA_BOACONSULTA_2026-12-11.md` **existe** na `main` (lido inteiro): nenhuma etapa A–J pronta em 11/12; duplicidades e ordem de serialização na §5; decisões D-1…D-21 pendentes do Dr. Jadson (SNAP-IV, exclusão definitiva, retroatividade de agenda, seededOrder etc.); fila de CI atrasa o deploy da `main`.
- Regras do coordenador/usuário vigentes: congelamento de PR de funcionalidade nova (este inventário é a exceção documental); merge só com CI 100% verde, uma PR atômica por vez, sem force-push; deploy só provado por SHA servido + smoke; paciente não se autoagenda (lista de espera/contato sem reserva; recepção converte); aditivo apenas, sem desconfigurar o criado; decisões clínicas/comerciais são do Dr. Jadson; sem dado real.
- `docs/audits/BLOCKED_EXTERNAL_*.md` na `main`: 23 arquivos (incl. `BLOCKED_EXTERNAL_MEVO_INTEGRACAO_2026-12-12.md` e `BLOCKED_EXTERNAL_LOCAL_GATE_2026-12-12.md`). Nenhum novo bloqueio externo foi criado por esta frente: o inventário foi concluído via REST.

## 3. Inventário REST das 62 PRs abertas (FATO)

| PR | Draft | Base | Head | Head SHA | Título |
|---|---|---|---|---|---|
| #1579 | sim | `main` | `fix/amanda-observacoes-4-anos` | `882e73ca` | Amanda: preservar respostas e revisar o roteiro de 4 anos |
| #1586 | sim | `main` | `claude/amanda-4-years-audit-9we8fk` | `aeb7994e` | Amanda: reconciliar o roteiro de 4 anos (#1579) com a captura já mesclada |
| #1602 | não | `main` | `dependabot/npm_and_yarn/vitejs/plugin-react-6.3.1` | `8481641e` | chore(deps): bump @vitejs/plugin-react from 6.3.0 to 6.3.1 |
| #1603 | não | `main` | `dependabot/npm_and_yarn/playwright-1.65.2` | `d53c924a` | chore(deps): bump playwright from 1.64.1 to 1.65.2 |
| #1605 | não | `main` | `dependabot/npm_and_yarn/postgres-4.2.0` | `9bacf987` | chore(deps): bump postgres from 3.4.9 to 4.2.0 |
| #1606 | não | `main` | `dependabot/npm_and_yarn/types/bcrypt-6.0.0` | `938b369b` | chore(deps): bump @types/bcrypt from 5.0.2 to 6.0.0 |
| #1607 | não | `main` | `dependabot/npm_and_yarn/signpdf/signpdf-4.1.0` | `d9cc7797` | chore(deps): bump @signpdf/signpdf from 4.0.0 to 4.1.0 |
| #1611 | sim | `main` | `codex/amanda-operation-a` | `300b1d52` | Amanda PR A: orientação de acesso e recursos por etapa |
| #1612 | sim | `codex/amanda-operation-a` | `codex/amanda-experience-b` | `96e1c158` | Amanda PR B: capítulos de acolhimento fora do estímulo |
| #1614 | sim | `main` | `dot/cliente-zero-duas-consultas` | `a3435379` | Cliente Zero: conecta a primeira palavra à devolução escolar |
| #1615 | não | `main` | `fix/remote-scale-e2e-release-gate` | `a25b3d00` | test: exigir E2E completo dos questionários remotos no release |
| #1644 | sim | `main` | `fix/live-patient-safety-20261211` | `e4ec195b` | fix(patients): bloquear nascimento futuro e ocultar arquivados no LIVE |
| #1645 | sim | `main` | `fix/scale-results-20261211` | `c2b3e910` | fix(scales): show GAD-7 score and SNAP-IV raw totals without duplicate answers |
| #1646 | sim | `main` | `dot/auditoria-11dez-catalogo-previa` | `848fa19e` | Catálogo: alcançar todos os resultados do filtro |
| #1647 | sim | `main` | `dot/auditoria-11dez-marcos-nao-avaliados` | `e1e9c62f` | Marcos: iniciar observações como não avaliadas |
| #1650 | sim | `main` | `dot/auditoria-11dez-rastreabilidade` | `c9af6c9a` | Inventário: rastrear revisão pelo dia, branch e SHA |
| #1652 | sim | `main` | `fix/agenda-future-20261211` | `32e88b16` | fix(agenda): recusar consulta manual passada no fuso da clínica |
| #1653 | sim | `main` | `dot/auditoria-11dez-pant-studio-revisao` | `fccca454` | PANT Studio: separar rascunho local da emissão oficial |
| #1654 | sim | `main` | `dot/auditoria-11dez-phqa-resposta-unica` | `d61af912` | PHQ-A: mostrar respostas uma vez e preservar a trava do item 9 |
| #1655 | sim | `main` | `dot/auditoria-11dez-c1-impressao-transparente` | `21f3ed41` | Receita C1: identificar corretamente a via impressa sem assinatura eletrônica |
| #1658 | sim | `main` | `dot/issue-1380-preconsulta-metadados` | `22ab7f26` | Pré-consulta: mostrar intake pendente, último diário e falhas de leitura |
| #1672 | não | `main` | `feat/gij-documento-backup-virada` | `f9dd99fe` | feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada BoaConsulta (G/I/J) |
| #1673 | não | `main` | `fix/pronto-bc-dia-clinica` | `45140b27` | fix(agenda): check-in/falta só no dia da consulta e vínculo de prontuário sem sobrescrita |
| #1677 | não | `main` | `fix/altas-medias-2026-12-11-v3` | `a07e2a8a` | fix: falhas altas e médias dos testes fictícios de 2026-12-11 (substitui #1664) |
| #1704 | sim | `main` | `dot/reconciliar-1677-foco-tablet` | `4a8ffdb6` | Reconciliar #1677 com main e preservar foco no tablet |
| #1738 | sim | `main` | `fix/aviso-educativo-x-profissional` | `9691f0ad` | fix(aviso): 'Uso educativo' só nas áreas públicas; área profissional ganha aviso próprio |
| #1741 | sim | `main` | `fix/backup-cifrado` | `64cafc94` | fix(privacidade): backup exportado de pacientes sai cifrado por senha |
| #1744 | não | `main` | `feat/exclusao-de-conta-privacidade` | `47f46b42` | feat(privacidade): exclusão de conta com página pública e solicitação autenticada |
| #1745 | não | `main` | `claude/super-neuropad-adult-controls` | `576c2976` | Super NeuroPad: comandos da aplicadora exigem segurar 1 s |
| #1748 | não | `main` | `dot/virada-id-origem` | `725851ba` | Etapa I: impedir duplicação na conciliação da agenda por origem |
| #1749 | não | `main` | `dot/virada-iced-idade-legado` | `116bfd23` | Etapa D: ICED-8 não trata idade padrão legada como confirmada |
| #1750 | não | `main` | `fix/live-patient-error-log-redaction-20261212` | `f9f16f52` | fix(security): remove erro bruto dos logs de pacientes LIVE |
| #1751 | não | `main` | `dot/virada-contingencia-leitura` | `28b1b18c` | Etapa G: avisar na folha quando a leitura da recepção não foi atualizada |
| #1752 | não | `main` | `fix/paciente-duplicado-nome-nascimento` | `a05a2432` | fix(pacientes): recusar cadastro duplicado por nome e nascimento (409) |
| #1753 | não | `main` | `dot/amanda-previa-sem-gravacao` | `73ac3da8` | Amanda: manter a prévia temporária fora do prontuário |
| #1754 | sim | `main` | `dot/circuito-amanda-60-base` | `6a17b015` | Circuito Amanda 60: piloto de preparo e revisão na rota existente |
| #1756 | não | `main` | `feat/circuito-amanda-60` | `16841e48` | Amanda: matriz observacional de cinco domínios atrás de flag |
| #1757 | não | `main` | `feat/pragmatica-cenas-animadas` | `83a183c7` | feat(pragmática): cenas animadas com enredo por faixa etária e registro de compreensão |
| #1758 | não | `main` | `claude/project-thread-b8dud5` | `55cbbb97` | fix(lista-de-espera): pedido público sem segunda linha no reenvio e com teto por origem |
| #1760 | sim | `main` | `docs/virada-plano-criterios-20261212` | `0636734d` | docs(virada): plano alinhado aos critérios vigentes (NO-GO, paralelo 5 dias, Mevo) |
| #1761 | não | `main` | `fix/identidade-publica-v5` | `950e6586` | fix(identidade): identidade pública única, contato/lista de espera sem reserva (v5) |
| #1762 | não | `main` | `feat/fotos-profissionais-aditivo` | `1d4ac5dd` | feat(fotos): fotografia profissional aprovada como melhoria aditiva, sem desconfigurar |
| #1763 | não | `feat/pragmatica-cenas-animadas` | `feat/pragmatica-nexo-avaliacao` | `2cf43fa5` | feat(pragmática): nexo das 48 cenas com a avaliação por faixa etária |
| #1764 | não | `main` | `feat/fotos-aprovadas-20261212` | `f78313d0` | feat(fotos): fotos profissionais aprovadas nas posições combinadas, sem desconfigurar |
| #1765 | não | `main` | `feat/pant-fluxo-aprovacao-hash-5a` | `af9d6eae` | feat(pant): auditoria 5-A e aprovação ligada ao hash antes do PDF definitivo |
| #1766 | sim | `main` | `claude/circuito60-governanca-1797098606` | `d764893f` | Amanda: governança do Circuito 60 (versão, qualidade, faixa, trilha, treino) |
| #1767 | não | `main` | `feat/recepcao-lembrete-20261212` | `da295048` | feat(recepção): lembrete de consulta próxima gerado pela recepção, manual e sem duplicar |
| #1768 | não | `feat/circuito-amanda-60` | `feat/circuito-amanda-60-rigor` | `8201e24f` | Amanda: camada de rigor do Circuito 60 (protocolo v1.1, calibração, QC, auditoria, treinamento) |
| #1769 | não | `main` | `reconcile/pr1672-reimpressao-v2` | `b2b6ce93` | feat(renderizador): reimpressão idêntica do documento aprovado + checklist de virada (reconcilia #1672) |
| #1770 | não | `main` | `feat/pre-pos-consulta-prosa-20261212` | `42dd141f` | feat(pre-pos): PRE em prosa e resumo pos-consulta da familia com trava de aprovacao |
| #1771 | sim | `main` | `fix/super-neuropad-chaves-busca-circuito` | `24229d4f` | Super NeuroPad: busca visual sem cartões duplicados durante a partida |
| #1772 | sim | `main` | `feat/pwa-icones-maskable-id` | `10f86ade` | feat(pwa): id estável e ícones maskable com área segura |
| #1773 | sim | `main` | `feat/pwa-convite-instalacao-plataforma` | `5e6fce22` | feat(pwa): convite de instalação discreto com caminho do iPhone/iPad |
| #1774 | sim | `main` | `docs/play-seguranca-dados-lancamento` | `cbd780d8` | docs(android): segurança dos dados, roteiro de assinatura, atos do titular e gráfico 1024×500 |
| #1775 | sim | `feat/pwa-icones-maskable-id` | `test/pwa-smoke-producao` | `164a629a` | test(producao): smoke publicado confere manifesto PWA e ícone maskable |
| #1776 | não | `main` | `claude/actions-concurrency-pr` | `d10001c1` | ci(fila): execução obsoleta de PR é substituída pelo push novo, sem tocar na main |
| #1777 | não | `main` | `test/etapa-a-superficie-publica-api` | `b1ae6ae2` | test(etapa-a): contrato da superfície pública da API com middleware real |
| #1778 | não | `main` | `claude/reimpressao-hash-sucessora` | `7e5f6bfd` | feat(renderizador): reimpressão idêntica + checklist de virada (sucessora da #1672, atualizada com a main) |
| #1780 | não | `main` | `feat/android-play-auditoria-dados` | `cc37642d` | feat(android): segurança de dados item a item, ficha completa e ativos da loja |
| #1781 | não | `main` | `feat/pwa-manifesto-coerente` | `71b530f3` | fix(pwa): manifesto coerente, maskable com safe-zone e precache enxuto |
| #1782 | não | `feat/pwa-manifesto-coerente` | `feat/pwa-atualizacao-segura` | `df89b278` | fix(pwa): atualizacao sem interromper avaliacao |
| #1783 | não | `feat/pwa-atualizacao-segura` | `feat/pwa-offline-honesto` | `250a4be0` | fix(pwa): offline honesto com allowlist de cache |

## 4. Amostra de checks/arquivos (FATO, espaçada, sem 429)

Lidos `get` + `get_check_runs` de 12 prioritárias e `get_files` de 7. **As demais 50 PRs não tiveram checks lidos nesta frente** — destino provisório delas não afirma CI verde.

| PR | mergeable_state | Arquivos | Checks (success/failure/skipped/queued/in_progress) |
|---|---|---|---|
| #1761 | unstable | 34 | 26/0/3/1/0 |
| #1758 | clean | 4 | 24/0/2/0/0 |
| #1769 | unstable | 6 | 23/0/0/1/0 |
| #1778 | unknown | 6 | 0/0/1/23/0 |
| #1677 | unknown | 53 | 24/2/4/0/0 — falhas: require-checks, Production Readiness |
| #1752 | unknown | 5 | 23/0/0/1/0 |
| #1776 | blocked | 31 | 1/0/1/28/0 |
| #1760 | unknown (draft) | 1 | 11/0/1/1/0 |
| #1774 | unknown (draft) | 7 | 1/0/1/9/0 |
| #1756 | unknown | 10 | 23/0/0/1/0 |
| #1757 | blocked | 8 | 3/0/0/21/3 |
| #1606 | unknown | 2 | 20/1/0/0/0 — falha: Dedicated E2E account only |

- FATO: #1769 e #1778 alteram **os mesmos 6 arquivos** (renderizador + `docs/operacao/virada-boaconsulta-neuroped.md` + `package.json` + teste). São vias duplicadas da reimpressão; só uma pode mergear.
- FATO: #1762 (4 arquivos) e #1764 (15 arquivos) compartilham `PageHero.tsx`, `agendar.tsx`, `sobre.tsx`. #1764 também toca `Amanda.tsx`/`SocialMind.tsx` — conferir se segue aditiva.
- FATO: #1760 altera só `docs/operacao/PLANO_VIRADA_BOACONSULTA.md`; #1774 altera docs Android/Play + 1 teste. Este inventário **não** foi incorporado a nenhuma das duas (domínio distinto; AGENTS.md exige PR atômica por domínio) — esta é a sucessora documental única da reconciliação.
- FATO: #1758 é a única amostrada `clean` com todos os checks concluídos (24 success, 2 skipped). Skipped não é success: o coordenador decide se os 2 skipped são aceitáveis na regra de CI 100% verde.

## 5. Matriz de grupos e destino provisório (RECOMENDAÇÃO)

Destinos: **A** = candidata a merge sequencial (só após CI 100% verde no head atual + deploy provado por SHA); **B** = rebasear/revisar/serializar antes; **C** = fechar como duplicada/substituída **somente após** a sucessora mergear (branch preservada); **G** = aguardando decisão clínica/comercial/externa ou draft antigo.

Resumo: A=6 · B=44 · C=3 · G=9 (total 62).

| PR | Grupo | Destino | Motivo provisório |
|---|---|---|---|
| #1579 | Amanda 4 anos (antiga) | G | draft 04/12; sobreposta por 1586 e P1/P2 mergeado; decisao clinica/encerramento |
| #1586 | Amanda 4 anos (antiga) | G | draft; reconcilia 1579; idem |
| #1602 | Dependabot | B | ordem 1606>1602>1607>1603>1605; CI nao lido |
| #1603 | Dependabot | B | idem; CI nao lido |
| #1605 | Dependabot | B | postgres major 3>4; por ultimo; CI nao lido |
| #1606 | Dependabot | B | primeira da fila; amostra: 20 success/1 failure (Dedicated E2E account only) |
| #1607 | Dependabot | B | ordem deps; CI nao lido |
| #1611 | Amanda operacao A/B | G | draft; base da 1612; aguardando decisao Amanda |
| #1612 | Amanda operacao A/B | G | empilhada na 1611; draft |
| #1614 | Cliente Zero | G | draft antigo; nao lido |
| #1615 | CI/teste | B | E2E gate; rebase/CI nao lido |
| #1644 | Altas/medias 11/12 atomicas | B | draft; main ja valida nascimento; manter so E2E apos rebase (PRONTIDAO sec.5) |
| #1645 | Altas/medias 11/12 atomicas | G | draft; SNAP-IV/GAD-7 aguardam regra canonica do Dr. |
| #1646 | Altas/medias 11/12 atomicas | B | draft; rebase/CI nao lido |
| #1647 | Altas/medias 11/12 atomicas | B | draft; nao duplicata (PRONTIDAO 5.1); rebase |
| #1650 | Altas/medias 11/12 atomicas | B | draft; nao duplicata; rebase |
| #1652 | Altas/medias 11/12 atomicas | B | draft; agenda atomica; retroatividade = decisao D-5 |
| #1653 | Altas/medias 11/12 atomicas | B | draft; PANT Studio; rebase/CI nao lido |
| #1654 | Altas/medias 11/12 atomicas | B | draft; serializar apos escalas; CI nao lido |
| #1655 | Altas/medias 11/12 atomicas | B | draft; receita C1; rebase/CI nao lido |
| #1658 | Altas/medias 11/12 atomicas | B | draft; pre-consulta metadados; rebase |
| #1672 | Virada/reimpressao | C | substituida por 1769/1778; fechar so apos sucessora mergeada |
| #1673 | Virada/agenda | B | check-in dia; CI nao lido nesta frente |
| #1677 | Altas/medias monolito | B | amostra: 24 success/2 failure (require-checks, Production Readiness); 53 arquivos |
| #1704 | Altas/medias monolito | B | draft; reconcilia 1677; escolher uma via, nao as duas |
| #1738 | Identidade/publico | B | draft; aviso educativo; rebase/CI nao lido |
| #1741 | Privacidade/seguranca | B | draft; backup cifrado; revisao LGPD |
| #1744 | Privacidade/seguranca | G | exclusao de conta; decisao LGPD/juridica D-3 |
| #1745 | Super NeuroPad | B | CI nao lido nesta frente |
| #1748 | Virada/agenda | B | etapa I anti-duplicacao; CI nao lido |
| #1749 | Virada/agenda | B | etapa D ICED; CI nao lido |
| #1750 | Privacidade/seguranca | A | redacao de log; candidata apos CI verde (nao lido) |
| #1751 | Virada/agenda | B | etapa G contingencia; CI nao lido |
| #1752 | Privacidade/seguranca | A | amostra: 23 success/1 queued; duplicado 409 |
| #1753 | Amanda previa | B | CI nao lido nesta frente |
| #1754 | Circuito Amanda 60 | G | draft; base alternativa a 1756; decisao de via |
| #1756 | Circuito Amanda 60 | A | amostra: 23 success/1 queued; flag off; base da 1768 |
| #1757 | Pragmatica 48 cenas | B | amostra: 21 queued/3 in_progress/3 success; base da 1763 |
| #1758 | Identidade/publico | A | amostra: clean, 24 success/2 skipped; lista de espera sem reserva |
| #1760 | Docs virada | B | draft; 1 arquivo PLANO_VIRADA; amostra 11 success/1 queued; nao absorve este inventario (dominio distinto) |
| #1761 | Identidade/publico | A | amostra: 26 success/3 skipped/1 queued; unstable; identidade unica v5 |
| #1762 | Fotos profissionais | C | sobreposta pela 1764 (PageHero/agendar/sobre em comum); fechar apos 1764 ou fundir |
| #1763 | Pragmatica 48 cenas | B | empilhada na 1757; apos base |
| #1764 | Fotos profissionais | B | 15 arquivos incl. Amanda/SocialMind; revisar escopo aditivo; CI nao lido |
| #1765 | PANT/pre-pos | B | PANT hash/5-A; CI nao lido |
| #1766 | Circuito Amanda 60 | G | draft governanca; sobrepoe 1768; escolher via |
| #1767 | Virada/agenda | B | lembrete recepcao manual; CI nao lido |
| #1768 | Circuito Amanda 60 | B | empilhada na 1756; rigor; apos base verde |
| #1769 | Virada/reimpressao | A | amostra: 23 success/1 queued; mesmos 6 arquivos da 1778 — escolher UMA |
| #1770 | PANT/pre-pos | B | PRE prosa; aprovacao clinica do texto; CI nao lido |
| #1771 | Super NeuroPad | B | draft; busca visual; rebase |
| #1772 | PWA/Android | B | draft; base da 1775; sobrepoe 1781 manifesto — escolher via |
| #1773 | PWA/Android | B | draft; convite instalacao |
| #1774 | PWA/Android docs | B | draft; amostra 9 queued/1 success; docs Play; nao absorve este inventario |
| #1775 | PWA/Android | B | draft empilhada na 1772 |
| #1776 | CI/teste | B | amostra: 28 queued/1 success; blocked; fila CI — prioritaria p/ destravar, apos verde |
| #1777 | Virada/agenda | B | teste superficie publica; CI nao lido |
| #1778 | Virada/reimpressao | C | duplicata da 1769 (mesmos 6 arquivos); se 1769 mergear, fechar; se 1778 for a via, inverte |
| #1780 | PWA/Android | B | Android Play dados; sobrepoe 1774; CI nao lido |
| #1781 | PWA/Android | B | manifesto; base da 1782; sobrepoe 1772 |
| #1782 | PWA/Android | B | empilhada na 1781 |
| #1783 | PWA/Android | B | empilhada na 1782 |

## 6. Fila sugerida (RECOMENDAÇÃO, uma por vez)

1. Destravar a fila: #1776 (concurrency de PR) quando verde — sem tocar na `main`.
2. Candidatas A na ordem de risco crescente, cada uma com CI 100% verde + deploy SHA + smoke antes da próxima: #1758 → #1752 → #1750 → #1761 → uma de {#1769, #1778} → #1756 (e só depois a empilhada #1768).
3. Fechar C só após a sucessora mergeada e deployada: #1672, a perdedora de {#1769,#1778}, #1762 se #1764 for a via de fotos.
4. B em lotes por domínio (virada/agenda; PWA/Android escolhendo uma via de manifesto #1772×#1781; atômicas de 11/12 em vez do monolito #1677+#1704 — escolher uma via).
5. Dependabot na ordem #1606 → #1602 → #1607 → #1603 → #1605, cada uma verde + deploy provado.
6. G não mergeia sem a decisão nomeada (clínica/LGPD/externa) registrada.

## 7. GO / NO-GO

- **Publicidade / virada de agenda / aposentadoria do BoaConsulta: NO-GO** (inalterado; PRONTIDAO A–J não prontas, produção atrás da `main`, Mevo sem validação em farmácia, paralelo de 5 dias úteis e rollback ensaiado pendentes).
- **Merge em massa das 62: NO-GO.** Merge sequencial das candidatas A: GO condicionado a CI 100% verde no head atual, uma por vez, deploy provado por SHA servido + smoke, sem autoagendamento público.
- **Este documento: GO** como inventário; merge dele é decisão do coordenador/Dr. Jadson (esta frente não mergeia).

## 8. Limites honestos

- Checks lidos: 12/62. Arquivos lidos: 7/62. Corpos/comentários das PRs: não lidos nesta frente.
- SHA servido em produção: relato do coordenador (`0d453080`, 16:03Z), não reverificado aqui.
- Destinos são provisórios e não executam fechamento, rebase ou merge algum.
- Rollback deste documento: reverter o commit; sem efeito em runtime.
