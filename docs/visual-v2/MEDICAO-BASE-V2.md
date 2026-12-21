# Medição-base V2 + Fase 2 (âncoras) — Missão Visual

Base medida: `95436078`. Evidência bruta: `artifacts/visual-v2/base/`
(28 capturas + `metricas.json`), `artifacts/visual-proof/` (matriz do repo),
`/tmp/brincamente-artifacts/` (fixture), sondas de foco/zoom
(`scripts/visual-v2-probes.mjs`) e auditorias do repo executadas nesta base:
`audit:contrast` (556 linhas de texto em pixel real, **todas AA**, exit 0),
`audit:color` (OK), `audit:design` (214 cores cruas ≤ catraca 214, exit 0),
`audit:visual-proof` (**15/15 casos**, exit 0 — sem overflow, colisão,
clipping, sobreposição acionável, erro de runtime ou alvo principal < 44 px).
Percentuais com uma casa, **truncados** (nunca arredondados para cima).

## 1. Medição-base por tela (Régua Visual V2)

| Tela | D1 /25 | D2 /20 | D3 /20 | D4 /20 | D5 /15 | Pontos (obtidos/aplicáveis) | Nota |
|---|---|---|---|---|---|---|---|
| BrincaMente — atividade (âncora criança) | 25 | 15/15 | 20 | 16 | 11/11 | 87/91 | **95,6** |
| `/` home | 25 | 10 | 15 | 20 | 8/11 | 78/96 | **81,2** |
| `/portal-familia` (âncora família) | 19 | 15 | 15 | 13 | 8 | 70/100 | **70,0** |
| `/area-familia` (login da família) | 25 | 10 | 20 | 4 | 8/11 | 67/96 | **69,7** |
| `/planos` | 25 | 10/15 | 15 | 0 | 8/11 | 58/91 | **63,7** |
| `/filtro` (âncora profissional) | 19 | 10 | 11 | 13 | 4/11 | 57/96 | **59,3** |
| `/sobre` | 19 | 10 | 15 | 0 | 12 | 56/100 | **56,0** |
| `/novidades-neuropediatria` | 19 | 10 | 15 | 0 | 8/11 | 52/96 | **54,1** |

**Média das telas medidas: 68,7. Pior tela: `/novidades-neuropediatria`
(54,1)** — rebaixada sobretudo por itens **não verificados** (D4 inteiro sem
evidência naquela superfície), não por defeitos vistos. Pior âncora:
`/filtro` (59,3), por defeitos vistos (abaixo).

**Cobertura:** 8 telas pontuadas item a item; 28 capturas de triagem
executadas; o restante do inventário (~120 rotas ativas, a maioria em
templates compartilhados de escalas/diários) está **NV** e permanece no
denominador da missão. **A nota do escopo total não pode ser declarada nesta
rodada** — 68,7 é a média apenas das telas medidas.

### Por que cada desconto (evidência, não impressão)

- **`/filtro` — H2=0, R4=0, I3=0:** as 4 abas de área ocupam o topo como
  cartões altos de conteúdo curto (vão morto desproporcional); abaixo delas, o
  guia fixo da Amanda precede a ferramenta — a ação principal da tela (o
  filtro em si) não aparece no primeiro viewport nem em 360 nem em 1440.
- **`/portal-familia` — H2=0, R3=0, I2=0:** nenhuma ação principal dominante no
  primeiro viewport; o botão flutuante de ajuda ("?") repousa **sobre texto do
  corpo**; a imagem de fundo do painel (diagrama com texto em inglês embutido)
  vaza pela borda direita do título.
- **R3=0 recorrente (achado sistêmico S1):** o "?" flutuante cobre texto em
  repouso também em `/`, `/sobre`, `/planos`, `/novidades` e `/filtro` —
  causa no shell/sobreposição, não nas páginas → Lote A.
- **`/area-familia` — A2=0:** foco visível provado, mas a tela de login da
  família tem **zero `h1`** no DOM (o título é um `div` do `CardTitle`).
- **A1 NV fora de 6 superfícies:** o `audit:contrast` mede sidebar, header
  móvel, hero da home, especialidades e fichas — o restante das telas não tem
  contraste medido em pixel real → NV (achado sistêmico S2 → expandir a
  auditoria nos lotes).
