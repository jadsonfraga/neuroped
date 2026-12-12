# Bloqueio externo: gate local de Qualidade (12/12/2026)

| Campo | Estado |
| --- | --- |
| Sistema | Cloud workspace / acesso GitHub por HTTPS |
| Acesso necessário | Rede funcional para `git clone` e instalação das dependências do repositório |
| Ação que falta | Clonar `jadsonfraga/neuroped` e executar `npm ci`, `npm run check`, `npm run lint` e `npm run verify` no SHA da PR #1697 |
| Erro observado | `git clone --depth 1` falhou: `Failed to connect to proxy port 8080`; sem proxy, DNS de `github.com` indisponível |
| Risco de não executar | Não há prova local de tipo, lint ou suíte de release; os checks de CI devem ser inspecionados antes de qualquer merge |
| Como verificar conclusão | Executar os comandos acima e registrar códigos de saída 0; conferir também os checks da PR no mesmo SHA |

Nenhum dado clínico ou segredo foi usado nesta verificação.
