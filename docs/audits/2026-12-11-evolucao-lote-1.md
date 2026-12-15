# Evolução — Lote 1: acessibilidade e defeitos visíveis

Auditoria de 10/12/2026 (base publicada `6dbe3d4`). Reproduzido na HEAD
`f92a22c1bf0bcf892d7fcd1521c422e0ea088ec0` (15 commits após `6dbe3d4`) antes de
qualquer correção. O dossiê e a matriz da auditoria não estão no repositório: a
lista de rotas desta prova sai do código (`client/src/security/knownRoutes.ts`
e `client/src/data/navigation.ts`).

Todas as provas usam build autenticado (perfil igual ao de produção), API
clínica sintética, tráfego externo bloqueado e registro de qualquer escrita
clínica (nenhuma ocorreu). Não é certificação de acessibilidade por leitor de
tela nem validação clínica.

| Item | Situação na HEAD | Prova |
| --- | --- | --- |
| a) Busca da Orientação aos Pais sem nome | Já resolvido pela PR #1629 (`bef83875`) | `tests/e2e/auditoria-10dez-acessibilidade.mjs` passa na HEAD: `getByRole("searchbox", { name: "Buscar orientações" })`, rótulo associado, foco e filtro pelo teclado. |
| b) Sexo nas Curvas sem estado | Já resolvido pela PR #1629 | Mesmo arquivo: rádios nativos no grupo "Sexo", estado marcado, setas e Tab, recálculo por teclado e ponteiro. |
| c) Macrodomínios do PANT sem `aria-expanded` | Já resolvido pela PR #1629 | Mesmo arquivo: cinco botões com `aria-expanded` e `aria-controls` para painéis com `aria-labelledby`, Enter e Espaço, foco retido, resposta preservada. |
| d) Mojibake no título de /fluxograma | Não reproduzido no app; mojibake real em outros 2 arquivos, corrigido | Ver seção d. |
| e) /conecta sem h1/h2 | Reproduzido no modo LIVE; corrigido | Ver seção e. |
| f) axe em todas as rotas | Ver seção f | `tests/e2e/axe-rotas-live.mjs` |

## d) Codificação

- Fonte, build local e chunk publicado em produção (`fluxograma-CxAxmTJk.js`)
  trazem o título com os bytes UTF-8 corretos `F0 9F A7 A0` (🧠) e `C3 AD` (í).
- No Chromium, o `h1` renderiza U+1F9E0 com o JavaScript servido com e sem
  `charset` (produção serve `application/javascript` sem `charset`; scripts de
  módulo são sempre decodificados como UTF-8 pelo navegador).
- "ð§ " é exatamente o resultado de ler esses bytes como Latin-1
  (`ð`, U+009F invisível, `§`, espaço rígido). A hipótese mais provável é a
  decodificação na ferramenta da auditoria, não o app.
- A varredura de todos os arquivos versionados achou 27 sequências reais de
  mojibake em `SECURITY.md` e em comentários de `server/auth/routes.ts`.
  Corrigidas por re-decodificação byte a byte; nenhum conteúdo clínico.
- `tests/unit/sem-mojibake.test.mjs` (detector em `scripts/lib/mojibake.mjs`)
  falha na HEAD e passa na branch; entrou em `npm run test:quick-wins`.

Decisão pendente (não aplicada): declarar `charset=utf-8` para `/assets/*.js` no
`_headers` do Cloudflare Pages. Só é verificável publicando; um cabeçalho
`Content-Type` duplicado ou malformado bloquearia todos os scripts de módulo.

## e) Título semântico das telas bloqueadas no LIVE

No modo LIVE, /conecta e /memoria-clinica substituem a página pelo aviso
`LiveLegacyBlockedNotice`, cujo título era um `<p>`. O único `h1` era a marca
"NeuroPed" da barra lateral. O título do aviso passou a ser `<h1>` com a mesma
classe (sem mudança visual). `tests/e2e/evolucao-lote1-semantica.mjs` falha na
HEAD (2 de 4 casos) e passa na branch.

## f) axe no modo LIVE em todas as rotas conhecidas

