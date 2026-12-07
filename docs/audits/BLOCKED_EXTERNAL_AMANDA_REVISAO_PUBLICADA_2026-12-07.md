# BLOCKED_EXTERNAL — fluxo da revisão Amanda no domínio publicado (2026-12-07)

Entrega: PR #1594 (integridade da revisão médica da Amanda), merge `82e581aee13513a40552960088e5aa0f21955d16`.

## Prova de deploy (docs/PROMPT_DEPLOY_COACH.md, seção 2)

| Elemento | Resultado nesta execução |
|---|---|
| 1. SHA local | `main` = `82e581aee13513a40552960088e5aa0f21955d16` |
| 2. Run concluído | `Deploy Cloudflare Pages` run `47814309925` (nº 1873): `completed/success`; jobs `assert-main`, `deploy-cloudflare`, `report-cloudflare-status` com sucesso; status `NeuroPed / Cloudflare production` = success |
| 3. Sentinela pública | `https://neuroped.pages.dev/deploy-check.json`: `commit` = `82e581ae…`, `run_id` = `47814309925`, `run_number` = `1873`; `/api/health` = 200 |
| 4. Fluxo alterado no domínio publicado | **Bloqueado** (abaixo) |

Evidência parcial do item 4, sem login: o módulo publicado `assets/Amanda-CkiMYCq7.js` contém os textos novos ("Revisar edição anterior", "Prévia desatualizada", "deixou de ser elegível", "Desfazer as edições da prévia", "Aplicação não concluída", "Momento da resposta em relação ao apoio", "Observação parcial") e não contém mais "Nada observável nesta vez". Isso prova que o código publicado é o da entrega; **não** prova o comportamento.

## Sistema
Rota `/amanda` em `https://neuroped.pages.dev` (Cloudflare Pages), exige sessão autenticada com papel clínico.

## Permissão exata necessária
Conta sintética dedicada de operador clínico (sem pacientes reais) e suas credenciais disponíveis à execução — por exemplo os segredos usados pelo check "Dedicated E2E account only" — para um teste Chromium apontando para o domínio publicado. Esta sessão não tem nenhuma credencial de conta real.

## Ação que falta
Com a conta sintética, aos 48 meses, sem dados reais:
1. "Observado após convite" + apoio "Demonstração" sem momento da resposta → registro pendente, fora da prévia.
2. "Não demonstrou nesta oportunidade" sem compreensão confirmada + nova tentativa "Observado com apoio", "Demonstração", fato descrito → só a reapresentação aparece como achado.
3. "Interrompido antes de concluir" com nota → revisão mostra "Desfecho da aplicação" e "Observação parcial", sem "Nada observável".
4. Selecionar achado, editar a prévia, voltar ao roteiro, mudar a nota da etapa e encerrar → "Prévia desatualizada" com "Revisar edição anterior" e "Descartar edição anterior" (com confirmação).
5. Descartar o roteiro e conferir que localStorage/sessionStorage não guardam nada e que não houve escrita em `/api`.

## Risco de não executar
O comportamento só tem prova local (Chromium sintético em `tests/e2e/amanda.mjs`, unidade em `tests/unit/amanda*.test.ts`) e prova de conteúdo do bundle publicado. Uma diferença de configuração de produção (perfil de build, guarda de rota, CSP) que afete só a rota autenticada passaria despercebida.

## Como verificar a conclusão
Registrar aqui data, SHA publicado e resultado de cada passo acima, executados no domínio publicado; só então a entrega da #1594 conta como "pronta" pela seção 5 do protocolo. Reversão, se necessária: `git revert -m 1 82e581aee13513a40552960088e5aa0f21955d16` e deploy pelo workflow de `main`.
