# Por Faixa Etária — Ditado e Leitura: LEI-01 e LEI-02

Escopo: PR 1 da sequência de avaliação direta. Não trata PED-01 (`/tde2`), rotas, autenticação, autorização, armazenamento, API nem D1.

## Base e inventário

- Base: `origin/main` = `90252876808cb5ec06806fff701bd3b676f41213` (merge da #1619).
- Branch: `claude/ditado-leitura-seguranca-avaliacao`. O SHA do commit desta PR está na descrição da PR.

| Achado | Situação | Evidência |
|---|---|---|
| LEI-01: o retorno à criança mudava com o desfecho (✅/📝, "Respondeu certo/errado", "Resposta esperada") | Reproduzido (RED) | Cenários B e C falharam em main |
| LEI-01: contagens de acertos e não acertos na vista infantil | Reproduzido por leitura de código (main, linha 445) | Cenário H e teste unitário de retorno sem contagem |
| LEI-02: troca de idade, reinício, recarregamento, navegação de volta e saída descartavam progresso sem aviso | Reproduzido (RED) | Cenários D, E, F e G falharam em main |
| LEI-02: troca de conta | Sem falha reproduzida: a sessão é recriada ao mudar a identidade | `scope` em `PorFaixaEtariaPage` |
| PED-01 (`/tde2`, ficha de 12–14 anos aplicada a criança de 7) | Não tratado nesta PR; vai para a PR 2 | — |
| Relatório anexo citado no prompt | Inconclusivo: o arquivo não estava no upload. Os achados foram verificados no código | — |

## RED → GREEN

| Prova | RED (main) | GREEN (esta PR) |
|---|---|---|
| Unitária: `reading-dictation-session` e `reading-dictation-age-config` | Falha: módulo `reading-dictation-age/session` inexistente | 10/10 |
| E2E com API simulada: `tests/e2e/por-faixa-etaria-ditado.mjs` | 1/8 (A passa; B a H falham, H por timeout sem revisão) | 8/8 |

## Gates (sobre o conteúdo desta PR)

| Comando | Saída |
|---|---|
| `node --import tsx --test tests/unit/reading-dictation-session.test.ts tests/unit/reading-dictation-age-config.test.ts` | 0 |
| `node --import tsx --test tests/unit/route-guard-policy.test.ts tests/unit/featured-navigation.test.ts` | 0 |
| `npm run test:known-routes` | 0 |
| `node tests/unit/workflow-governance.test.mjs` | 0 |
| `npm run validate:public` | 0 |
| `npm run audit:access` | 0 |
| `npm run guard:open-access` | 0 |
| `npm run audit:navigation` | 0 |
| `npm run check` | 0 |
| `npm run lint` | 0 |
| `npm run test:cognitive` (inclui sonda, direct-track, social-mind, eon-digital, dyslexia-risk e visual-recognition) | 0 |
| `npm run test:e2e:por-faixa-etaria` | 0 (8/8) |
| `npm run build` | 0 |

Não executados: Amanda, OBS-10, jornada de exame, atividades guiadas (Pages Functions + D1) e tablet físico. Nenhum arquivo desses domínios foi alterado.

## Controles que permaneceram iguais

- Rotas e guarda (`routeGuardPolicy`, `knownRoutes`, `App.tsx`): sem alteração.
- Autenticação e autorização: sem alteração. A página só lê o estado de sessão já existente.
- Armazenamento: a página e a sessão não usam `localStorage`, `sessionStorage` nem `IndexedDB`. Nada é recuperado após recarregar.
- API, Pages Functions e D1: sem alteração.
- Banco de itens (`cognitive-age/bank.ts`) e telas (`cognitive-age/screens.tsx`): sem alteração.
- `useSondaExitGuard`: sem alteração. Reutilizado com outra mensagem.

## O que mudou no registro salvo

- Antes: `SaveToPatient` recebia todos os blocos concluídos, com "selecionado (esperado: X)" para cada item.
- Agora: recebe somente blocos validados pelo aplicador. Cada item traz "toque: X" ou "fala registrada pelo aplicador", o desfecho validado e o esperado. Ausências entram com o desfecho, fora da contagem de avaliados.
- Um bloco só é validado quando todos os itens têm desfecho.

## Rollback

Reverter o commit desta PR com `git revert`. Ele remove o workflow novo e o script, e restaura a página anterior. Não há migração, dado gravado nem estado persistido.

## Riscos e lacunas (não resolvidos nesta PR)

1. A revisão do aplicador e o registro ficam na mesma página e no mesmo dispositivo que a criança, sem barreira de acesso. A criança pode abrir "Abrir revisão do aplicador" e ver o gabarito. Corrigir exige decisão de produto: controle de acesso ou dispositivo separado.
2. No ditado com palavra oculta (`show = false`), a palavra-alvo fica num `details` na vista infantil, rotulado "só o aplicador lê". A criança pode abri-lo. O aplicador precisa dessa palavra para ditar; a separação física não foi tratada.
3. Os seis rótulos de desfecho e a regra de ausências fora do denominador são decisões de desenho. Precisam de revisão clínica antes do uso.
4. Tablet físico não testado. Os testes rodam em Chromium com API simulada.
5. Trocar de conta descarta a sessão sem perguntar. É deliberado, porque identidade não é cancelável, mas o aplicador perde o progresso sem aviso.
6. Não há issue de rastreamento vinculada. O AGENTS.md pede uma; não foi encontrada para esta mudança e nenhuma foi criada.
7. O relatório anexo citado no prompt não estava no upload.
