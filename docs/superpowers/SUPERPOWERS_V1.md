# Superpowers · v1

Estado: implementado no branch `claude/wonderful-bell-fxjhxv`, não publicado. Conteúdo **não validado clinicamente**; a aplicação declara isso em cada aba.

## O que é

Seção `/superpowers` do NeuroPed com dez roteiros observacionais autorais em abas: cinco edições da Trilha de Observação (6–12 anos), Circuito Visual 2–6, Circuito de Habilidades 2–6 e 6–13, Oficina de Descobertas 2–6 e 6–17. Os HTML foram recebidos em 2026-12-09 e estão em `shared/superpowers/content/` **sem edição de texto**.

## Procedência

Digests SHA-256 dos bytes dos arquivos-fonte (12 primeiros caracteres). A API calcula o digest completo a cada resposta.

| Aba | id | Arquivo-fonte | Bytes | sha256 (12) |
|---|---|---|---:|---|
| Trilha 6–12 · Edição 1 | `trilha-observacao-6-a-12` | `Trilha-Observacao-6-a-12.html` | 19564 | `e92ec60f281e` |
| Trilha 6–12 · Edição 2 | `trilha-observacao-6-a-12-v2` | `Trilha-Observacao-6-a-12-v2.html` | 26772 | `17b134162b8d` |
| Trilha 6–12 · Edição 3 | `trilha-observacao-6-a-12-v3` | `Trilha-Observacao-6-a-12-v3.html` | 31025 | `ddfb1dfcf4c9` |
| Trilha 6–12 · Edição 4 | `trilha-observacao-6-a-12-v4` | `Trilha-Observacao-6-a-12-v4.html` | 37099 | `d628f0f7c1ac` |
| Trilha 6–12 · Edição 5 | `trilha-observacao-6-a-12-v5` | `Trilha-Observacao-6-a-12-v5.html` | 44417 | `0e9d93d93654` |
| Circuito Visual · 2–6 | `circuito-visual-2-a-6` | `Circuito-Visual-2-a-6.html` | 22802 | `1ccb6f7b9214` |
| Circuito de Habilidades · 2–6 | `circuito-de-habilidades-2-a-6` | `Circuito-de-Habilidades-2-a-6.html` | 27587 | `fe55786f8cfe` |
| Circuito de Habilidades · 6–13 | `circuito-de-habilidades-6-a-13` | `Circuito-de-Habilidades-6-a-13.html` | 31785 | `ae9d5db50be9` |
| Oficina de Descobertas · 2–6 | `oficina-de-descobertas-2-a-6` | `Oficina-de-Descobertas-2-a-6.html` | 26909 | `74629c39e23c` |
| Oficina de Descobertas · 6–17 | `oficina-de-descobertas-6-a-17` | `Oficina-de-Descobertas-6-a-17.html` | 29523 | `ed8ed5b68818` |

## Como o conteúdo chega ao navegador

1. **Dados:** `GET /api/superpowers/:id` (Function). A autenticação vem do middleware de `/api`; o papel é validado em `functions/api/superpowers/_access.ts` (somente `admin` e `professional`). `operator`, `reader` e `visitor` recebem 403. Não há escrita, persistência nem dado de paciente. O `sha256` da resposta é calculado no servidor sobre o HTML; o módulo gerado não guarda digest, porque o audit de acesso reprova hashes de 64 caracteres hexadecimais em código.
2. **Moldura:** a aba carrega `client/public/superpowers/frame.html`, um shell estático sem dados, dentro de `sandbox="allow-scripts allow-modals allow-popups allow-popups-to-escape-sandbox"`, **sem** `allow-same-origin`. A origem fica opaca: a moldura não acessa storage, cookies nem o DOM do app. `allow="clipboard-write"` só para o botão de cópia do roteiro.
3. **Entrega:** a moldura envia `superpowers:ready`; o app responde com `superpowers:render` e o HTML; a moldura faz `document.write`. Não usamos `srcdoc`: a CSP do app (`script-src 'self'`) bloquearia os scripts inline, e essa CSP não pode ser afrouxada.
4. **Cabeçalhos da moldura** (`client/public/_headers`): removem `X-Frame-Options` e a CSP da regra `/*` (com `!`, antes de definir os próprios) e definem `X-Frame-Options: SAMEORIGIN`, `frame-ancestors 'self'`, `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`, `script-src 'unsafe-inline'`, `Cache-Control: no-store`.
5. **Service worker:** `/superpowers/frame.html` não é interceptado nem guardado (`client/public/sw.js`).

Por que não `/api/...` como `src` do iframe: o middleware de `/api` sobrescreve os cabeçalhos da resposta com `X-Frame-Options: DENY` e `default-src 'none'`. A autenticação também é só por `Authorization: Bearer`, que a navegação de iframe não envia.

## Decisões tomadas (defaults; revisar)

