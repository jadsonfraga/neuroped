# Atividades guiadas · 15 HTMLs
Acesso em **Atendimento → Atividades guiadas**. Cada atividade tem um endereço próprio; a porta de entrada filtra por meses completos sem alterar o seletor etário da atividade. As cinco edições da Trilha escolar continuam distintas. Os dois roteiros 20+ ficam identificados como adultos e não aparecem para menores de 240 meses. O catálogo não muda rotas da Amanda ou da Trilha OBSERVA-TEA.

Os 15 arquivos fornecidos conservam os estímulos, enunciados, estações e respectivos motores. O manifesto identifica cada arquivo de origem pelo SHA-256 dos bytes pré-adaptação; os ZIPs não são incluídos. A interface usa cartões por faixa, instruções curtas de aplicação, progresso de estação (não desempenho), alvos de toque maiores e visual de movimento reduzido. Propostas de conversa continuam mediadas; a interface não as torna testes independentes.

## Limites e isolamento
Sala de uso profissional, acessível somente com sessão remota de administrador ou profissional. O operador administrativo, o leitor, o visitante e o PIN local não liberam o catálogo nem as abas diretas. O Exame via Assistente mantém seus papéis originais. A moldura tem origem opaca (sandbox, com scripts mas sem mesma origem, pop-ups ou submissão externa de formulários) e política que bloqueia conexões de rede a partir da atividade. Os motores são recursos locais versionados de build; os 15 documentos não são publicados como páginas públicas. Os links externos foram desativados, mantendo os títulos das referências. Campos de identificação, cópia automática e impressão não são oferecidos. Não há comunicação entre moldura e app, API de gravação, armazenamento, envio, pontuação nova, norma nem diagnóstico. Não inclua identificadores em texto livre. O registro em memória é descartado ao encerrar, recarregar, sair ou mudar de sessão/clínica. Tocou na tela não identifica o autor do toque. A proposta é experimental e não diagnóstica, sem validação psicométrica apresentada.

## Prova local e reversão
- node --import tsx --test tests/unit/atividades-guiadas.test.mjs tests/unit/known-routes-sync.test.mjs
- npm run check, npm run lint, build cliente autenticado.
- Com Chromium, Miniflare e bundle do Pages Worker locais, use as variáveis PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, SCALE_RETRY_MINIFLARE e SCALE_RETRY_WORKER; execute node --import tsx tests/e2e/fixtures/run-live-scale-save-retry.mjs --guided-activities. O runner cria e descarta seu próprio D1.
- Reversão por revert do commit do módulo, sem migração, arquivo de paciente ou alteração de configuração.
