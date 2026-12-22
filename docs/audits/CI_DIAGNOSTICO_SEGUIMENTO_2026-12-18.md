# Diagnóstico de CI — Seguimento Online (PR #1936) — 2026-12-18

## Sintoma (5ª rodada registrada neste commit)
Rodadas 1–4: ~13 vermelhos por rodada, todos com duração ≤119s (Build & Test
35–38s, Verify 91s, Code Quality 57s...), enquanto os demais checks do mesmo
head passam. Rodada 5 (head 2dbc73ca, reconciliado com a main 55bf6555):
17 verdes / 15 vermelhos com a mesma assinatura (runs 50284905xxx).

## O que já foi provado
- O deploy-cloudflare.yml da branch é idêntico ao da main (diff vazio): não há
  passo do Seguimento no workflow — o merge, quando o CI deixar, não quebra o
  deploy. Migração 0055 NÃO será aplicada automaticamente (pendência nomeada);
  flag FOLLOWUP_CHECKIN_ENABLED desligada (503 fail-closed; demo ?demo=1).
  O prontuário só monta o painel com `VITE_FOLLOWUP_CHECKIN_ENABLED=true` no build.
  A publicação do piloto exige a migração 0055 verificada e a ativação coordenada
  das duas flags. A API continua exigindo autenticação, autorização e a flag do servidor.
- Durações de 35–119s são incompatíveis com falha de conteúdo nos jobs longos
  (o Verify da main leva dezenas de minutos): assinatura de morte em
  setup/infraestrutura do executor.

## Pendente de prova
A leitura do log de um job (passo exato da morte) exige sessão logada no
GitHub (a página pública mostra "Sign in to view logs"). Este registro
dispara a 6ª rodada via synchronize; persistindo a assinatura, o log é o
único passo restante.
