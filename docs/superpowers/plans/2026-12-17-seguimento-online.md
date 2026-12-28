# Seguimento Online Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pais fazem o seguimento entre consultas dentro do app NeuroPed (check-in estruturado periódico por link+código emitido pela recepção), e o médico lê as respostas no prontuário com destaques objetivos — sem WhatsApp, sem escore/diagnóstico automático, sem autoagendamento.

**Architecture:** Módulo novo e aditivo seguindo o padrão dos combinados pós-consulta (`live_followup_agreements`): lógica pura em `shared/followup-checkin.ts`, tabelas novas via migração forward-only, Functions públicas (pais, token+código) e autenticadas (profissional) com respostas criptografadas, flag própria fail-closed, página mobile-first dos pais e painel no prontuário.

**Tech Stack:** TypeScript, Cloudflare Pages Functions + D1 (SQLite), React + Vite, testes `node --import tsx --test` / `node --import tsx` com a fixture multi-clínica (`tests/unit/_multiclinic-fixture.ts`).

**Spec:** `docs/superpowers/specs/2026-12-17-seguimento-online-design.md`

## Global Constraints

- Só aditivo: não alterar identidade, navegação, rotas ou fluxos existentes; rota nova `/seguimento-online` registrada em `App.tsx` **e** `client/src/security/knownRoutes.ts`.
- Nada de dados reais: fixtures e prévia 100% sintéticos.
- Sem escore, corte, classificação ou diagnóstico automático em nenhum ponto (UI, API, destaques).
- Pacientes não se autoagendam; nenhum campo desta frente toca agenda.
- Tenant (`clinic_id`) no predicado SQL final de toda leitura/mutação; anti-enumeração (410 genérico no lado público).
- Texto clínico só criptografado no D1 (`encryptClinicalJson`/`decryptClinicalJson` de `functions/api/tenant/_crypto.ts`).
- Migração forward-only nova; nunca editar migração existente.
- pt-BR em toda a UI; aviso de urgência visível na página dos pais.
- Sem merge e sem deploy nesta rodada.

## Review Focus

- Pai envia duas vezes no mesmo período → segundo envio recusado sem apagar o primeiro (409/410 consistente, teste na API).
- Programa pausado/revogado ou clínica/paciente inativos → acesso público responde 410 genérico, sem vazar existência.
- Diário de crises desligado no programa → campo de crises na resposta é recusado na validação (não é ignorado em silêncio).
- Médico de outra clínica (ou outro médico da mesma) lê o programa → 403/404 anti-enumeração, como nos combinados.
- Texto livre acima do limite ou com caracteres de controle → 400, sem gravar nada.

---

### Task 1: Lógica pura do check-in (`shared/followup-checkin.ts`)

**Files:**
- Create: `shared/followup-checkin.ts`
- Test: `tests/unit/followup-checkin.test.ts`

**Interfaces:**
- Produces: `CHECKIN_DOMAINS`, `type CheckinFrequency = "weekly" | "biweekly"`, `type CheckinAnswers`, `validateCheckinAnswers(input: unknown, opts: { seizureDiary: boolean }): CheckinAnswers | null`, `checkinHighlights(answers: CheckinAnswers): CheckinHighlight[]` (`{kind: "missed_doses"|"adverse_effect"|"seizure", label: string}`), `nextDueAt(fromIso: string, frequency): string`, `checkinDue(nowIso: string, nextDueIso: string): boolean`.

- [ ] **Step 1: Write the failing test** — validation accepts a full synthetic answer set; rejects unknown keys, overlong text, control chars, `seizures` present when `seizureDiary:false`; highlights fire exactly for missedDoses>0, adverseEffect==="yes", seizures.occurred==="yes"; `nextDueAt` adds 7/14 days; `checkinDue` boundary at equality.
- [ ] **Step 2: Run it** — `node --import tsx --test tests/unit/followup-checkin.test.ts` → FAIL (module missing).
- [ ] **Step 3: Implement** the module with the exact domain fields from the spec (sono/comportamento/medicacao/linguagemEscola/crises/observacoes), enums fechados (`"bem"|"mais_ou_menos"|"mal"` etc.), limites de texto (observação por domínio ≤ 300, livre ≤ 1000, efeito/crise ≤ 300).
- [ ] **Step 4: Run it** → PASS.
- [ ] **Step 5: Commit** — `feat(seguimento): lógica pura do check-in (domínios, validação, destaques, agenda)`.

### Task 2: Migração D1 0053

**Files:**
- Create: `db/migrations/0053_followup_checkin.sql`

**Interfaces:**
- Produces tables `live_followup_programs` (id, clinic_id, patient_id, physician_id, frequency CHECK weekly/biweekly, seizure_diary INTEGER 0/1, access_proof, status CHECK active/paused/revoked, created_at, next_due_at, FK composta (clinic_id,patient_id) → live_patients) e `live_followup_checkins` (id, program_id, clinic_id, patient_id, answers_encrypted, submitted_at, reviewed_by, reviewed_at, UNIQUE(program_id, period_key), period_key TEXT) + índices por (clinic_id, patient_id) e (program_id, submitted_at).

