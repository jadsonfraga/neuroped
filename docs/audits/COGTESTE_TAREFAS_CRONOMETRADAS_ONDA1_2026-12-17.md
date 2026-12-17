# Cogteste · tarefas cronometradas, onda 1 (17/12/2026)

Autorização: Dr. Jadson, 17/12/2026, "Pode religar", em resposta à proposta de religar Go/No-Go, CPT-NP, Span de dígitos e Corsi dentro do Cogteste.

## O que muda

- A aba cognitiva do prontuário (Cogteste) ganha o bloco "Tarefas cronometradas" com quatro tarefas do Cognitive Lab que já existiam no código: Go/No-Go (5–17 anos), CPT-NP (6–17), Span de dígitos (6–17) e Corsi (5–17). Fora da faixa, o botão fica desabilitado.
- A tarefa abre dentro da aba. Sem link para a rota legada, sem gravação no aparelho e sem exportação CSV/JSON.
- O resultado mostra as mesmas medidas descritivas da tela antiga e pode ser salvo no prontuário do próprio paciente (SaveToPatient com paciente fixo), só para quem tem escrita clínica.
- Sair da aba durante a aplicação interrompe a tarefa; nada é salvo.

## O que não muda

- A rota pública `/cognitive-lab` continua redirecionando para `/testes-diretos`.
- O armazenamento local antigo (`cognitive-lab:sessions:v2`) não é usado por este caminho.
- Sem norma, escore padronizado, percentil, ponto de corte, índice de risco ou interpretação automática. O registro diz isso no primeiro campo.
- Nenhuma integração automática com PRÉ, PANT ou PANTY.

## Testes

- `npm run test:cognitive` inclui `tests/unit/cognitive-timed-tasks.test.ts` (catálogo, faixas, texto do registro, ausência de gravação local, rota legada).
- `tests/e2e/cogteste-timed-tasks.mjs` na bancada sintética: as quatro tarefas abrem e voltam dentro da aba, sem chave do Cognitive Lab no navegador. Roda no workflow LIVE browser persistence guard.

## Rollback

Reverter o commit desta PR. Registros já salvos continuam no prontuário como avaliações observacionais com `instrumentId` `cogteste-cronometrado-*` e versão `cogteste-cronometrado-v1`.

## Provas novas (17/12/2026)

Autorização: Dr. Jadson, 17/12/2026, "Agora acrescente de forma lúdica aquelas que ainda não existem e que agregam por faixa etária". Todas marcadas "Nova · em revisão clínica" no app; textos de instrução e faixas aguardam a revisão dele.

| Prova | Faixa no app | Paradigma de base | Onde |
| --- | --- | --- | --- |
| Separa por cor e forma | 3 a 6 anos | DCCS (Zelazo 2006, doi:10.1038/nprot.2006.46) | `newTasks.ts`, runner existente |
| Coração e flor | 4 a 8 anos | Hearts and Flowers (Davidson 2006, doi:10.1016/j.neuropsychologia.2006.02.006) | `newTasks.ts`, runner existente |
| Qual é maior? | 6 a 12 anos | Stroop numérico (Henik e Tzelgov 1982, doi:10.3758/bf03202431) | `newTasks.ts`, runner existente com par de números |
| Corrida dos nomes | 5 a 12 anos | RAN (Denckla e Rudel 1976, doi:10.1016/0028-3932(76)90075-0) | `NewTaskRunners.tsx`, tempo marcado pelo adulto |
| Segura o tempo | 7 a 17 anos, experimental | Reprodução de tempo (Marx 2022, doi:10.1016/j.jaac.2021.12.004) | `NewTaskRunners.tsx` |
| Semáforo | 8 a 17 anos | Stop-signal (consenso Verbruggen 2019, doi:10.7554/eLife.46323) | `NewTaskRunners.tsx`, SSRT por integração |

Limites conhecidos: o Semáforo tem 36 ensaios de parada (o consenso recomenda mais) e só estima o SSRT quando a taxa de resposta ao sinal fica entre 25% e 75%; a Corrida dos nomes depende do tempo de reação do adulto; Segura o tempo não controla contagem mental. Nenhum estímulo, nome, texto ou norma vem do CogniFit.
