# Régua Visual V2 — Missão 10/10 de Acabamento Visual

Congelada em 2026-12-21, **antes de qualquer patch desta missão**, sobre a base
`9543607802de20c1b3a7b2c52f0c41bf2b70355c` (main, merge da PR #2003).
Autorização do titular registrada: "Autorizo prosseguir com o alerta
registrado" (2026-12-21), cobrindo Git, `npm ci`, build, testes e capturas
Playwright na worktree da missão.

## 1. O critério histórico do "8,0" — recuperação e veredito

**O que existia.** A Missão 9,0 (2026-12-18) usou uma régua global de quatro
critérios holísticos de 0–10 com pesos iguais (Engenharia, Experiência pública
da família, Acabamento visual, Completude). "Acabamento visual" era **um número
único por rodada**, atribuído por julgamento global sobre capturas e leitura ao
vivo, com descontos narrativos — sem itens observáveis, sem pesos internos, sem
matriz por tela:

- 18/12/2026: Acabamento **7** (descontos narrativos: assinatura como bloco
  branco no escuro, mascote cortado na borda, resíduos em inglês);
- 19/12/2026 (build `ae4520c7`): Acabamento **8** → global 8,25. Os únicos
  defeitos residuais nomeados eram dois (cenas do Tour cortadas nos passos 2 e
  5; toast de nova versão reincidente) — nenhum dos dois é, em si, um item de
  acabamento com peso declarado;
- 19→20/12/2026 (Rodada 3): Acabamento **9** → global 8,63, após as correções
  do Tour e do toast, novamente por julgamento global.

**Veredito: o critério histórico NÃO é reproduzível.** Não há como recalcular o
8,0 (nem o 7, nem o 9) a partir de itens verificáveis: não existem itens
sim/não, pesos internos, denominador de telas nem evidência esperada por item.
Conectar o 8,0 à escala desta missão seria artificial. **Adota-se a Régua
Visual V2 abaixo, nova e autônoma**; a medição-base é feita só por ela, e o
antes/depois desta missão compara exclusivamente números V2.

Fontes: registro da Missão 9,0 em `~/memory/topics/neuroped-missao90-ativacoes.md`
(fora do repo, proveniência declarada) e reinspeção pública reconstruída de
2026-12-19. Nenhum documento do repositório contém o critério do 8,0.

## 2. Régua Visual V2 (congelada)

Pontuação por tela. Cada item é **SIM** (ponto integral), **NÃO** (zero) ou
**N/A** (item não se aplica à natureza da tela — sai do denominador daquela
tela, sempre declarado). **NV (não verificado)** = item aplicável sem evidência
nesta rodada: vale **zero** e é listado — nunca conta como aprovado.
Nota da tela = pontos obtidos ÷ pontos aplicáveis × 100, **uma casa decimal,
sem arredondar para cima**. Nota da missão = média das telas medidas, sempre
acompanhada da **pior tela** e da **cobertura** (telas medidas ÷ telas ativas
do inventário). Falha crítica/alta visual (lista no §3) impede o 10
independentemente da média. **10 = 100,0 em todas as telas ativas medidas,
cobertura completa do escopo ativo e zero bloqueio crítico/alto.**

### D1 — Hierarquia e leitura (25)

| Item | Peso | Observável (SIM exige) | Evidência esperada |
|---|---|---|---|
| H1 | 7 | O título visível da tela diz onde estou e para que ela serve, sem rolagem, no viewport de referência (360 e 1440) | Captura de viewport |
| H2 | 6 | Há uma única ação principal visualmente dominante na tela/região; secundárias são discretas. N/A só em telas de estado puro (404, sessão expirada, confirmação) | Captura + inspeção |
| H3 | 6 | Ordem de leitura: título → contexto → ação/conteúdo principal; nenhum bloco ornamental ou fixo longo precede o conteúdo principal | Captura de viewport |
| H4 | 6 | Medida de texto legível (sem linhas excessivamente longas no desktop) e corpo em token de texto principal (sem cinza claro lavando o texto) | Captura + tokens |

### D2 — Consistência de componentes e estados (20)

| Item | Peso | Observável | Evidência esperada |
|---|---|---|---|
| C1 | 5 | Botões, campos e cards usam os componentes/tokens do sistema; nenhuma cor crua nova (catracas `audit:design`/`audit:color` não sobem) | Saída das auditorias |
| C2 | 5 | Estados vazio, carregando e erro — onde a tela os possui por natureza — seguem o mesmo padrão visual do sistema. N/A em tela estática sem estados de dados | Captura dos estados |
| C3 | 5 | Cabeçalhos de página/seção com a mesma batida (tamanho, respiro, alinhamento) entre telas do mesmo público | Capturas comparadas |
| C4 | 5 | Iconografia de interface de um único conjunto (lucide) e elevação/sombra do sistema, sem sombras pesadas ad hoc. Pictogramas que são **estímulo** de atividade infantil são N/A (não são iconografia de interface) | Inspeção + CSS |

### D3 — Composição responsiva, recorte e densidade (20)

| Item | Peso | Observável | Evidência esperada |
|---|---|---|---|
| R1 | 6 | Sem rolagem horizontal fora de contêiner intencional em 320/360/768/1440/1920 (conforme a matriz da tela) | Auditoria automatizada |
| R2 | 5 | Nada cortado pelo viewport: mascote, selos, títulos, CTAs e imagens inteiros em 360 e 1440 | Capturas |
| R3 | 5 | Nenhum elemento fixo (ajuda, dock, toast) cobre conteúdo ou ação em repouso | Captura de viewport |
| R4 | 4 | Densidade adequada ao público: profissional denso sem ornamento disputando com o dado; família arejada; criança espaçada | Inspeção das âncoras |

### D4 — Acessibilidade visual e de interação (20)

| Item | Peso | Observável | Evidência esperada |
|---|---|---|---|
| A1 | 7 | Todo o texto renderizado da tela em contraste WCAG AA (4,5:1 normal; 3:1 grande), medido em pixel real ou por axe na superfície | `audit:contrast` / axe |
| A2 | 5 | Foco visível em todos os interativos na navegação por teclado **e** exatamente um `h1` por tela | Sonda de teclado + DOM |
| A3 | 4 | Alvos ≥ 44×44 CSS px nas ações principais móveis e infantis | Auditoria automatizada |
| A4 | 4 | `prefers-reduced-motion` respeitado (sem animação concorrente) e zoom de 200% sem perda de conteúdo nem de ação | Captura com motion reduzido + sonda de zoom |

### D5 — Identidade e acabamento (15)

| Item | Peso | Observável | Evidência esperada |
|---|---|---|---|
| I1 | 4 | Paleta e tipografia da marca aplicadas via tokens; fontes carregadas nas capturas | Inspeção |
| I2 | 4 | Fotografia/imagem aprovada enquadrada pela composição do arquivo: sujeito inteiro, sem corte genérico que ampute o sujeito e sem texto embutido de imagem vazando como ruído. N/A em tela sem imagem | Capturas |
| I3 | 4 | Ritmo de espaçamento da escala do sistema, sem valores arbitrários recorrentes nem vãos mortos desproporcionais ao conteúdo | Inspeção + CSS |
| I4 | 3 | Transições suaves, uma por contexto; na criança, nenhuma animação concorrente com a instrução | Inspeção |

## 3. Bloqueios críticos/altos (qualquer um impede o 10)

- Texto ilegível por contraste em qualquer tela ativa;
- CTA/ação principal encoberta ou inalcançável em viewport suportado;
- Rolagem horizontal quebrando o layout fora de contêiner intencional;
- Conteúdo clínico cortado ou truncado sem acesso ao restante;
- Foco invisível em jornada crítica (login, família, filtro, atividade infantil).

## 4. Método de prova

Matriz: telas ativas em 360 e 1440 px nos temas aplicáveis; jornadas críticas
e componentes compartilhados também em 320/768/1920, WebKit móvel real,
teclado, zoom 200% e movimento reduzido. Capturas com mesmo viewport, browser,
tema, fixture sintética e fontes carregadas; antes/depois/diff das âncoras.
Lighthouse verde **não** é este veredito. Revisão independente do PR e das
capturas com base/head exatos — se não existir, o relatório diz que não houve.
