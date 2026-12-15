# Superpowers · v1

Estado: implementado no branch `claude/wonderful-bell-fxjhxv` e incluído na PR para `main` (escopo: Superpowers). Conteúdo **não validado clinicamente**; a aplicação declara isso em cada roteiro.

## O que é

Seção `/superpowers` do NeuroPed com dez roteiros observacionais autorais: cinco edições da Trilha de Observação (6–12 anos), Circuito Visual 2–6, Circuito de Habilidades 2–6 e 6–13, Oficina de Descobertas 2–6 e 6–17. Os HTML foram recebidos em 2026-12-09 e foram importados em `shared/superpowers/content/` **sem edição de texto**. A Edição 1 recebeu depois uma correção funcional: mudar faixa ou modo não reatribui uma tentativa já iniciada; o rascunho permanece disponível no contexto original.

Cada roteiro tem **rota própria**, no padrão de OBSERVA-TEA-2A6: cabeçalho com o nome da ferramenta e linha de apoio, e entrada em DESTAQUES e em TRIAGEM E FERRAMENTAS.

## Procedência

Digests SHA-256 dos bytes dos arquivos-fonte (12 primeiros caracteres). A API calcula o digest completo a cada resposta.

| Aba | id | Rota própria | Arquivo-fonte | Bytes | sha256 (12) |
|---|---|---|---|---:|---|
| Trilha 6–12 · Edição 1 | `trilha-observacao-6-a-12` | `/superpowers-trilha-6-12-ed1` | `Trilha-Observacao-6-a-12.html` | 22445 | `9f5374f34ebb` |
| Trilha 6–12 · Edição 2 | `trilha-observacao-6-a-12-v2` | `/superpowers-trilha-6-12-ed2` | `Trilha-Observacao-6-a-12-v2.html` | 29103 | `14dff6ce20e6` |
| Trilha 6–12 · Edição 3 | `trilha-observacao-6-a-12-v3` | `/superpowers-trilha-6-12-ed3` | `Trilha-Observacao-6-a-12-v3.html` | 33356 | `9cf59cd91288` |
| Trilha 6–12 · Edição 4 | `trilha-observacao-6-a-12-v4` | `/superpowers-trilha-6-12-ed4` | `Trilha-Observacao-6-a-12-v4.html` | 39430 | `707e70595951` |
| Trilha 6–12 · Edição 5 | `trilha-observacao-6-a-12-v5` | `/superpowers-trilha-6-12-ed5` | `Trilha-Observacao-6-a-12-v5.html` | 46748 | `7865a49785a8` |
| Circuito Visual · 2–6 | `circuito-visual-2-a-6` | `/superpowers-circuito-visual-2-6` | `Circuito-Visual-2-a-6.html` | 25465 | `9d55bf2e5389` |
| Circuito de Habilidades · 2–6 | `circuito-de-habilidades-2-a-6` | `/superpowers-circuito-habilidades-2-6` | `Circuito-de-Habilidades-2-a-6.html` | 30184 | `8f4ce2e856b5` |
| Circuito de Habilidades · 6–13 | `circuito-de-habilidades-6-a-13` | `/superpowers-circuito-habilidades-6-13` | `Circuito-de-Habilidades-6-a-13.html` | 34387 | `527e0608f1e3` |
| Oficina de Descobertas · 2–6 | `oficina-de-descobertas-2-a-6` | `/superpowers-oficina-descobertas-2-6` | `Oficina-de-Descobertas-2-a-6.html` | 29649 | `3e1267438553` |
| Oficina de Descobertas · 6–17 | `oficina-de-descobertas-6-a-17` | `/superpowers-oficina-descobertas-6-17` | `Oficina-de-Descobertas-6-a-17.html` | 32255 | `83d12043ffb1` |

## Padrão de fases Preparar · Mostrar · Registrar (2026-12-15)

Cada roteiro ganhou uma navegação de fases sobre as suas cinco seções, que já
existiam nesta ordem: configuração (**Preparar**); mapa/escolha e apresentação
(**Mostrar**); registro e resumo/fechamento (**Registrar**). Os botões da barra
de fases rolam até a primeira seção da fase e marcam a fase atual; as ações
reais da aplicadora (Apresentar/Mostrar, Registrar) também movem a marca. A
rolagem respeita `prefers-reduced-motion`. É camada estrutural: nenhum item,
texto, opção ou comportamento de observação mudou — os digests abaixo são os
dos arquivos já com a navegação. A matriz aba a aba está em
`docs/superpowers/MATRIZ_DEZ_ABAS.md`. Piloto: Oficina de Descobertas 2–6;
depois o mesmo padrão nas outras nove, com o mesmo teste travando presença,
ordem e lógica das fases nas dez.

