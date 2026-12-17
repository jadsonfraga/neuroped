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
