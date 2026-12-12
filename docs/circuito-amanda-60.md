# Circuito Amanda 60 — rota observacional por faixa etária (atrás de flag)

Roteiro observacional autoral **experimental e não validado**: sem diagnóstico,
escore, norma, percentil, corte, classificação, idade equivalente ou conduta.
Gamificação só da jornada (mapa, guia, celebração de participação), nunca de
desempenho. A criança nunca vê domínio, registro ou resultado. Registros vivem só
na memória da aba, sem identificador, API, `localStorage`/`sessionStorage` ou mídia,
até o Dr. Jadson decidir o destino.

## Flag

- Chave por clínica `amanda_circuito_60` em `shared/clinicFeatures.ts`,
  **desligada por padrão**. Só o titular (`owner`) liga ou desliga em
  Configurações → Recursos; a mudança entra na trilha de auditoria da clínica.
- A Amanda lê `GET /api/tenants/:id/features` da clínica ativa; erro, resposta de
  outra clínica ou valor não booleano = desligada. Desligada, `/amanda` renderiza
  a Amanda atual sem nenhuma mudança visual ou de fluxo.
- Ligada, aparece a escolha “Amanda atual” / “Circuito Amanda 60 (experimental)”;
  os dois roteiros ficam montados ao alternar, então trocar não descarta anotações.

## O que o circuito faz (arquivos)

- `client/src/features/amanda/circuito60.ts` — motor puro sobre `prepareAmandaPlan`:
  cinco domínios (linguagem, social, cognição/conhecimento, motor grosso, motor fino)
  derivados da atividade de origem; âncoras antes de aprofundamentos; lacuna
  “aguardando decisão clínica” pulável e fora da tela infantil; recursos ausentes
  viram “sem oportunidade” declarada; substituições existentes (uma etapa, sem
  somar tempo; prancha só até 71 meses); oito desfechos que distinguem o apoio;
  adaptações por regra registrada (aprofundar, apoio uma vez, trocar domínio na
  recusa, declarar sem oportunidade); relógio com teto de 60 min, pausa congelada,
  restante por domínio e sugestão de essenciais quando o tempo aperta; saída
  elegante acima do máximo da estação; trava de nota contra números longos e
  e-mail; mapa descritivo por domínio.
- `client/src/features/amanda/Circuito60.tsx` — entrada em uma tela (idade,
  contexto, recursos, foco), cartão executável da assistente, mapa da criança em
  diálogo próprio com gesto de adulto para sair (sem tela abaixo de 24 meses),
  confirmação ao sair da rota, trocar de clínica ou encerrar sessão, revisão
  reversível e caixa de material imprimível.
- Matriz gerada: `docs/clinical/CIRCUITO_AMANDA_60_MATRIZ.md`
  (`node --import tsx scripts/circuito-amanda-matrix.mts`; a CI confere).

## Testes

- `tests/unit/circuito-amanda-60.test.ts` (motor, flag, curadoria motora, matriz).
- `tests/unit/clinic-feature-flags.test.ts` (catálogo, só o titular liga, clínica vizinha intacta).
- `tests/e2e/amanda-circuito-60.mjs` (flag desligada e ligada, faixas representativas,
  320 px, axe, sem escrita em API ou armazenamento).

## Reversão

Desligar `amanda_circuito_60` em Configurações, ou reverter o squash. Sem migração:
a tabela de flags já existe (0030) e linha ausente = desligada.