## Como o conteúdo chega ao navegador

1. **Dados:** `GET /api/superpowers/:id` (Function). A autenticação vem do middleware de `/api`; o papel é validado em `functions/api/superpowers/_access.ts` (`admin`, `professional` e `operator`). `reader` e `visitor` recebem 403. Não há escrita, persistência nem dado de paciente. O `sha256` da resposta é calculado no servidor sobre o HTML; o módulo gerado não guarda digest, porque o audit de acesso reprova hashes de 64 caracteres hexadecimais em código.
2. **Moldura:** a aba carrega `client/public/superpowers/frame.html`, um shell estático sem dados, dentro de `sandbox="allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox"`, **sem** `allow-same-origin`. A origem fica opaca: a moldura não acessa storage, cookies nem o DOM do app. Na moldura, o botão seleciona o resumo integral para cópia manual. O HTML aberto fora da moldura mantém a tentativa de cópia por gesto explícito.
3. **Entrega:** a moldura envia `superpowers:ready`; o app responde com `superpowers:render` e o HTML; a moldura faz `document.write`. A interface espera a confirmação real da moldura e oferece nova tentativa se ela não chegar; o evento `load` sozinho também ocorre em páginas de erro. Não usamos `srcdoc`: a CSP do app (`script-src 'self'`) bloquearia os scripts inline, e essa CSP não pode ser afrouxada.
4. **Cabeçalhos da moldura** (`client/public/_headers`): removem `X-Frame-Options` e a CSP da regra `/*` (com `!`, antes de definir os próprios) e definem `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`, `script-src 'unsafe-inline'`, `Cache-Control: no-store`.
5. **Service worker:** `/superpowers/frame.html` não é interceptado nem guardado (`client/public/sw.js`).

Por que não `/api/...` como `src` do iframe: o middleware de `/api` sobrescreve os cabeçalhos da resposta com `X-Frame-Options: DENY` e `default-src 'none'`. A autenticação também é só por `Authorization: Bearer`, que a navegação de iframe não envia.

## Rotas, destaque e menu

- **Hub:** `/superpowers`, com as dez abas. Continua no grupo ATENDIMENTO.
- **Roteiro próprio:** cada uma das dez rotas renderiza `SuperpowersToolPage` com o id da aba (`App.tsx`). O cabeçalho mostra o nome da ferramenta e a linha de apoio, e a moldura é a mesma do hub.
- **DESTAQUES:** os dez roteiros entram logo abaixo de OBSERVA-TEA-2A6, com tom `priority`. Como consequência, Reconhecimento Visual, Testes cognitivos, Pacientes, Agenda, Laudos e Receita C1 descem dez posições.
- **TRIAGEM E FERRAMENTAS:** o mesmo bloco contínuo logo abaixo de OBSERVA-TEA-2A6.
- **Nome:** `<ferramenta> · Superpowers` (por exemplo, `Trilha 6–12 · Edição 1 · Superpowers`). O nome vem depois da marca porque a barra lateral corta em cerca de 31 caracteres: com "Superpowers" na frente, as cinco edições da Trilha apareciam todas como "Superpowers · Trilha 6–12 · Edi…".
- **Fontes de verdade:** `shared/superpowers/catalog.ts` (`SUPERPOWERS_TOOLS`) define rota, nome e linha de apoio. `App.tsx`, `knownRoutes.ts`, `routeGuardPolicy.ts` e `navigation.ts` repetem as rotas em literal, porque os guards auditam literais. `tests/unit/superpowers-tools.test.ts` falha se qualquer um divergir.

## Decisões tomadas (defaults; revisar)

