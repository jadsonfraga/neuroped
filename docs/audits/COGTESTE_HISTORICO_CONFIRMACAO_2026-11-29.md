# Cogteste: gravação confirmada não equivale a histórico atualizado

Base: `d0642af3b3d69a1326bd2290216b26e02136f264` (#1458).

A resposta de sucesso do POST confirmava a gravação, mas a mesma mensagem declarava o histórico atualizado antes de terminar o GET. Se a leitura falhasse, a interface também listava todos os domínios como sem sessão recuperada. A mensagem de gravação agora confirma somente o POST. Durante a releitura ou após erro, o painel não publica a cobertura; a tentativa de recarregar faz somente leitura. Não há alteração de persistência, acesso, classificação clínica ou banco.

## Reprodução

- Compile o frontend autenticado (`VITE_AUTH_MODE=remote VITE_API_URL='' npm run build:client`) e as Pages Functions locais com Wrangler 4.168.0 (`wrangler pages functions build functions --outdir <worker>`). Instale Chromium do Playwright.
- Defina `COGTESTE_TEST_MINIFLARE` com o módulo Miniflare da mesma instalação e `COGTESTE_TEST_WORKER` com o arquivo `index.js` compilado. Execute `node tests/e2e/cogteste-history-reload.mjs`.
- O caso abre uma ficha fictícia no Chromium, persiste em Pages/D1 descartável (POST 201), simula indisponibilidade somente na releitura (GET 503) e exige que o painel não alegue histórico atualizado ou ausência de avaliações. O botão de recarregar deve recuperar a avaliação sem outro POST e com exatamente uma linha no banco.
- O caso reproduziu a falsa confirmação antes da correção. Não usa produção, registros reais, credenciais reais ou chamadas externas do aplicativo.

Reversão isolada: reverta este PR para voltar à indicação anterior. Não há alteração de banco, permissão, catálogos ou integração externa.
