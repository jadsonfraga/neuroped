# Avaliar direto: seleção descritiva, sem novos instrumentos

## Motivo e escopo
O mapa das abas exige que a assistente procure manualmente uma tarefa por idade, universo clínico e forma de resposta. A nova rota demonstra um único destino que já existe e explica preparação, requisito de compreensão e destino do registro. O seletor fica disponível aos papéis da avaliação via assistente; para cada destino chama a política de navegação vigente. Nenhum papel de destino foi ampliado.

- A lista é intencionalmente curada, não uma bateria diagnóstica. Se não houver tarefa compatível, não sugere uma substituição inespecífica. Números exibe símbolos, não quantidade. A entrada respeita os limites atuais: EON 24–71 meses, Pragmática direta 24–215, Reconhecimento Visual 12–239 (12–23 somente mediado). Nenhuma norma nova.
- Pragmática recebe apenas idade no fragmento da rota, não paciente, diagnóstico ou relato. Língua/compreensão e modalidade permanecem escolhas distintas na própria ferramenta.
- Voltar conserva a escolha em memória da sessão/conta/clínica da aba. Não grava em storage, em API ou no prontuário, não transfere resultado de instrumento e não afeta o pódio de escalas.
- Idade automatizada só ocorre onde existe contrato; demais cartões dizem quando escolher a faixa na própria ferramenta. Nenhum banco foi alterado ou estendido a 20 anos.

## Testes e reversão
- `node --import tsx --test tests/unit/avaliar-direto.test.ts tests/unit/social-mind-discovery.test.ts tests/unit/route-guard-policy.test.ts tests/unit/featured-navigation.test.ts`.
- `node tests/e2e/avaliar-direto.mjs`, Chromium com autenticação simulada local, 48/215/216, retorno, profissional e operador, destino conhecido, sem mutações.
- Reverter o PR remove o atalho, seletor e pré-preenchimento de Pragmática; nenhuma migração ou registro afetado.
