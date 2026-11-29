# Cognitive Lab: auditoria inicial e primeiro incremento

Base equivalente à main publicada `dfc406f60d3eccafdfa049f1419368006b734edf`, worktree isolada em `eb75f331627d30dfcf6c04e5295827e421494b89`, árvore idêntica `c1c6f0aa187bcac364928e09d4693a2814180777`. Segue AGENTS.md e mantém as superfícies dos PRs [#1433](https://github.com/jadsonfraga/neuroped/pull/1433) e [#1448](https://github.com/jadsonfraga/neuroped/pull/1448) fora das alterações.

## O que existe e o que esta entrega não substitui

| Frente | Ativos verificados | Lacuna que continua aberta |
|---|---|---|
| Reconhecimento visual, fala/leitura, escrita e aritmética | Rota ativa `/testes-cognitivos`, banco autoral indexado por ano de 1 a 19, quatro mundos e saída descritiva. | Banco de quatro domínios não prova cobertura de todos os construtos de 12 a 239 meses. Preservado a partir de 24 meses nesta entrega. |
| Exame por idade, via assistente e Observação Social | Guias com recomendações por faixa, estímulos físicos/digitais, notas estruturadas e separação de aplicação assistida e exame médico. Sonda Dez e OBS-10 já são superfícies reconhecíveis do consultório. | Não são bateria psicométrica. O Modo Fácil do OBS-10 tem percurso de tela que começa em 1 ano: precisa revisão independente de segurança, sem liberação automática para casa. |
| Sensório-motor — prioridade 1 | A rota tratava 1 ano inteiramente como jogo em tela. Este patch oferece guia físico de 12 a 23 meses, com variações 12–17 e 18–23, observação de ação com objeto, imitação e exploração. | Cobertura de coordenação, atenção compartilhada, causa e efeito e brincadeira simbólica não é exaustiva. Persistência clínica e apoio longitudinal não implementados. |
| Atenção e controle inibitório — prioridade 2 | Implementações de Go/No-Go, CPT-NP, Stroop, Flanker e Simon; itens presenciais no banco de sondagens diretas. | Os runners de Cognitive Lab não são alcançáveis pela rota antiga, que redireciona a Testes Diretos. As métricas técnicas ainda não formam jornada de consultório nem mostram validade. |
| Memória operacional — prioridade 3 | N-back, Span de Dígitos e Corsi, incluindo variantes; tarefas manuais no acervo direto. | Runners sem entrada clínica ativa, rastreio de apoio e contrato longitudinal; repetir sequência não equivale automaticamente a medida isolada de memória operacional. |
| Planejamento e flexibilidade — prioridade 4 | Torre NeuroPed, Trilhas A/B e Troca de Regras no catálogo técnico. | Runners sem entrada clínica ativa; falta registro manual da estratégia, assistência e contexto. Não reativar resultados causais/plot normativo sem auditoria independente. |
| Raciocínio lógico e problemas — prioridade 5 | Itens pontuais de sequência, semelhança e aritmética nos fluxos existentes. | Não há experiência integrada que observe múltiplas estratégias e tenha recuperação/revisão. |
| Inventários, prontuário e relatórios | Escalas representam caminho próprio, `SaveToPatient` salva avaliação com fonte `instrument` e gera documento interno publicado `scale`. Prontuário LIVE tem ledger clínico cifrado, isolamento e trilha. | Ajudas/observações diretas e relatos familiares não devem ser publicados como resultado de escala nem convertidos automaticamente em PRÉ/PANT/PANTY. |
| Estratificação e modos | Categorias anuais 1–19 no banco da rota ativa; catálogo cronometrado em geral rotula 4–17 e customizados 5–17/8–17. Em outros módulos existem faixas em meses. | Não homogeneizar por idade nem generalizar cobertura 12m–19a dos runners. Pré-consulta domiciliar, matriz por nível funcional, dificuldade rastreável, comparação e recuperação pendentes. |

## Roteiro implementado e fundamento

**Construto pretendido:** descrever ações durante busca de objeto, imitação e exploração em brincadeira. Não se estima um parâmetro latente, um marco atingido ou um atraso. **Faixa:** 12–23 meses é uma escolha de desenho para a forma de aplicação, não um ponto de corte clínico. **Requisitos:** adulto disponível, supervisão direta, ambiente calmo e materiais grandes, seguros, familiares, sem partes soltas ou risco de engasgo; acomodar posicionamento e recursos sensoriais/motores. Resposta por ação espontânea, gesto, olhar ou outra modalidade, sem exigir oralização.

**Confundidores:** oportunidade, familiaridade e interesse, compreensão do convite, cansaço, condições motoras/sensoriais, pessoa que aplicou e apoio oferecido. A ajuda e a mudança de material/instrução precisam ser anotadas; não se presume que duas condições sejam comparáveis. Ausência de resposta, oportunidade insuficiente, atividade pulada e interrupção são distintos. O relato do acompanhante fica separado do que o adulto observou diretamente.

**Fundamentação e limites:** [CDC, vigilância do desenvolvimento aos 15 meses](https://www.cdc.gov/act-early/milestones/15-months.html) descreve brincadeira e imitação e distingue vigilância de rastreio padronizado; [Zubler e cols., Pediatrics, 2022](https://stacks.cdc.gov/view/cdc/122643) fundamenta a vigilância com marcos selecionados. Não foram transpostos denominadores, percentis, pontos de corte nem checklist. Esta atividade dialógica autoral é exploratória e funcional, **não validada**, e não substitui avaliação clínica.

**Benchmark inicial (somente apresentação):** [BabySparks](https://babysparks.com/) e [Kinedu](https://www.kinedu.com/) mostram instruções segmentadas ao adulto e atividades por fase; [Pok Pok](https://playpokpok.com/faqs/) apresenta exploração sem ganhar/perder. O NeuroPed não copia telas, conteúdos, grafismos ou produtos de avaliação e não usa o tablet da criança nesse recorte. Outros aplicativos e demonstrações hands-on não foram auditados neste incremento.

## Persistência e segurança

`BLOCKED_CLINICAL_OBSERVATION_CONTRACT`: o salvador de escalas existente tem proveniência `instrument` e publica um resultado do tipo `scale`. Não é adequado aos quatro campos de observação do guia. Nenhum contrato desse salvador foi alargado e nenhuma escrita nova no backend foi aberta. O rascunho fica no estado volátil da tela, é descartado com recarga/troca de escopo e não aparece em uma nova sessão. Cópia à área de transferência é explícita e alerta que o texto não foi salvo no prontuário. Não há PDF, aceite médico, migração, envio, efeito em agenda ou vínculo implícito com o paciente. Uma próxima entrega deve provar consulta/paciente/clínica, escrita cifrada e auditada, confirmação idempotente e releitura real usando um contrato observacional já aprovado.

## Evidência reproduzível

- **RED:** build da base, Chrome 390 px: aos 12 meses não existe “Iniciar observação sem tela”; seletor do teste expirou antes do patch.
- **GREEN:** `VITE_AUTH_MODE=remote VITE_OPEN_ACCESS=false VITE_ZONE=full VITE_API_URL= npm run build:client`; `node tests/e2e/cognitive-sensorial.mjs` com Chromium local. Login e shell sintéticos, sem backend clínico porque nenhuma escrita/leitura clínica foi adicionada. 12 e 23 meses físicos, 24 meses e o perfil de 19 anos mantêm a aventura original, mês extra obrigatório no primeiro ano, com recusa de valor inválido, fontes separadas, ausência de resposta/oportunidade independente, pulo, interrupção, cópia explícita, descarte na recarga, uso offline e três larguras.
- **Contratos:** `node --import tsx --test tests/unit/cognitive-sensorial.test.ts`. Contrato de unidade cobre 239 meses (19a11m) fora da faixa infantil; a UI de 19 anos continua por anos inteiros, sem coletar meses exatos. Passaram `npm run test:cognitive`, lint dos arquivos modificados e TypeScript do aplicativo e das Functions. `npm run verify` integral não foi executado. Nenhuma verificação técnica certifica validade clínica.

**Rollback:** reverter o commit desta frente. Sem migração ou alteração de dado para desfazer. Sem Safari nativo, teste presencial, novos endpoints, dados reais, push, merge ou deploy.

## Regressão no gate compartilhado do Modo Fácil

Os workflows [Verify](https://github.com/jadsonfraga/neuroped/actions/runs/46319717876) e [Test, Lint & Build](https://github.com/jadsonfraga/neuroped/actions/runs/46319717898) no head original do PR #1449 ainda esperavam “Começar o jogo” no perfil de 1 ano. O teste compartilhado agora verifica o guia real aos 12 e 23 meses, ausência de estímulo digital, pulo e interrupção, descarte ao reiniciar e retorno ao motor digital real aos 24 meses. Mantém o limite de 19 anos e todos os passos de 6 e 8 anos, incluindo respostas, ditado, troca de idade, checagens de acessibilidade e screenshots.

O gate de rolagem do Filtro ([run 46319717949](https://github.com/jadsonfraga/neuroped/actions/runs/46319717949)) não foi modificado. O teste reside em `tests/e2e/scroll-continuity.mjs`; a falha na classe órfã do aviso legal exige diagnóstico independente, sem enfraquecer a asserção.

No candidato recomposto sobre a árvore atual de main, passaram build remoto, `tests/e2e/cognitive-sensorial.mjs` e a subseção Cognitivo inteira do gate compartilhado, executada sem alterar as asserções em um Chromium fresco (incluindo 6/8 anos, screenshots, axe e troca atômica de idade). As tentativas monolíticas locais não são contadas como aprovadas: o Chromium 138 deste ambiente encerrou durante etapas de captura/interação. A CI usa a revisão própria do Playwright; deve executar novamente os workflows completos antes de merge.