- **Só verificar (Missão 9,0) — confirmados nesta base:** selo do Sobre
  inteiro no viewport de 360 ✓; "neurodesenvolvimento" hifenizado dentro do
  card em Planos, sem estouro ✓; fim de Novidades livre do "?" ✓ (o R3=0 de
  Novidades é pelo primeiro viewport, outro ponto da mesma causa S1); cenas do
  Tour — prova viva já registrada na Missão 9,0 (#1991), sem recaptura nesta
  rodada (NV local, crédito da coordenação).
- **BrincaMente (95,6):** uma instrução por vez, alvos ≥ 48 px (assertiva da
  E2E), axe AA sem violações nos 3 estágios, foco de teclado exercido. Único
  desconto: A4 NV (zoom/motion não exercidos na fixture).

## 2. Comparação de estratégias (decisão da Fase 2)

| Estratégia | Efeito | Risco | Veredito |
|---|---|---|---|
| Remendo página a página | Corrige o sintoma onde aparece | Multiplica padrões divergentes; S1 voltaria em cada página | Rejeitada como regra (só quando a causa for comprovadamente local) |
| **Refinamento por componentes existentes** | Uma correção no componente (painel premium, abas, shell) propaga com a mesma batida para todas as telas que o usam | Exige regressão nas telas irmãs | **ADOTADA** |
| Redesign total | Troca a linguagem inteira | Descartaria Camadas A/B/C/Escola provadas, fotos e marca aprovadas; viola a regra aditiva | Rejeitada |

## 3. Âncoras — correções desta rodada (causa → correção mínima)

1. **Família (`PremiumVisualPanel`, componente compartilhado por portal da
   família, recepção, pré-consulta e psiquiatria):** a lavagem
   (`linear-gradient`) enfraquece demais na borda direita (0,35) e a imagem de
   fundo (opacidade 0,18) deixa o texto embutido do diagrama legível.
   Correção: reforçar a lavagem na metade direita e reduzir a opacidade da
   imagem — sem trocar a imagem aprovada nem o enquadramento do retrato.
2. **Família (`/area-familia`, causa local na página):** promover o título do
   cartão de login a `h1` real, com as mesmas classes visuais do `CardTitle`.
3. **Profissional (`/filtro`, componente de abas da página):** centralizar o
   rótulo verticalmente e compactar o respiro das abas (`flex items-center`),
   eliminando o vão morto sem mudar opções, ordem, comportamento nem o alvo
   mínimo de 44 px.
4. **Criança (BrincaMente):** nenhum patch — âncora em 95,6 sem defeito
   visual encontrado; mexer violaria "não mudar estímulos/mecânica" sem causa.

O achado sistêmico **S1 (ajuda flutuante sobre texto)** e a expansão do
**S2 (contraste medido)** ficam para os Lotes A/C com causa própria no shell e
na auditoria — fora das âncoras, por serem transversais.

## 4. Fase 2 executada — resultado das âncoras (2026-12-21)

Correções aplicadas (teste estático vermelho antes, verde depois:
`tests/unit/visual-v2-anchors-static.test.mjs`) e recapturadas com a mesma
fixture/viewport/tema (`artifacts/visual-v2/depois/`, com diff de pixels):

| Âncora | Correção | Diff | Item V2 | Nota da tela |
|---|---|---|---|---|
| Família — `PremiumVisualPanel` | Lavagem direita 0,35→0,55 (e 0,58→0,72 em 78%); imagem 0,18→0,15 | 0,01–0,04% dos pixels (a região do vazamento) | **I2: NÃO → SIM** (o texto embutido do diagrama não é mais legível; resta textura) | `/portal-familia` 70,0 → **74,0** |
| Família — `/area-familia` | Título do login promovido a `h1` real, classes idênticas | 0,25% (renderização do título) | **A2: NÃO → SIM** (sonda confirma `h1=1`; foco já era visível) | 69,7 → **75,0** |
| Profissional — `/filtro` | Rótulos das abas centralizados verticalmente (`flex items-center`) | 0,00–0,04% | I3/R4 **seguem NÃO**: a altura da fileira de abas continua desproporcional ao conteúdo — a causa restante é a altura da fileira, não o alinhamento; fica para o Lote B com a discussão H2 (guia × ferramenta) | 59,3 (inalterada) |
| Criança — BrincaMente | Nenhum patch (sem defeito; estímulos intocados) | — | — | 95,6 (inalterada) |

Média das 8 telas medidas após as âncoras: **70,3** (era 68,7). A missão
**não** declara 10: cobertura parcial, S1/S2 abertos e D4 com NV em várias
telas. Regressões na build das âncoras: `audit:visual-proof` 15/15,
`audit:design`/`audit:color` verdes (catraca intacta), `npm run check` exit 0.

## 5. Próximos lotes (após este checkpoint)

A) Shell, leitura, sidebar, diálogos e sobreposições (S1 à frente);
B) Superfícies de alto uso e propagação das âncoras (guia do Filtro ×
ferramenta — H2 do Filtro exige decisão de produto sobre o guia fixo, não é
só CSS); C) Formulários/tabelas/estados + expansão do `audit:contrast` (S2);
D) Telas restantes e exceções (acesso negado por papel, ErrorBoundary, zoom e
motion nas fixtures).
