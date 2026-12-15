# Navegação por tarefa — inventário e matriz (2026-12-13)

Base: main `6aac74c1f150d69022ac44f7c4f51fcdbf3cb725` = SHA público servido
(`neuroped.pages.dev/deploy-check.json`, run 2008). Sem mudança de URL, ID,
API ou permissão — só rótulo, descrição e aliases de busca.

| Nome atual | Nome novo | Tarefa que resolve | URL | Onde aparece |
|---|---|---|---|---|
| Agenda & Gestão | Agenda da clínica | Recepção abre o dia da clínica | /agenda | destaques, menu, busca |
| Pacientes / Prontuário | Prontuários | Médico abre o prontuário longitudinal | /pacientes | destaques, menu, busca |
| Amanda | Amanda · Observação por idade | Assistente inicia o roteiro orientado | /amanda | destaques, menu, busca |
| Avaliar direto | Escolher atividade por idade | Atividade avulsa por idade/objetivo | /avaliar-direto | destaques, menu, busca |
| Por faixa etária | Leitura e ditado | Ditado e leitura por faixa (a tela é essa) | /por-faixa-etaria | destaques, menu, busca |
| Secretaria IA | Contato e lista de espera | Família pede contato **sem reservar horário** | /marcacao | destaques (conexões), busca |
| Laudos | Editor de laudos | Editar laudos (rascunho ≠ revisão ≠ emissão) | /laudo-neuroped | destaques, menu, busca |
| Laudo em um clique | Montar rascunho de laudo | Rascunho para revisão; não é o PDF final | /laudo-um-clique | menu, busca |
| Renderizador | PANT Studio · Gerar PDF | Gerar PDF a partir de Markdown revisado | /renderizador | destaques, menu, busca |
| NeuroAcompanhamento | Acompanhamento | Evolução ao longo do tempo | /neuroacompanhamento | menu, busca |
| Triar sem cadastrar | Triar sem cadastrar | Modo efêmero, sem vínculo | /filtro-escalas | menu, busca, links legados |
| Social Mind | Social Mind — “Situações sociais” na descrição | Diferenciar de Habilidades Sociais (roteiro de interação), Pragmática (uso no contexto) e Expressões idiomáticas (linguagem figurada) | /social-mind | menu, busca |
| CAA · Vou Falar | CAA · Vou Falar — “recurso de comunicação, não é teste” | Família encontra comunicação alternativa | /caa | menu, busca |

Nomes antigos viram `aliases` do item e entram no texto pesquisado do
CommandPalette e da busca da Home: “Secretaria IA”, “Por faixa etária”,
“Avaliar direto”, “Agenda & Gestão”, “Laudos”, “Renderizador”,
“Laudo em um clique”, “NeuroAcompanhamento”, “Pacientes / Prontuário”.

## Matriz integral — 5 grupos (renomear / manter / confirmar)

Destino confirmado = componente que a rota abre em `client/src/App.tsx`
(conferido nesta revisão, não só o texto do rótulo).

### 1. Rotina da clínica
| Item | URL → destino confirmado | Decisão |
|---|---|---|
| Agenda & Gestão → **Agenda da clínica** | /agenda → AgendaPage | RENOMEAR (nesta PR) |
| Pacientes / Prontuário → **Prontuários** | /pacientes → PacientesPage | RENOMEAR (nesta PR) |
| NeuroAcompanhamento → **Acompanhamento** | /neuroacompanhamento → NeuropedAcompanhamentoPage | RENOMEAR (nesta PR) |
| Laudos → **Editor de laudos** | /laudo-neuroped → editor de laudos | RENOMEAR (nesta PR) |
| Laudo em um clique → **Montar rascunho de laudo** | /laudo-um-clique → rascunho p/ revisão | RENOMEAR (nesta PR) |
| Renderizador → **PANT Studio · Gerar PDF** | /renderizador → RenderizadorPage | RENOMEAR (nesta PR) |
| Laudos SuperNeuroPed | /laudo-super → LaudoSuperPage | **CONFIRMAR** — segunda superfície de laudo com nome parecido com o Editor de laudos; não renomeado sem decisão do médico sobre o papel dela (imprime por fluxo próprio) |
| Receita C1/A1/B1, Checagem de dose (apoio) | rotas próprias de prescrição | MANTER — nomes regulamentares; “(apoio)” já separa a checagem do fluxo de prescrição |

