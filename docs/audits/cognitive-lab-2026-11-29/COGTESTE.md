# Cogteste — identidade visual e preparação de publicação

Atualização de 29/11/2026, solicitada após a entrega inicial `0090ab6`.

## Alteração entregue

- A aba da ficha do paciente agora se chama **Cogteste**. Caminho: Pacientes → abrir paciente → Cogteste. Mantida a permissão `clinical.write`; não foi criada rota pública ou prontuário paralelo.
- Cabeçalho com a logo mestre existente de Dr. Jadson Fraga, cartões arredondados, ícones, tons pastel e texto de seleção explícito, além da cor.
- Reutilizado o mascote já pertencente ao aplicativo. Ele aparece somente na seleção para menores de 12 anos, em larguras acima de 640 px. Não aparece na preparação, aplicação, pausa ou revisão de sessão. Para adolescentes, abertura sem mascote.
- Logo e decoração não são estímulos das tarefas. Sem animação contínua, recompensa, publicidade ou mudança em regras, latência, seed, resultados, adaptação, protocolo, schema ou versão das tarefas. `prefers-reduced-motion` respeitado no escopo local.
- Aviso de saída agora identifica corretamente o rascunho Cogteste, em vez do texto herdado da Sonda.
- Estilos limitados à feature, sem substituir a identidade global do app.

## Evidência visual/funcional

No navegador foi inspecionada a seleção desktop e em iframe de viewport CSS de 390 e 768 px. Cartões se reorganizaram em uma/duas colunas e a logo carregou. Em 768 px, conteúdo e largura útil medidos foram 758 px (10 px reservados à barra do browser), sem overflow. A inspeção de 320 px encontrou o mínimo de 320 px já imposto pelo body global, com viewport útil de 310 px quando o browser reserva barra: limitação do shell existente, não homologação de hardware móvel. O teste não simula leitor de tela, toque real ou precisão temporal de celulares.

A aplicação de atenção foi exercitada novamente pelo teclado, em caso sintético de 150 meses. Cabeçalho de sessão sem mascote (contagem DOM = 0), resposta correta, conclusão, 503 simulado após commit, reenvio e recarga: uma sessão recuperada, sem duplicidade, com referência fixa íntegra. Os handlers LIVE reais continuam por trás do harness sintético.

TypeScript, build completo e lint executados; as suítes cognitiva, patient-safety e quick-wins foram repetidas. O fechamento pós-integração com main está registrado na seção abaixo. Nenhum teste foi enfraquecido. As limitações clínicas e do portal/PRÉ/PANT/PANTY da entrega inicial continuam válidas.

## Publicação

O usuário autorizou merge/deploy nesta etapa. Os workflows oficiais exigem PR/checks e publicação da main por Cloudflare; Vercel é espelho do mesmo SHA. Não foi criado deploy alternativo em Sites, não foram alteradas permissões/segredos de produção e não se fará push direto em main.

A consulta às contas GitHub do Credential Manager do computador conectado foi **rejeitada pela revisão automática**, que apontou possível exposição de metadados de credenciais e ausência de autorização explícita para essa inspeção. A operação não foi contornada. O plugin GitHub foi novamente localizado, mas continua não instalado; `gh` local continua sem autenticação. É necessária conexão GitHub autorizada com acesso de escrita somente a `jadsonfraga/neuroped`, para enviar branch, abrir/revisar PR, verificar checks e executar os workflows existentes.

Reverter apenas o commit visual retorna o cabeçalho e o nome anterior da aba, mantendo registros e motor. Nenhuma migração nova.

## Fechamento da integração local

A branch incorporou `origin/main` em `fdf485a` (PRs #1433 e #1448) sem conflitos, preservando o painel de diários e a confirmação de arquivo de laudo. Commit de integração local: `b18622a`. Isso **não é merge da feature na main remota**.

Após essa integração, terminaram com saída 0:

- `npm run check && npm run lint`
- `npm run build`
- `npm run test:cognitive && npm run test:patient-safety && npm run test:live-diaries && npm run test:quick-wins`

Comparação de diff confirmou que motor, catálogo, contrato de sessão e persistência do laboratório não mudaram desde `0090ab6`. Os avisos preexistentes de tamanho de bundle continuam. O manifesto inicial é histórico de `0090ab6`; o manifesto `COGTESTE.sha256` identifica a revisão atual dos arquivos.

Sem CI remoto, PR remoto, merge em main ou deploy. Para verificar conclusão futura, conferir SHA do PR/checks, workflow Cloudflare bem-sucedido e Vercel com o mesmo SHA; executar a jornada sintética autorizada de produção prevista pelo repositório. Não substituir esses gates por um deploy direto.