- [ ] **Step 1:** Write the SQL mirroring 0046 style (IF NOT EXISTS, CHECKs de integridade: reviewed ⇔ reviewed_at NOT NULL).
- [ ] **Step 2:** Verify via fixture in Task 3 tests (migration auto-applied by `_multiclinic-fixture`).
- [ ] **Step 3: Commit** — `feat(seguimento): migração 0053 (programas e check-ins)`.

### Task 3: API pública dos pais + API profissional

**Files:**
- Create: `functions/api/followup-checkin/_shared.ts` (env `FOLLOWUP_CHECKIN_ENABLED`, header `FollowupCheckin <id>.<secret>.<code>`, proof context `"followup-checkin-access"`, notice `"followup-checkin-v1"`)
- Create: `functions/api/public-followup-checkin.ts` (GET status / POST submit)
- Create: `functions/api/live/followup-checkin-programs.ts` (GET lista+check-ins+destaques / POST cria programa e devolve token+code / PATCH frequency|seizure_diary|pause|resume|revoke|renew|review_checkin)
- Modify: `functions/api/_middleware.ts` (allowlist pública `/api/public-followup-checkin`)
- Test: `tests/unit/followup-checkin-api.test.ts` (fixture multi-clínica)

**Interfaces:**
- Consumes Task 1 (`validateCheckinAnswers`, `checkinHighlights`, `nextDueAt`) e Task 2.
- POST público grava check-in com `period_key` = `next_due_at` vigente e avança `next_due_at` do programa na mesma transação lógica (batch), recusando quando `now < next_due_at` (ainda não venceu) ou programa não-ativo.

- [ ] **Step 1: Write the failing API test** — criar programa (prof-a, ALFA) → 201 com token/code; GET público com código errado → 410; GET ok expõe só `{frequency, seizureDiary, nextDueAt, due, lastSubmittedAt}`; POST antes do vencimento → recusado; POST válido → 201; segundo POST no mesmo período → recusado; GET profissional mostra check-in descriptografado + destaques; prof-b/BETA → 403/404; assistente (sec-a) não escreve (403); varredura da tabela crua não contém texto das respostas nem segredo/código.
- [ ] **Step 2: Run it** → FAIL.
- [ ] **Step 3: Implement** os três arquivos seguindo `public-followup.ts` e `live/followup-agreements.ts` (scope com membership + billing entitlement + flag; auditoria `prepareSaasAudit` com ações `followup_checkin.*`).
- [ ] **Step 4: Run it** → PASS; rodar também `npm run test:followup` (sem regressão).
- [ ] **Step 5: Commit** — `feat(seguimento): APIs pública e profissional do check-in`.

### Task 4: Página dos pais + painel profissional

> **Desvio registrado na execução (2026-12-17):** a página dos pais NÃO é uma
> rota React. O padrão canônico do repo para convite público é a página
> estática `client/public/combinado.html` + `combinado.js` (token no hash,
> código digitado, CSP restrita, sem layout do app). A página dos pais segue
> esse padrão: `client/public/seguimento.html` + `seguimento.js` (com modo
> `?demo=1` sintético). Com isso, `App.tsx`/`knownRoutes.ts` não mudam.

**Files:**
- Create: `client/public/seguimento.html` + `client/public/seguimento.js` (mobile-first via `/intake.css`; token no hash + código; banner fixo de urgência; formulário por domínios; consentimento; confirmação com próxima data; modo `demo` com dados sintéticos rotulados quando `?demo=1`, sem chamar a API)
- Create: `client/src/components/followup/FollowupCheckinPanel.tsx` (configuração do programa, exibição de link+código pós-criação, linha do tempo com destaques, marcar como visto)
- Modify: `client/src/pages/prontuario.tsx` (renderizar o painel ao lado de `FollowupAgreements`, mesmo contexto de autorização)

- [ ] **Step 1:** Implement pages/components in pt-BR, reusing the visual language of `familia.tsx`/followup components; nenhum texto promete resposta médica nem prazo.
- [ ] **Step 2:** `npm run check` (tipos) e `node tests/unit/known-routes-sync.test.mjs` → PASS.
- [ ] **Step 3: Commit** — `feat(seguimento): página dos pais e painel no prontuário`.

### Task 5: Amarração, CI e PR

**Files:**
- Modify: `package.json` (script `test:followup-checkin` encadeando os testes novos + `test:followup` existente)
- Modify: `.github/workflows/deploy-cloudflare.yml` (passo de migração 0053 no mesmo padrão fail-closed da 0046/0047 — só declara; deploy não roda nesta rodada)

- [ ] **Step 1:** Rodar `npm run test:followup-checkin`, `npm run test:known-routes`, `npm run check` e `npm run build:client` → tudo verde; registrar exit codes.
- [ ] **Step 2:** Push da branch e abertura da PR contra `main` com descrição completa (o que é, como testar a prévia sintética, pendências clínicas para o usuário, rollback = desligar a flag / reverter a PR; migração é aditiva e não exige rollback de dados).
- [ ] **Step 3:** Acompanhar o CI da PR e reportar o estado real (verde/vermelho/pendente) sem afirmar o não provado.
