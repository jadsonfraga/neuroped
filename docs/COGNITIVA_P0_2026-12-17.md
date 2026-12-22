# NeuroPed COGNITIVA — núcleo P0 (17/12/2026)

Bateria lúdica de observação neurocognitiva por idade. Registro de processo, **não validado psicometricamente**, sem QI, percentil, escore normativo, ponto de corte ou diagnóstico. Atividades autorais; nenhum item, estímulo, nome ou tela de bateria protegida.

## Situação

- Rota da equipe: `/cognitiva` (papéis admin, profissional e operador, como os demais testes diretos).
- Chave por clínica `cognitiva`, **desligada por padrão**. Sem a chave, a tela não oferece atividade e `POST /api/live/events` responde `403 COGNITIVA_DISABLED`. Ligar é decisão do responsável técnico em Configurações › Recursos da clínica.
- Textos, níveis e faixas etárias são propostas de 17/12/2026 à espera de revisão clínica.

## Fonte

A matriz `NeuroPed_COGNITIVA_Matriz_40_atividades_2026-12-17.md` não foi encontrada no repositório, na pasta do projeto nem no Drive. O P0 (21 atividades, 8 núcleos) foi reconstruído a partir do resumo colado pelo titular e fica marcado para revisão.

## Auditoria de reaproveitamento

| Módulo existente | Uso na COGNITIVA |
| --- | --- |
| Circuito Amanda 60 | mesmas 17 faixas (rótulos idênticos); observação mediada abaixo de 36 meses |
| Laboratório Cognitivo (Cogteste) | gerador pseudoaleatório e embaralhamento (`stats.ts`); paradigmas de atenção, go/no-go, troca de regra, amplitude e tempo de reação reinterpretados para criança; mesmo padrão de gravação cifrada no prontuário |
| Chaves por clínica (`shared/clinicFeatures.ts`) | nova chave `cognitiva`, padrão desligado |
| DIRECT-5, Reconhecimento Visual, Pragmática animada, Testes cognitivos por faixa etária | não reconstruídos; ligados como complementares na tela |
| Só Tablet, EON Digital | sem reaproveitamento direto no P0 |

## Núcleo P0 (21)

| Núcleo | Atividades | Idade mínima |
| --- | --- | --- |
| Desenvolvimento inicial e interação mediada | Olhar e Sorriso, Caixa de Descobertas, Brincar Junto | 0–35 meses (observação) |
| Percepção, atenção e velocidade | Patrulha Espacial, Caça às Estrelas, Corrida dos Iguais, Pega-Vagalume | 3–5 anos |
| Controle inibitório e flexibilidade | Cidade em Movimento, Fábrica de Poções, Troca-Troca do Céu | 4 anos |
| Memória e aprendizagem | Ilha do Tesouro, Cesta da Feira, Histórias Perdidas | 4–5 anos |
| Visuoespacial e planejamento | Arquiteto de Formas, Oficina de Robôs | 4–5 anos |
| Linguagem, pragmática e cognição social | Detetive Social, Ordens do Capitão | 3–4 anos |
| Leitura, fonologia e matemática | Oceano das Rimas, Ilha dos Números | 3–4 anos |
| Executivas ecológicas e metacognição | Supermercado Virtual, Como Eu Fui? | 6 anos |

## Motor compartilhado

`shared/cognitiva.ts` (contrato e resumo) + `client/src/features/cognitiva` (conteúdo por nível e telas). Nove mecânicas: observação, fluxo, busca, escolha, mudança de regra, amplitude, evocação com aprendizagem, sequência e supermercado. Cada ensaio registra resultado (acerto, erro, omissão, resposta indevida, inibição correta), tempo, autocorreções, perseveração, auxílio, bloco e fase da regra. O resumo traz curva por tentativa e desempenho antes/depois da mudança de regra. Acessibilidade: teclado, apontar com registro pelo adulto, CAA, instrução em voz alta, tempo ampliado e baixa estimulação.

## Provas

- `npm run test:cognitiva` — catálogo, faixas, planos jogáveis em toda faixa, esquema fail-closed, evento clínico sem escore, chave conferida depois da membership, nenhum nome de bateria protegida.
- `npm run test:e2e:cognitiva` — chave desligada, uma atividade por núcleo com gravação, histórico longitudinal, interrupção com motivo, celular sem transbordo, observação mediada sem gravação, axe.

## Reversão

Desligar a chave `cognitiva` interrompe o uso sem perder registros. Reverter as PRs remove a rota; eventos já gravados continuam válidos no prontuário cifrado (somente leitura).
