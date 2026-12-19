# Performance/Desktop — CLS 0,19 na superfície de login (Missão 9,0, frente performance/desktop)

Data: 2026-12-19 · Escopo: diagnóstico e correção do CLS desktop (0,19) sem
remover conteúdo, sem esconder elemento, sem baixar limite de CI.

## Medições de referência (PageSpeed, agente pai)

- ANTES (build 868ab1c8): mobile 89 · desktop 88 · CLS desktop 0,19.
- DEPOIS-1 (build servida 367b0531): mobile 91 (CLS 0) · desktop 87 ·
  CLS desktop 0,19 inalterado. A build 367b0531 não incluía a Frente 7
  iteração 1 (PR #1979).

## Diagnóstico (systematic-debugging — causa provada por reprodução local)

Reprodução local fiel (build servida 367b0531 compilada com o env de
produção do workflow de deploy, servida em localhost, Lighthouse desktop
+ observador `layout-shift` via Playwright, viewport 1350×940, Slow-4G +
CPU 4×):

- Build 367b0531 em `/`: **CLS 0,190** — idêntico ao PageSpeed.
- Shift dominante (0,1896): `div.np-app-content` salta de
  `x=184, w=1166` para `x=0, w=1350`, capturado no meio da animação.
- Mecanismo, observado por polling de DOM: o shell monta COM chrome atrás
  da capa de entrada (aside visível, `main` com `margin-left: 256px`);
  ~1s depois a raiz redireciona o visitante anônimo para `/login`; ao
  montar a página de login, as regras
  `body:has([data-testid='signature-login'])` de
  `client/src/styles/app-store-finish.css` disparam (`display:none` na
  sidebar/header e `margin-left: 0 !important` no `main`); como o `main`
  tem `transition-all duration-300`, a margem anima de 256px a 0 e
  arrasta o conteúdo inteiro — esse arrasto é o CLS 0,19. Só desktop:
  abaixo de 1024px o `main` não tem margem `lg:` (mobile CLS 0 nas duas
  medições do PageSpeed, consistente).
- Na main vigente (be3c883) o caso `/` já não reproduz (CLS 0): merges
  paralelos passaram a montar o Router só após a capa, com o destino já
  escolhido. **O defeito seguia vivo** na build vigente em `/#/login`
  direto (CLS 0,1896) e no fluxo real capa → "Sou profissional"
  (CLS 0,1883; `hadRecentInput=false` porque o shift cai >500ms após o
  clique — conta para o CLS do campo/lab).

Descartadas com evidência: foto do hero (`.np-hero-photo` tem
`aspect-ratio` reservado), figuras da capa (espaço reservado por
`aspect-ratio`), troca de fonte (pilhas usam fallbacks métricos locais;
títulos com `line-height` fixo), mascote/toast (Frente 5, PR #1976).

## Correção (causa raiz, escopo da rota)

`client/src/components/Layout.tsx` (+11 linhas, nenhuma remoção): na rota
`/login` — única superfície com `data-testid='signature-login'` — o shell
já nasce no estado final que a regra `:has()` define:

- `const isLoginSurface = location === "/login";`
- sidebar e header móvel com `display: "none"` inline desde o 1º frame;
- `<main>` com `style={{ marginLeft: 0, paddingTop: 0 }}` desde o
  1º frame.

A regra `:has()` permanece intacta como rede de segurança (o teste
`product-signature` continua exigindo a sua existência). Nenhum conteúdo
removido, nenhum elemento escondido fora da rota de login (onde o desenho
já é sem chrome), nenhum limite de CI alterado.

## Prova comportamental (build local da árvore corrigida)

- `/#/login` direto: CLS **0,1896 → 0,0000**.
- Fluxo capa → "Sou profissional": CLS **0,1883 → 0,0000**.
- Lighthouse desktop local em `/`: CLS **0**, score 0,90 (build local;
  a remedição oficial no PageSpeed é do agente pai, após o deploy).

## Testes

- Novo: `tests/unit/login-shell-first-frame-static.test.mjs` — falha na
  árvore sem a correção (exit 1, assertiva da derivação da rota) e passa
  com ela; anexado à cadeia existente `test:hardening-regressions`
  (package.json regenerado a partir da main vigente, anexando só este
  teste).
- Caracterização antes/depois (todos verdes nos dois momentos):
  `product-signature`, `login-navigation-regression`,
  `entry-cover-static`, `visitor-login` (1/1), `sidebar-projection`
  (4/4). Cadeia `test:hardening-regressions` completa verde e
  `npm run check` (tsc cliente + functions) verde na árvore corrigida.

## Resíduo conhecido (fora desta correção)

Em viewports ≥1600px, as regras `:has()` de `.np-app-content`
(max-width/padding da página de login) só se aplicam quando a página de
login monta; no fluxo vigente o Router já nasce no destino, logo não há
flip observável no caminho medido. Registrado para transparência; não é
a causa do 0,19 e não aparece nas medições acima.

## Nota de CI (PR #1987, 1ª rodada)

O job `game-proof` (workflow dyslexia-risk, disparado porque o PR toca
`Layout.tsx`) falhou em 93 segundos no head `6d8c8222`
(run 50519905795, job 155882704698) — tempo incompatível com qualquer
etapa de teste desse job (`npm ci` + testes unitários + build + install
do Playwright + 2 e2e levam minutos): morte precoce de runner, padrão já
registrado neste repositório (PR #1941). Reprodução local de TODAS as
etapas substantivas na árvore exata do PR, com o env do workflow
(`VITE_AUTH_MODE=remote`, `VITE_OPEN_ACCESS=false`): cadeia
`test:dyslexia-risk` verde, build verde, `tests/e2e/dyslexia-game.mjs`
verde e `tests/e2e/featured-navigation.mjs` verde (login sintético real
+ navegação pela sidebar). Nenhuma assertiva foi alterada. Esta nota
também serve de gatilho da 2ª rodada de CI.
