# Integridade clínica: prova de interface, fase 2

Complementa o PR #1851 e depende do bloqueio à gravação da triagem livre nele.
Somente cadastros fictícios, Chromium local e SQLite descartável; o navegador
bloqueia comunicação externa. Roteamento/login e escolha da clínica usam
a infraestrutura sintética de UI existente. As rotas clínicas exercitadas
usam os handlers/middleware reais e a fixture SQLite.

| Fronteira | Prova ou pendência |
|---|---|
| Cadastro → PRÉ | Dois nomes parecidos e datas diferentes criados pela interface. Identidade e nascimento recuperados do backend. Texto livre mostrado na tela sem evento no banco; a prova dedicada do #1851 cobre impressão marcada e sem assinatura. |
| Atendimento → prontuário | Anamnese escrita e salva pela interface. Leitura de cada paciente no backend; A → B com alteração não salva em A e recarga de B. Abertura de atendimento vinculada à agenda não entra neste teste. |
| Prontuário → documento | Editor independente aberto pela ficha, sem levar rascunho de A para B; nenhuma gravação ao preencher o editor. Rascunhos privados de teste criados pelos handlers, não pelo editor, depois relidos no painel Documentos em A → B → A. Não testa emissão vinculada a agendamento, publicação ou família. |
| Sessão | Após expiração do token do fixture, tentativa pela tela recebe 401 do backend; eventos cifrados antes/depois iguais; recarga pede login e não mostra a ficha. |
| PANT | `npm run test:e2e:pant-contract-synthetic`: aceite sintético pelo hash exato, PDF de prova, certificado efêmero e verificação independente com OpenSSL/Poppler, reabertura byte a byte em destino SQLite isolado. Não equivale a aceite médico, validação ICP-Brasil, emissão clínica ou homologação remota. `BLOCKED_EXTERNAL_PANT_V12`: responsável pelo PANT entrega runtime canônico BUS → CURRENT → V12 e manifesto/ativos vigentes verificáveis; médico aprova o texto pelo hash; operador autorizado executa QA, verificação de assinatura e releitura no destino de homologação. |
| Produção R2 | Não ler objeto sem a confirmação de que é sintético e acesso restrito de leitura. O health exige recibo privado de duas clínicas fictícias distintas, exportações e jobs concluídos, auditoria de execução e metadados de objeto (tamanho, ETag, content type e no-store) consistentes. O mantenedor Cloudflare/LGPD executa releitura de manifestos e confere SHA-256 dos bytes, mais a consulta somente leitura ao registro de execução. O smoke atual cria fixtures/escreve recibo; não deve ser disparado sob instrução de não escrever no D1. Se não houver recibo prévio, não forjar prova nem iniciar outro processo com escrita nesta fase. |
| MEVO | Pedir ao fornecedor documentação/autenticação, credenciais de homologação por canal seguro e farmácia de teste com validação, dispensação, cancelamento e consulta de status vinculada à mesma prescrição. Sem contrato ou flag alterada. |

Executar com build local autenticado, sem acesso público. O teste usa
`dist/public`; gerar com `VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false VITE_API_URL='' VITE_ZONE=full npm run build:client`.
Com Chromium local: `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/caminho/chromium node --import tsx tests/e2e/integridade-jornada-interface.ts`.
Reversão: estes arquivos são apenas teste e auditoria; sem migração ou runtime.