### 2. Avaliar
| Item | URL → destino confirmado | Decisão |
|---|---|---|
| Amanda → **Amanda · Observação por idade** | /amanda → AmandaPage | RENOMEAR (nesta PR); clássica × Circuito seguem na mesma rota, sem fingir jornadas distintas |
| Avaliar direto → **Escolher atividade por idade** | /avaliar-direto → AvaliarDireto | RENOMEAR (nesta PR) |
| EON Digital · Tablet único; DIRECT-5 · Estações digitais; Só tablet; Observação Motora; Exame via assistente; Sonda Dez · Avaliação Direta | /eon-digital, /direct5, /so-tablet, /observacao-motora, /exame-via-assistente, /testes-diretos | MANTER — módulos avulsos distintos, cada um com descrição de quando usar; não viram “Amanda” |
| Teste de Reconhecimento Visual; Testes cognitivos por faixa etária | /testes-reconhecimento, /testes-cognitivos | **CONFIRMAR** — a palavra “Teste” pode sugerir instrumento validado; descrições atuais falam em figuras/conceitos e domínios por faixa. Renomear exige decisão clínica, fora desta PR de rótulos |
| Superpowers; OBSERVA-TEA-2A6; Bateria Jadson | rotas próprias | MANTER — marcas/roteiros próprios com descrição observacional “sem escore” |

### 3. Comunicação e aprendizagem
| Item | URL → destino confirmado | Decisão |
|---|---|---|
| Social Mind (+ “situações sociais”) | /social-mind → SocialMindPage | MANTER marca + finalidade na descrição (nesta PR) |
| Habilidades Sociais (“roteiro de interação”); Pragmática (“uso da comunicação no contexto”); Expressões idiomáticas (“linguagem figurada”) | /habilidades-sociais, /pragmatica, /expressoes-idiomaticas | MANTER — finalidades distintas já nas descrições |
| Por faixa etária → **Leitura e ditado** | /por-faixa-etaria → PorFaixaEtariaPage (cabeçalho da página: “ditado e leitura, 5 a 19 anos”) | RENOMEAR (nesta PR) — comportamento confirmado na página, não só no rótulo |
| Arena · NeuroPad; Super NeuroPad Game; Dyslexia Risk · Jogo 5–18 | /neuropad-arena, /super-neuropad-game, /dyslexia-risk | MANTER marca + subtítulo do que se faz; nenhum diz “teste validado”, diagnóstico ou promessa |

### 4. Pré-consulta e famílias
| Item | URL → destino confirmado | Decisão |
|---|---|---|
| Secretaria IA → **Contato e lista de espera** | /marcacao → MarcacaoPage (contato/lista; servidor recusa autoagendamento) | RENOMEAR (nesta PR); “Secretaria IA” segue alias de busca e o link antigo abre a mesma rota |
| Filtro de Escalas × Triar sem cadastrar | /filtro e /filtro-escalas → **a mesma FiltroPage** (confirmado no roteador) | PRESERVAR OS DOIS ACESSOS: /filtro para seleção geral; /filtro-escalas para triagem efêmera sem cadastro |
| OBS-10 · Pré-Consulta; questionários (inventários) | /avaliacao-pre-consulta-faixa-etaria, /inventarios-auto | MANTER — linguagem de ação já presente (“Observação guiada · guia da assistente”) |
| CAA · Vou Falar (+ “recurso de comunicação, não é teste”) | /caa → CaaPage | MANTER + finalidade corrigida na descrição (nesta PR) |
| Orientação parental; Marcos do desenvolvimento; Curvas de crescimento; Portal da Família/Conecta; Glossário/Biblioteca | /orientacao-parental, /marcos-desenvolvimento, /curvas-crescimento, /conecta | MANTER — nomes já dizem a tarefa da família |

