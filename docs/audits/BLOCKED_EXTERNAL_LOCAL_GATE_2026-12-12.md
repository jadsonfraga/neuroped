# Bloqueio externo: gate local de privacidade (12/12/2026)

| Campo | Estado |
| --- | --- |
| Sistema | Cloud workspace / GitHub HTTPS |
| Acesso necessário | Rede funcional para clonar o repositório e instalar dependências |
| Ação que falta | Rodar `npm ci`, `npm run check`, `npm run lint`, `node --import tsx tests/unit/storage-mode-statement.test.ts` e `npm run verify` no SHA desta PR |
| Erro observado | `git ls-remote` falha: `Failed to connect to proxy port 8080`; sem proxy, DNS de github.com indisponível |
| Risco de não executar | Não há prova local das alterações; conferir os checks GitHub Actions do mesmo SHA antes de merge |
| Como verificar conclusão | Executar os comandos acima com exit code 0 e conferir os checks da PR |

Sem dados clínicos ou segredos.