`tests/e2e/axe-rotas-live.mjs` percorre as 174 rotas sem parâmetro de
`knownRoutes.ts` (inclui as 93 rotas únicas do menu) com sessão LIVE sintética,
em 1280×800 e 390×844 (`AXE_VIEWPORT`). Antes de medir, espera a rede ociosa e o
fim das animações finitas: o framer-motion mantém o *fade* de opacidade mesmo
com movimento reduzido e o contraste medido no meio da animação dava falso
positivo (visto uma vez em /sessao-expirada sob carga). `npm run audit:a11y:full`
continua cobrindo o perfil aberto/local.

Violações serious/critical medidas na HEAD `f92a22c1`:

| Rota | Regra | Largura | Causa | Correção |
| --- | --- | --- | --- | --- |
| /fichas-registro | label (critical) | ambas | datas sem rótulo associado | `htmlFor`/`id` com `useId` |
| /receita-c1-express | label (critical) | ambas | certificado .p12/.pfx e data de nascimento sem rótulo associado | `htmlFor`/`id` |
| /satisfacao-medicacao | label (critical) | ambas | "Nome da criança" sem rótulo associado | `htmlFor`/`id` |
| /verificar | label (critical) | ambas | arquivo PDF sem rótulo associado | `htmlFor`/`id` |
| /pre-consulta, /pre-retorno, /efeitos-colaterais (alias de /pre-retorno) | scrollable-region-focusable (serious) | ambas | resumo rolável fora do teclado | `tabIndex=0`, `role="region"`, nome e anel de foco |
| /especialidades | link-name (serious) | 390 | "Agendar consulta" oculto no celular | `sr-only sm:not-sr-only` |
| /inventarios-auto | button-name (critical, 8 abas) | 390 | rótulo das abas oculto no celular | `sr-only sm:not-sr-only` |
| /inventarios-escola | button-name (critical) | 390 | "Imprimir" oculto no celular | `sr-only sm:not-sr-only` |
| /neuroacompanhamento | color-contrast (serious) | 390 | selo branco sobre sky-600 (4,1:1) | sky-700 (5,9:1) |
| /testes-reconhecimento | color-contrast (serious, 2 nós) | 390 | `--rv-ui-tone-22` #697e85 (3,76:1 no fundo verde-claro; 4,27:1 no branco) | #536b75, o tom `muted` do mesmo módulo (4,97:1 e 5,63:1) |
| /sessao-expirada | color-contrast (serious) | 390, sob carga | botões medidos durante o *fade* de entrada | estabilização da medição, sem mudança no app |

Nenhuma correção altera texto, escala, dose, faixa ou regra clínica: só
associação de rótulos, nomes acessíveis, foco e cor.

Resultado na branch: 0 violações serious/critical nas 174 rotas, em 1280 e em
390 px. Ficam abertas, por serem moderadas (fora do escopo deste lote):
`heading-order` em /pacientes e /satisfacao-medicacao; `landmark-main-is-top-level`
e `landmark-no-duplicate-main` em /atividades-guiadas; e, só em 390 px,
`page-has-heading-one` em /asq3, /denver e /invite e `landmark-no-duplicate-banner`
e `landmark-unique` em /especialidades.

Padrão residual observado (não acusado pelo axe porque o placeholder serve de
nome fraco): vários formulários usam `<Label>` sem `htmlFor`. Corrigido aqui só
onde o campo ficava sem nome nenhum.

## Como reproduzir

```bash
node --test tests/unit/sem-mojibake.test.mjs
npm run test:e2e:acessibilidade-live
npm run audit:a11y:live
AXE_VIEWPORT=390x844 npm run audit:a11y:live
```

CI: `.github/workflows/acessibilidade-live.yml` (texto sem mojibake, controles e
títulos, axe LIVE em matriz 1280/390). O teste de mojibake também entrou em
`npm run test:quick-wins` (Test, Lint & Build).

## Limites

- Prova automatizada em Chromium; não substitui rodada com leitor de tela
  (VoiceOver/Safari, NVDA) nem dispositivo físico.
- A matriz da auditoria (103 destinos de menu, 60 rotas por URL) não está no
  repositório; a cobertura aqui é a lista de rotas do código.
- Reversão: reverter o merge desta PR. Não há migração, dado, segredo ou
  configuração de deploy envolvidos.