### 5. Referência clínica
| Item | URL → destino confirmado | Decisão |
|---|---|---|
| Medicamentos | /medicamentos → MedicamentosPage | MANTER — consulta, fora do fluxo de prescrição (Receita C1/A1/B1) |
| Calculadora de dose | /calculadora-dose → CalculadoraDosePage | MANTER — cálculo e regras intocados; separada da Checagem de dose (apoio) e das receitas |
| Biblioteca Clínica, Instrumentos padronizados, Valores de referência, Farmacologia, Fluxogramas | seções REFERÊNCIA/ACOMPANHAMENTO | MANTER — consulta de referência, sem fluxo de emissão |

## Provas de busca específicas (comportamentais, não só estáticas)

Teste `tests/unit/navegacao-busca-comportamento.test.ts` roda a função real
da paleta (`filterAndCap`) sobre o catálogo real deduplicado por href:
- “secretaria ia” → **1 resultado**, /marcacao “Contato e lista de espera”;
- “so tablet” (sem acento) → /so-tablet “Só tablet” **em primeiro**, sem duplicar;
- “ditado” → /por-faixa-etaria “Leitura e ditado”;
- “renderizador” → **1 resultado**, /renderizador “PANT Studio · Gerar PDF”;
- buscas “laudo/agenda/amanda/filtro/tablet/receita” → nenhum href repetido;
- “filtro de escalas” → ponto principal /filtro presente uma única vez.
A busca da Home usa o mesmo princípio (normalize sem acento + label/href/aliases).

## Jornadas exercitadas (rota final conferida no catálogo; sem medir tempo)

1. Recepção: menu/destaque “Agenda da clínica” → `/agenda` (1 toque).
2. Assistente: “Amanda · Observação por idade” → `/amanda`; tarefa
   avulsa: “Escolher atividade por idade” → `/avaliar-direto`.
3. Médico: “Acompanhamento” → `/neuroacompanhamento`; “Montar rascunho de
   laudo” → `/laudo-um-clique`.
4. Família: “CAA · Vou Falar” → `/caa`; “Contato e lista de espera” →
   `/marcacao` (nenhuma reserva de horário é oferecida).
5. Nome antigo na busca: “Secretaria IA” → mesmo item `/marcacao`;
   “Por faixa etária” → `/por-faixa-etaria`.

## Preservado

- Dock móvel intacto (teste `navegacao-refino-abas-static` segue verde com
  os mesmos 4 destinos/nomes curtos).
- Rotas protegidas continuam protegidas (catálogo não altera gates;
  `canRenderClinicalItem`/`isPublicRoute` intocados).
- Arena/localStorage: não reproduzido nesta frente (sem navegador ao vivo);
  nenhuma correção misturada — se reaparecer, PR separado sem afrouxar sandbox.

## Testes

- Novo: `tests/unit/navegacao-por-tarefa-static.test.mjs` (RED antes, GREEN
  depois; ligado em `test:hardening-regressions`).
- Atualizados (caracterização do rótulo): `featured-navigation.test.ts`
  (13/13), `secretaria-marcacao-navigation.test.mjs`,
  `operations-integration-static.test.mjs`.
- `npm run audit:navigation` exit 0 · `npm run check` exit 0 · eslint dos
  arquivos tocados exit 0 · `npm run build:client` exit 0.

## Reversão

Reverter o commit desta PR: rótulos e descrições voltam; aliases são campo
opcional ignorado por versões anteriores. Nenhuma migração, nenhum dado.

## Complemento de reconciliação

Amanda continua a identificar a rota que pode renderizar a experiência clássica ou Circuito. Pesquisar “Amanda 60” ainda encontra a rota. “Triar sem cadastrar” continua no menu e na busca explícita, sem aparecer como segundo “Filtro de Escalas”. Os estados, as permissões e as duas URLs permanecem.
