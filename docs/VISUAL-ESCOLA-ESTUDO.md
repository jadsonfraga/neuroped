# Camada Escola — estudo de design e decisões (2026-12-19)

Frente visual pedida pelo Dr. Jadson: deixar o NeuroPed visualmente mais
impactante e estético usando sites de colégios infantis como referência —
Maple Bear e Colégio GGE como base **a superar** — sobre a paleta do papel
timbrado dos laudos (perfil PANT: fundo creme, verde profundo `#0f4c3a`,
dourado, brasão), com uma camada lúdica suave ("kawaii gentil"): formas
arredondadas, sombras macias em camadas, microanimações, ilustração.

Método do estudo: leitura das páginas públicas de `maplebear.com.br`
(home + página de unidade) e `gge.com.br/web/` (home + FAQ de Educação
Infantil; `colegiogge.com.br` respondeu 403 ao acesso automatizado).
Nenhum código de cor foi extraído dos sites (o conteúdo acessível não
expõe CSS); as cores deles são descritas por papel, sem hex inventado.
Todos os hex desta entrega são da paleta do próprio NeuroPed.

## O que cada referência faz

**Maple Bear** — uma cor-herói (vermelho canadense) que invade tudo,
inclusive o botão de WhatsApp; mascote nomeado e fixo (Chinook, de boné e
camisa vermelhos); forma-assinatura orgânica (folha de bordo) e círculos;
processos explicados em tríade numerada 01/02/03; jornada por idade
(Bear Care → Year 8); prova por escala (escolas/países), sem desconto.

**Colégio GGE** — dupla estrita azul-marinho + vermelho sobre branco;
swooshes e selo circular de confiança ("30 ANOS"); banner largo único e
repetido (1500×430) como unidade de layout; premium por resultado e
longevidade; FAQ interna em documento longo com vídeo.

## O que foi aproveitado (traduzido, nunca copiado)

| Padrão da referência | Tradução NeuroPed |
| --- | --- |
| Cor-herói que invade tudo (MB) | Verde profundo do timbrado vira a cor-herói de toda a camada: selos, títulos, sombras tingidas e estados |
| Mascote/forma-assinatura fixa (MB) | Cena ilustrada única e reutilizável (`SchoolEmptyState`: sol, nuvem, colinas, estrela) sempre com os mesmos tokens; blob orgânico como raio-assinatura (`--radius-escola-blob`) |
| Selo circular de confiança (GGE) | Selo em pílula `.np-escola-kicker` com ponto-sol, reutilizável nos cabeçalhos de seção da família |
| Banner/formato único repetido (GGE) | Geometria única da camada: raios de 28/36px, filete dourado superior e sombra em camadas em todos os cartões do escopo |
| Jornada por idade (ambos) | A camada plena vale só onde a jornada é da criança/família; dos 60 meses e nas áreas clínicas vale a versão sóbria `.np-pro` |

## O que foi recusado — e como foi superado

- **Carrossel de conquistas e urgência do GGE** ("últimas vagas", pódios):
  recusado. Clínica não vende escassez nem promete resultado. Superado
  com um único destaque calmo por tela e estados vazios que orientam.
- **FAQ-documento do GGE**: recusado. Superado com estados vazios curtos
  e ilustrados que dizem o próximo passo em uma frase.
- **Bicolorido frio como linguagem infantil (GGE)** e **vermelho de
  marca alheia (MB)**: recusados como identidade. Superados pela base
  quente do timbrado (creme + verde + dourado) com acentos escolares
  derivados (coral, céu, sol, menta, baga) usados em forma e fundo
  suave — nunca como texto corrido, para manter contraste AA.
- **Acessibilidade não declarada nas referências**: superada por
  construção — toda animação atrás de `prefers-reduced-motion`, formas
  decorativas removidas em `reduce`, contraste dos textos preservado
  (verde profundo/creme ≥ AA) e alvos de toque intactos.

## Arquitetura da camada

- **Fundação única:** tokens `--escola-*`, `--radius-escola*` e
  `--shadow-escola-*` em `client/src/styles/tokens.css` (fonte do
  sistema de design). Nenhum outro arquivo repete valores.
- **Folha global:** `client/src/styles/escola.css`, importada por último
  em `main.tsx` (depois de `signature-shell.css`), sem nenhum valor de
  cor cru — só consome tokens. Escopos:
  - `.np-escola` — lúdico pleno: fundo creme com brilhos radiais dos
    acentos, cartões com raio 28px, filete dourado e sombra verde em
    camadas, botões em pílula com microelevação, entrada suave dos
    cartões.
  - `.np-pro` — profissional: mesma profundidade e filete, em versão
    contida; hover levanta 1px. Sem personagem nem forma lúdica.
- **Componentes:** `client/src/components/escola/SchoolEmptyState.tsx`
  (estado vazio ilustrado) e `SchoolSectionHeader.tsx` (selo + título
  serifado + onda dourada), pintados só com `var(--escola-*)`.
- **Aplicação nesta PR:** capa de entrada (formas flutuantes: sol, blob,
  anel coral, ponto céu — somem em reduced-motion), tour dos pais
  (escopo pleno), área da família (escopo pleno, cabeçalho de seção e
  estados vazios ilustrados em Mensagens e Novidades) e painel
  profissional "Acesso da família" (`.np-pro`).
- **Intocado por regra:** navegação (só sidebar), rotas, fluxos,
  Camadas A/B/C, Brasão, BrincaMente, comportamento clínico, assinatura
  (segue decorativa só em Sobre/carta da família).

## Rollback

Remover o import de `styles/escola.css` em `main.tsx` desliga a camada
inteira (tokens e componentes ficam inertes); reverter a PR remove
também as classes de escopo, sem tocar em nenhum dado ou fluxo.

## Teste próprio

`node tests/unit/escola-visual-static.test.mjs` — trava: paleta do
timbrado presente nos tokens; zero cor crua em `escola.css` e nos
componentes; ordem de import por último; portões de movimento presentes.
