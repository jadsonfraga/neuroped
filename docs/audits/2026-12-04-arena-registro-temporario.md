# Arena em sessão remota: registro temporário
Base: `12e56e644cf2bae23399da60bec4d2f3bf482410`.

A Arena tentava salvar a ficha por uma chamada que é neutralizada pela política LIVE. Não informava a perda na recarga e podia aparentar a mesma opção de retomada da configuração local.

- Em sessão remota, não lê, grava ou limpa a chave de armazenamento da ficha. Conta, clínica e epoch identificam a instância temporária; sessão diferente não herda a rodada.
- Há aviso antes da partida, confirmação de saída/recarga quando possível e botão de exportação explícita em Leitura. Depois do clique, a interface informa que o download foi solicitado, pois não pode confirmar a gravação do dispositivo.
- Configuração local explícita conserva o caminho de armazenamento anterior. Nada é enviado ao prontuário. Nenhuma permissão, política de privacidade, banco, protocolo, faixa ou mecânica alterados.
- Teste de navegador: `node tests/e2e/arena-live-temporaria.mjs`. Exercita aviso, cancelamento de saída/recarga, exportação, partida limpa ao retornar e ausência de chave em sessão sintética. Teste do motor: `node --import tsx --test tests/unit/arena.test.ts`.
- Rollback: reverta o PR; nenhuma mudança de esquema ou dados.

## 16/12/2026 · Arena como instrumento de pré-consulta

O Dr. decidiu que a NeuroPad Arena é instrumento de pré-consulta, não material de treino. A tela da criança deixa de ter o botão Lanterna (que marcava a resposta ou mostrava a palavra) e deixa de mostrar estrelas apagadas por erro. O retorno de cada letra na constelação passa a ser neutro (“Letra registrada.”). A mecânica do jogo, o banco por faixa, o registro e a leitura para a equipe não mudam; as funções de lanterna continuam no motor, sem caminho na tela. Teste: `tests/unit/arena-pre-consulta.test.ts`. Reversão por revert do PR, sem migração.
