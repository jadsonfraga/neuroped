# DIRECT-5 — Refinamento e E2E
Escopo aprovado: aba própria em Destaques, cinco estações avulsas ou bateria completa de dez oportunidades por faixa, sem duplicar módulos. Reutilizar proteção clínica, rotas, relatório e mecanismo de salvamento existentes. Não alterar backend, dados ou instrumentos licenciados.
1. Escrever E2E que falha na ausência da rota e das estações selecionáveis; testar 40 tarefas por meio de navegador autenticado com assistente sintética, limites de idade, pausa, estímulos, controles, relatório parcial e ausência de escrita clínica.
2. Registrar /direct5 em App, knownRoutes, menu e guardas; manter acesso rápido nos testes cognitivos.
3. Implementar painel por domínio e aplicação avulsa, conservar registros na sessão, exigir confirmação de reinício/saída, reportar tarefas não aplicadas. Preservar modo completo. Adicionar critérios objetivos descritivos, sem classificação automática.
4. Rodar unidade, check, lint, build e E2E; acrescentar gate CI dedicado. Registrar evidência e bloqueios; não publicar com CI pendente.