- **Acesso:** `admin`, `professional` e `operator`, em sessão remota. `operator` foi liberado por decisão do responsável nesta PR. `reader` e `visitor` ficam de fora. Os roteiros estão em `ASSISTANT_EXAM_ROUTES`, portanto são remote-only (modo local nunca libera), e recebem `DIRECT_TEST_ROLES` pelo mapa. A override específica de `/superpowers` saiu, porque não era mais necessária.
- **Não grava no paciente:** diferente de OBSERVA-TEA-2A6, que tem `SaveToPatient`, os roteiros Superpowers não são salvos. O cabeçalho diz isso na tela. Gravar exigiria decidir modelo de dado e vínculo com o paciente.
- **Reader:** fora. OBSERVA-TEA-2A6 libera reader; essa decisão não foi tomada para Superpowers.
- **Conteúdo sem reescrita:** os requisitos (sem pontos, cronômetro ou retorno de acerto/erro; família e escola na trilha; sem QI nem inteligência geral em 2–6 e 6–13; instrumentos licenciados só como referência) são **verificados por teste**, não reescritos. Frases negativas do próprio roteiro ("sem escore") são regras e não contam como violação.
- **Rótulo "Edição 1":** o arquivo sem sufixo é tratado como primeira edição. O pacote não traz numeração explícita.
- **Ícone 🏅:** aparece como ícone de tema em uma lista ("Esporte da turma"); não é recompensa e não entra na checagem de recompensa.
- **Registro Amanda:** o commit `a3f8ba31` (registro de bloqueio da prova Amanda, outro domínio) está no histórico do branch, mas foi revertido por `83c8743a` para ficar fora do diff desta PR. Se o registro for desejado, deve seguir em PR própria.

## Verificação

Rodado localmente nesta sessão, com código de saída 0:

- `npm run superpowers:check`: módulo gerado em dia com os HTML-fonte.
- `npm run test:superpowers`: **93 testes**, 0 falhas. Conteúdo (fonte íntegra, sem rede, armazenamento, cronômetro ou API dinâmica; sem mecânica de pontuação nem recompensa; requisitos por tipo), API (401/403/404/200, papéis incluindo `operator`, ids de protótipo e travessia), acesso (guard, rota, cabeçalhos efetivos, protocolo entre app e moldura, teclado WAI-ARIA, exclusão no service worker) e ferramentas (catálogo, App, cabeçalho, acesso por rota, destaque e menu).
- `npm run test:known-routes`: 160 rotas em `App.tsx` conhecidas.
- `node --import tsx tests/unit/route-guard-policy.test.ts` (operator nas dez rotas e no hub), `tests/unit/featured-navigation.test.ts` (nova sequência do destaque), `direct5`, `amanda` e `amanda-audit-v18` (suítes de workflows que tocam `App.tsx` e `navigation.ts`).
- `npm run audit:navigation`, `audit:access`, `validate:public`, `guard:open-access`, `guard:clinical-artifacts`.
- `npm run check`, `npm run lint` (`--max-warnings=0`), `npm run build`.
- `node tests/e2e/featured-navigation.mjs`: hierarquia do menu, Sonda e OBS no topo, Marcação e Conecta no fim.
- `npm run test:e2e:superpowers` (Chromium, `_headers` emulado): dez abas montam a moldura; rascunho sobrevive à troca de aba; moldura recebe `SecurityError` ao tentar acessar pai, `localStorage` e `document.cookie`; cada uma das dez rotas próprias mostra o nome do catálogo e a moldura da aba correspondente, sem `allow-same-origin`; zero escrita em `/api`; zero requisição para fora da origem; cabeçalhos da moldura e do app; sem violação de CSP; `operator` acessa; `reader` negado no hub e em rota própria. Foram **10** avisos de bloqueio de foco na política de permissões (ver limite abaixo); nenhum é violação de CSP ou erro de script.
- Workflow novo `.github/workflows/superpowers.yml`: roda `superpowers:check`, `test:superpowers` e o e2e em PR que toca os arquivos do Superpowers. Até este commit, nenhum workflow rodava essa suíte.

**Limites:**
- A emulação de `_headers` foi escrita a partir da leitura do arquivo. Ela não reproduz a borda da Cloudflare Pages. A semântica de `!` seguida de definição na mesma regra é a esperada, mas só se confirma em produção.
- **Foco na moldura:** alguns roteiros chamam `focus()` sem gesto do usuário. O navegador pode bloquear esse foco e registrar um aviso. Não medi se a navegação por teclado é afetada.
- Não há login de produção nesta sessão: a verificação logada usa sessão sintética no navegador de teste.

## Publicação e rollback

