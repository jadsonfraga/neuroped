# BLOCKED_EXTERNAL — Ativação do Seguimento Online (0055 + flags) — 2026-12-19

## Decisão que esta frente executa

Autorização expressa do titular em 19/12/2026: aplicar a migração
`0055_followup_checkin.sql` em produção e ligar `FOLLOWUP_CHECKIN_ENABLED`
(servidor) + `VITE_FOLLOWUP_CHECKIN_ENABLED` (build do prontuário).

## O que já está pronto nesta branch

- `wrangler.toml`: `FOLLOWUP_CHECKIN_ENABLED = "true"` em `[vars]` (mesmo
  mecanismo das flags do grupo (i), ligadas em 17/12/2026).
- `tests/unit/cloudflare-release-bindings.test.py`: contrato de bindings
  atualizado para exigir a nova var (igualdade exata, sem afrouxar o contrato).

## Bloqueio exato

- **Sistema:** GitHub (conteúdo de `.github/workflows/*`) via GitHub App do
  conector Muse.
- **Permissão exata que falta:** o GitHub App não tem a permissão
  `workflows`. Criar/atualizar qualquer arquivo em `.github/workflows/*`
  pelo conector retorna **403 "Resource not accessible by integration"**
  (reproduzido em 19/12/2026 ao criar `followup-checkin-d1.yml` nesta
  branch; mesmo bloqueio já registrado nas frentes de Novidades e Android).
- **Ações que faltam (as duas são arquivos de workflow):**
  1. Criar `.github/workflows/followup-checkin-d1.yml` nesta branch —
     workflow dedicado, no padrão de `clinic-feature-flags-d1.yml`, que
     valida (test:followup-checkin + bootstrap de schema + check) e, em
     push para main, aplica a 0055 no D1 com preflight e verificação
     fail-closed (2 tabelas + 4 índices). Conteúdo integral pronto e
     revisado pelo executor da ativação (entregue junto do PR).
  2. Em `.github/workflows/deploy-cloudflare.yml`, no passo "Compilar
     frontend para Cloudflare Pages", adicionar ao env de build:
     `VITE_FOLLOWUP_CHECKIN_ENABLED: "true"` (o prontuário compara com
     `"true"`, não `"1"`). Sem isso o painel profissional não monta.
- **Rota de destrave:** sessão web do titular no GitHub (rota já provada
  neste repositório: workflow de Novidades, binários do Brasão e a linha
  do workflow Android), ou o titular conceder a permissão `workflows`
  ao GitHub App.

## Risco de não executar / de executar pela metade

- Sem os workflows: o Seguimento segue **503 fail-closed** — seguro,
  apenas indisponível. Nenhum dado é exposto.
- **NÃO mergear esta branch antes dos dois arquivos de workflow**:
  a flag do servidor sozinha deixaria a API "ligada" sem as tabelas da
  0055, trocando o 503 de desligado por 503 de storage — ativação falsa.

## Como verificar a conclusão

1. Os dois arquivos de workflow presentes nesta branch; PR fora de rascunho.
2. CI 100% verde no head final (incl. o validate do workflow novo).
3. Merge → push em main dispara `Followup check-in D1`: job de migração
   aplica a 0055 (ou confirma preflight) e verifica 2 tabelas + 4 índices.
4. Deploy Cloudflare verde servindo o SHA do merge; `/api/health` ok.
5. `GET /api/public-followup-checkin` sem credencial deixa de responder
   `CHECKIN_DISABLED` (503) e passa a responder erro de credencial/
   validação — prova de flag + tabelas vivas sem dado real.
6. Fluxo sintético completo: programa criado para paciente sintético,
   check-in enviado pelo link+código e visível no painel do prontuário
   (que só monta com a VITE flag no build).