- **Acesso:** somente `admin` e `professional`, e só em sessão remota (`/superpowers` está em `ASSISTANT_EXAM_ROUTES`, portanto também em `SENSITIVE_ROUTES`). A override de `/superpowers` em `routeGuardPolicy.ts` vem antes do `map` que espelha `DIRECT_TEST_ROLES`, porque `find` devolve a primeira regra. É mais restrito que `/amanda`: `operator`, `reader` e `visitor` ficam de fora. Liberar `operator` é decisão do responsável e exige alterar a override, `_access.ts`, o mock sintético e os testes de rota e de API.
- **Nome e rota:** seção "Superpowers", rota `/superpowers`, item de navegação no grupo ATENDIMENTO.
- **Base:** `origin/main` incorporado ao branch por merge, sem force-push. A rota `/trilha-tea` vinda de `main` não colide com `/superpowers`.
- **Rótulo "Edição 1":** o arquivo sem sufixo é tratado como primeira edição. O pacote não traz numeração explícita.
- **Conteúdo sem reescrita:** os requisitos (sem pontos, cronômetro ou retorno de acerto/erro; família e escola na trilha; sem QI nem inteligência geral em 2–6 e 6–13; instrumentos licenciados só como referência) são **verificados por teste**, não reescritos. Frases negativas do próprio roteiro ("sem escore") são regras e não contam como violação.
- **Ícone 🏅:** aparece como ícone de tema em uma lista ("Esporte da turma"); não é recompensa e não entra na checagem de recompensa.

## Verificação

- `npm run superpowers:check`: módulo gerado em dia com os HTML-fonte.
- `npm run test:superpowers`: 85 testes unitários. Conteúdo (fonte íntegra, sem rede, armazenamento, cronômetro ou API dinâmica; sem mecânica de pontuação nem recompensa; requisitos por tipo; instrumentos só como referência ou limite), API (401/403/404/200, papéis, ids de protótipo e travessia) e acesso (guard, rota, cabeçalhos efetivos, protocolo entre app e moldura, teclado WAI-ARIA, exclusão no service worker).
- `npm run test:e2e:superpowers`: Chromium com `_headers` emulado. Dez abas montam; rascunho sobrevive à troca de aba; moldura recebe `SecurityError` ao tentar acessar pai, `localStorage` e `document.cookie`; zero escrita em `/api` durante o fluxo (o login fica fora); zero requisição para fora da origem; cabeçalhos da moldura e do app; sem violação de CSP (avisos de bloqueio de foco são contados à parte); `operator` e `reader` bloqueados, sem moldura montada.
- **Limite:** a emulação de `_headers` foi escrita a partir da leitura do arquivo. Ela não reproduz a borda da Cloudflare Pages. A semântica de `!` seguida de definição na mesma regra é a esperada, mas só se confirma em produção.
- **Foco na moldura:** alguns roteiros chamam `focus()` sem gesto do usuário. A política de permissões da moldura (`allow="clipboard-write"`) bloqueia esse foco e o navegador registra um aviso; foram cinco avisos nesta execução do e2e. Não medi se a navegação por teclado é afetada.

## Pendências (não feitas)

1. **Produção:** após o deploy que o responsável autorizar, conferir `curl -sI https://neuroped.pages.dev/superpowers/frame.html`. Deve haver uma única CSP com `frame-ancestors 'self'` e `X-Frame-Options: SAMEORIGIN`. Depois, abrir um roteiro no domínio publicado, como exige o protocolo de deploy.
2. **Revisão clínica:** os dez roteiros precisam de revisão do responsável técnico. Nenhuma validação foi feita aqui.
3. **Referências comerciais e instrumentos:** o conteúdo tem links de editoras (Hogrefe, Pearson, Vetor) e menções a WISC-V, NEUPSILIN-Inf e ADOS-2 com limites de faixa etária. Ficaram como estão. Decidir se permanecem.
4. **Papel e rótulo:** decidir se `operator` deve ler os roteiros (hoje fica de fora) e confirmar o rótulo "Edição 1".
5. **Foco na moldura:** decidir se a moldura recebe `focus-without-user-activation`. Liberar amplia a permissão da moldura; não liberar mantém o bloqueio descrito em Verificação.

## Como atualizar um roteiro

Substituir o HTML em `shared/superpowers/content/`, rodar `npm run superpowers:build`, depois `npm run test:superpowers` e `npm run test:e2e:superpowers`. O id é o nome do arquivo em minúsculas. Um roteiro novo também precisa de entrada em `shared/superpowers/catalog.ts`; os testes falham se catálogo e arquivos divergirem.

## Arquivos principais

- `shared/superpowers/content/*.html`, `shared/superpowers/catalog.ts`
- `scripts/superpowers/build-content.mjs` (gerador e verificação de frescor)
- `functions/api/superpowers/[id].ts`, `_access.ts`, `_content.generated.ts`
- `client/public/superpowers/frame.html`, `client/public/_headers`, `client/public/sw.js`
- `client/src/features/superpowers/` (página e protocolo), `App.tsx`, `knownRoutes.ts`, `routeGuardPolicy.ts`, `navigation.ts`
- `scripts/lib/headers-file.mjs`, `scripts/lib/browser-audit-runtime.mjs` (emulação opt-in), `scripts/lib/synthetic-clinical-api.mjs`
- `tests/unit/superpowers-*.test.ts`, `tests/e2e/superpowers.mjs`