- **Merge:** squash em `main`. Push em `main` dispara os workflows de deploy (Cloudflare Pages Functions e D1, espelho Vercel no mesmo SHA, GitHub Pages).
- **Rollback:** `git revert` do commit de squash em `main` e novo deploy, ou redeploy do SHA anterior. A funcionalidade não grava dados, então não há migração nem restauração de dados a reverter. Reverter restaura o acesso a `admin` e `professional` e remove as dez rotas e os itens de menu.
- **Checagens pós-deploy (a executar após o merge):** `curl -sI` em `/superpowers/frame.html` (uma única CSP com `frame-ancestors 'self'` e `X-Frame-Options: SAMEORIGIN`); `sw-build.js` com o SHA do merge; `GET /api/superpowers/circuito-visual-2-a-6` sem autenticação deve dar 401; rota própria presente no bundle.
- **PWA:** usuários com o app instalado podem ver o menu antigo até o service worker atualizar. Um recarregamento pode ser necessário.

## Pendências (não feitas)

1. **Produção logada:** não testada. Sem credencial de produção, só a checagem sem autenticação é possível.
2. **Gravação no paciente:** não implementada (decisão acima). Decidir se roteiros Superpowers devem ser salvos no prontuário, como OBSERVA-TEA-2A6.
3. **Reader:** decidir se recebe acesso como em OBSERVA-TEA-2A6.
4. **Revisão clínica:** os dez roteiros precisam de revisão do responsável técnico. Nenhuma validação foi feita aqui.
6. **Referências comerciais e instrumentos:** o conteúdo tem links de editoras (Hogrefe, Pearson, Vetor) e menções a WISC-V, NEUPSILIN-Inf e ADOS-2 com limites de faixa etária. Ficaram como estão. Decidir se permanecem.
7. **Foco na moldura:** decidir se a moldura recebe `focus-without-user-activation`. Liberar amplia a permissão da moldura; não liberar mantém o bloqueio descrito em Verificação.
8. **Densidade do destaque:** DESTAQUES passou a ter dez entradas a mais. Se for muito, a alternativa é um único item que abre o hub com as abas.

## Como atualizar um roteiro

Substituir o HTML em `shared/superpowers/content/`, rodar `npm run superpowers:build`, depois `npm run test:superpowers` e `npm run test:e2e:superpowers`. O id é o nome do arquivo em minúsculas. Um roteiro novo também precisa de entrada em `shared/superpowers/catalog.ts` (aba e ferramenta), rota em `App.tsx`, `knownRoutes.ts`, `routeGuardPolicy.ts` (`ASSISTANT_EXAM_ROUTES`), `navigation.ts` (DESTAQUES e TRIAGEM) e nas listas de `tests/unit/superpowers-tools.test.ts` e `tests/e2e/superpowers.mjs`. Os testes falham se qualquer um divergir.

## Arquivos principais

- `shared/superpowers/content/*.html`, `shared/superpowers/catalog.ts` (`SUPERPOWERS_TABS`, `SUPERPOWERS_TOOLS`)
- `scripts/superpowers/build-content.mjs` (gerador e verificação de frescor)
- `functions/api/superpowers/[id].ts`, `_access.ts`, `_content.generated.ts`
- `client/public/superpowers/frame.html`, `client/public/_headers`, `client/public/sw.js`
- `client/src/features/superpowers/` (`SuperpowersPage.tsx` hub, `SuperpowersToolPage.tsx` roteiro próprio, `SuperpowersPanel.tsx` moldura, `frameProtocol.ts`), `App.tsx`, `knownRoutes.ts`, `routeGuardPolicy.ts`, `navigation.ts`
- `scripts/lib/headers-file.mjs`, `scripts/lib/browser-audit-runtime.mjs` (emulação opt-in), `scripts/lib/synthetic-clinical-api.mjs`
- `tests/unit/superpowers-*.test.ts`, `tests/e2e/superpowers.mjs`, `.github/workflows/superpowers.yml`

### Correções de aplicação e recuperação

- Trilha E1 preserva a faixa e o modo do rascunho até a confirmação; mudar o contexto não reclassifica a observação.
- Os três circuitos e as duas oficinas não apresentam nem registram uma missão se os meses completos informados forem inválidos. O campo continua opcional; tentativa anterior e rascunho não são apagados.
- A pausa do Circuito Visual conserva a escolha: não é possível limpar a seleção enquanto o estímulo estiver oculto.
- A verificação em Chromium abre as dez abas e suas rotas próprias, cobre entrada inválida, cópia/seleção manual, cancelamento de limpeza e recuperação após erro da moldura. Nenhuma destas mudanças adiciona armazenamento ou vínculo com prontuário.
- Nas dez abas, a confirmação de cópia ou seleção não permanece depois de mudar o resumo. Nas cinco Trilhas, a impressão contém o resumo integral, sem duplicar os campos editáveis do fechamento.
