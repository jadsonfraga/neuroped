# BrincaMente — banco e interface mediada

Esta fatia entrega atividades autorais em português, sem copiar arte, texto ou gabarito de aplicativos comerciais. A dificuldade muda pela tarefa e o número de escolhas, não por classificação da criança. A faixa é uma sugestão de disponibilidade para liberação humana, não norma de desenvolvimento. Não há autoavanço por desempenho. As opções da criança não são persistidas ou enviadas pelo componente: somente o adulto preenche o relato final e, se quiser, informa o tempo observado.

O catálogo traz duas atividades por objetivo, duas rodadas por atividade e guia breve em primeira pessoa ou tom de consulta, com alternativa sem tela. O texto pode ser lido pelo adulto. Nenhum áudio, clonagem ou fornecedor de voz foi habilitado.

## Prova reproduzível

```sh
npm ci
node --import tsx --test tests/unit/brincamente-{catalog.test.mjs,boundary.test.ts}
npm exec -- vite build --config tests/fixtures/brincamente/vite.config.mjs
npx playwright install chromium
node tests/e2e/brincamente.mjs
```

A entrada da demonstração mora em `tests/fixtures`: não é uma rota do aplicativo, não usa autenticação real e não integra o build do portal. O teste confere flag desligada, filtragem, navegação por teclado, alvos de toque, ocultação do modelo, taxonomia e preservação do relato se o envio falhar. O callback da demonstração guarda apenas um registro fictício na memória da página.

## Integração da próxima frente

A interface recebe somente IDs já liberados para a criança, idade em meses, flag e callback de gravação. O filtro visual de faixa **não** substitui autorização.

- No servidor, exigir `BRINCAMENTE_ENABLED === "true"` em toda operação; ausente ou outro valor desabilita. O cliente só deve montar a aba após consultar o estado autorizado. Não adicionar rota pública, menu inferior ou caminho pela área da criança.
- Reutilizar a sessão familiar canônica e contexto validado da equipe. A recepção libera atribuições no escopo concedido, não ganha leitura de notas clínicas. A família não escolhe a identidade da criança nem recebe um catálogo aberto.
- Para cada gravação, validar no servidor faixa e atribuição ativa, taxonomia literal, duração opcional e limite da nota. Deduplicar repetição da mesma sessão mesmo após timeout. Provar efeito no banco antes de confirmar, guardar a nota protegida e vincular a trilha de auditoria sem texto clínico.
- No painel profissional, listar apenas relatos da mesma criança e clínica junto ao Seguimento Online. Identificar como “registro da família”, sem inferir desempenho, classificar ou misturar as fontes. Testar armazenamento, revisão, perda de rede e revogação com banco descartável e dados fictícios.
- Antes de qualquer ativação, validar política de retenção e exclusão, resultados no navegador móvel e conteúdo do guia com a coordenação.

Reversão: reverter este PR remove somente banco de conteúdo, componente, documentação e testes sintéticos. Não há migração, dado real nem alteração de rota, menu, permissão ou configuração.
