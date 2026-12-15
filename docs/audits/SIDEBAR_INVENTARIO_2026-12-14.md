# Barra lateral NeuroPed · inventário antes/depois

**131 entradas → 102 destinos; 29 repetições removidas.** Contagem da sessão clínica sintética, Chromium, todos os grupos expandidos. Inclui Configurações e DrJadsoneye; não conta botões sem rota (busca, troca de clínica, som, tema, recolher, sair) nem o Entrar condicional sem sessão. As permissões são as mesmas.

- Base de código: `098749c7927232f3962d1c762f9430fe5f6113ec`. SHA servido em Cloudflare e no espelho Vercel na conferência inicial: `c050d0f11cd3`. As imagens são do build local, não comprovam deploy.
- Permanecem separados: Filtro de Escalas e Triar sem cadastrar (este já era fora da barra, na busca); Fluxograma Clínico e Fluxogramas; Sobre e Sobre o NeuroPed; Editor de laudos, Montar rascunho de laudo e Laudos SuperNeuroPed. Os três Foco em Ação têm URLs e faixas diferentes. As quatro trilhas Superpowers de edição extra já ocultas permanecem pesquisáveis. Nenhum fluxo, rota, permissão, implantação ou dado clínico foi alterado.
- Preservados: marca, ícones, títulos úteis e os destaques de jogo, Sonda Dez, OBS-10, Amanda e DIRECT-5. Prontuários e Agenda mantidos nos destaques; Documentos ganhou um grupo. Atividades guiadas complementares e atalho externo descem. Rótulos de tarefa e sinônimos entram no índice, inclusive na segunda filtragem do seletor.
- PR de navegação #1834 em aberto na apuração: alterava também o Layout e catálogo. Não foi incorporado nem modificado; revisar compatibilidade antes de mesclar qualquer um dos dois.
- Provas: E2E com barra rolada até todos os links a 1440×900, 390×844, 320×640 e 974×521; menu mobile fechado após navegar, fundo não interativo quando aberto, busca real por nova frase, anterior e sem acento. Suite de destaque valida hierarquia, rail recolhido, desktop/mobile e OBS ativo. A prova de catálogo compara o universo de rotas com/sem autorização; as rotas clínicas não são executadas em massa.
- Comandos: `node --import tsx --test tests/unit/sidebar-projection.test.ts tests/unit/featured-navigation.test.ts tests/unit/navegacao-busca-comportamento.test.ts`, `npm run check`, `node --import tsx tests/e2e/sidebar-inventory.mjs after /tmp/sidebar-after`, `node tests/e2e/featured-navigation.mjs` (build local autenticado, Chromium local). Reversão: revert do PR, sem migração.

| Ordem antes | Antes: grupo / item | Destino | Ordem depois | Depois: grupo / item | Por quê |
|---:|---|---|---:|---|---|
| 1 | Atalho externo / DrJadsoneye | `https://drjadsoneye.lovable.app` | 101 | Fim da lista / DrJadsoneye | Acesso externo mantido, movido para o fim |
| 2 | Atalhos clínicos / Super NeuroPad Game | `/super-neuropad-game` | 1 | Atalhos clínicos / Super NeuroPad Game | Mesmo destino: fica uma única entrada |
| 3 | Atalhos clínicos / Dyslexia Risk · Jogo 5–18 | `/dyslexia-risk` | 2 | Atalhos clínicos / Dyslexia Risk · Jogo 5–18 | Mesmo destino: fica uma única entrada |
| 4 | Atalhos clínicos / Sonda Dez · Avaliação Direta | `/testes-diretos` | 3 | Atalhos clínicos / Sonda Dez · Avaliação Direta | Mesmo destino: fica uma única entrada |
| 5 | Atalhos clínicos / OBS-10 · Pré-Consulta | `/avaliacao-pre-consulta-faixa-etaria` | 4 | Atalhos clínicos / OBS-10 · Pré-Consulta | Mesmo destino: fica uma única entrada |
| 6 | Atalhos clínicos / OBSERVA-TEA-2A6 | `/observa-tea-2a6` | 37 | TRIAGEM E FERRAMENTAS / OBSERVA-TEA-2A6 | Mesmo destino: fica uma única entrada |
| 7 | Atalhos clínicos / Trilha 6–12 · Edição 1 · Superpowers | `/superpowers-trilha-6-12-ed1` | 38 | TRIAGEM E FERRAMENTAS / Trilha 6–12 · Edição 1 · Superpowers | Mesmo destino: fica uma única entrada |
| 8 | Atalhos clínicos / Circuito Visual 2–6 · Superpowers | `/superpowers-circuito-visual-2-6` | 39 | TRIAGEM E FERRAMENTAS / Circuito Visual 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 9 | Atalhos clínicos / Circuito de Habilidades 2–6 · Superpowers | `/superpowers-circuito-habilidades-2-6` | 40 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 10 | Atalhos clínicos / Circuito de Habilidades 6–13 · Superpowers | `/superpowers-circuito-habilidades-6-13` | 41 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 6–13 · Superpowers | Mesmo destino: fica uma única entrada |
| 11 | Atalhos clínicos / Oficina de Descobertas 2–6 · Superpowers | `/superpowers-oficina-descobertas-2-6` | 42 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 12 | Atalhos clínicos / Oficina de Descobertas 6–17 · Superpowers | `/superpowers-oficina-descobertas-6-17` | 43 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 6–17 · Superpowers | Mesmo destino: fica uma única entrada |
| 13 | Atalhos clínicos / Reconhecimento Visual | `/testes-reconhecimento` | 34 | TRIAGEM E FERRAMENTAS / Teste de Reconhecimento Visual | Mesmo destino: fica uma única entrada |
| 14 | Atalhos clínicos / Testes cognitivos por faixa etária | `/testes-cognitivos` | 35 | TRIAGEM E FERRAMENTAS / Testes cognitivos por faixa etária | Mesmo destino: fica uma única entrada |
| 15 | Atalhos clínicos / Prontuários | `/pacientes` | 5 | Atalhos clínicos / Prontuários | Mesmo destino: fica uma única entrada |
| 16 | Atalhos clínicos / Agenda da clínica | `/agenda` | 6 | Atalhos clínicos / Agenda da clínica | Mesmo destino: fica uma única entrada |
| 17 | Atalhos clínicos / Editor de laudos | `/laudo-neuroped` | 26 | DOCUMENTOS / Editor de laudos | Mesmo destino: fica uma única entrada |
| 18 | Atalhos clínicos / Receita C1 | `/receita-c1` | 29 | DOCUMENTOS / Receita C1 | Mesmo destino: fica uma única entrada |
| 19 | Atalhos clínicos / Amanda 60 · Circuito de observação | `/amanda` | 7 | Atalhos clínicos / Amanda 60 · Circuito de observação | Mesmo destino: fica uma única entrada |
| 20 | Atalhos clínicos / DIRECT-5 · Estações digitais | `/direct5` | 8 | Atalhos clínicos / DIRECT-5 · Estações digitais | Mesmo destino: fica uma única entrada |
| 21 | Atalhos clínicos / Receita A1 | `/receita-a1` | 30 | DOCUMENTOS / Receita A1 | Mesmo destino: fica uma única entrada |
| 22 | Atalhos clínicos / Receita B1 | `/receita-b1` | 31 | DOCUMENTOS / Receita B1 | Mesmo destino: fica uma única entrada |
| 23 | Atalhos clínicos / Escolher atividade por idade | `/avaliar-direto` | 16 | ATENDIMENTO / Escolher atividade por idade | Mesmo destino: fica uma única entrada |
| 24 | Atalhos clínicos / EON Digital · Tablet único | `/eon-digital` | 17 | ATENDIMENTO / EON Digital · Tablet único | Mesmo destino: fica uma única entrada |
| 25 | Atalhos clínicos / PANT Studio · Gerar PDF | `/renderizador` | 27 | DOCUMENTOS / PANT Studio · Gerar PDF | Mesmo destino: fica uma única entrada |
| 26 | Atalhos clínicos / Arena · NeuroPad | `/neuropad-arena` | 24 | PRÉ-CONSULTA GUIADA / Arena · NeuroPad | Mesmo destino: fica uma única entrada |
| 27 | Atalhos clínicos / Leitura e ditado | `/por-faixa-etaria` | 36 | TRIAGEM E FERRAMENTAS / Leitura e ditado | Mesmo destino: fica uma única entrada |
| 28 | Atalhos clínicos / Filtro de Escalas | `/filtro` | 33 | TRIAGEM E FERRAMENTAS / Filtro de Escalas | Reagrupado por tarefa |
| 29 | Atalhos clínicos / Escuta Clínica | `/escuta-clinica` | 23 | ATENDIMENTO / Estruturar anamnese por áudio | Rótulo pela ação; anterior preservado na busca |
| 30 | Atalhos clínicos / Medicamentos | `/medicamentos` | 55 | ACOMPANHAMENTO CLÍNICO / Acompanhar medicamentos | Mesmo destino: fica uma única entrada |
| 31 | Atalhos clínicos / Calculadora de dose | `/calculadora-dose` | 56 | ACOMPANHAMENTO CLÍNICO / Calculadora de dose | Mesmo destino: fica uma única entrada |
| 32 | Atalhos clínicos / Trilha de Observação · 12 a 19 anos | `/atividades-guiadas/social-12-19` | 90 | OUTRAS ATIVIDADES GUIADAS / Trilha de Observação · 12 a 19 anos | Reagrupado por tarefa |
| 33 | Atalhos clínicos / Entre Contextos · 20 anos ou mais | `/atividades-guiadas/social-20-mais` | 91 | OUTRAS ATIVIDADES GUIADAS / Entre Contextos · 20 anos ou mais | Reagrupado por tarefa |
| 34 | Atalhos clínicos / Foco em Ação · 4 a 10 anos | `/atividades-guiadas/foco-4-10` | 92 | OUTRAS ATIVIDADES GUIADAS / Foco em Ação · 4 a 10 anos | Reagrupado por tarefa |
| 35 | Atalhos clínicos / Foco em Ação · 11 a 19 anos | `/atividades-guiadas/foco-11-19` | 93 | OUTRAS ATIVIDADES GUIADAS / Foco em Ação · 11 a 19 anos | Reagrupado por tarefa |
| 36 | Atalhos clínicos / Foco em Ação · 20 anos ou mais | `/atividades-guiadas/foco-20-mais` | 94 | OUTRAS ATIVIDADES GUIADAS / Foco em Ação · 20 anos ou mais | Reagrupado por tarefa |
| 37 | Atalhos clínicos / Estúdio de Fala · A partir de 3 anos | `/atividades-guiadas/estudio-fala` | 95 | OUTRAS ATIVIDADES GUIADAS / Estúdio de Fala · A partir de 3 anos | Reagrupado por tarefa |
| 38 | Atalhos clínicos / Expedição Escolar · 1º ao 9º ano | `/atividades-guiadas/expedicao-escolar` | 96 | OUTRAS ATIVIDADES GUIADAS / Expedição Escolar · 1º ao 9º ano | Reagrupado por tarefa |
| 39 | Atalhos clínicos / Mapa da Vida · Bebês a adultos | `/atividades-guiadas/mapa-vida` | 97 | OUTRAS ATIVIDADES GUIADAS / Mapa da Vida · Bebês a adultos | Reagrupado por tarefa |
| 40 | Atalhos clínicos / Ilha das Formas · 3 a 9 anos | `/atividades-guiadas/ilha-formas` | 98 | OUTRAS ATIVIDADES GUIADAS / Ilha das Formas · 3 a 9 anos | Reagrupado por tarefa |
| 41 | Atalhos clínicos / Pequenas Descobertas · 0 a 42 meses | `/atividades-guiadas/pequenas-descobertas` | 99 | OUTRAS ATIVIDADES GUIADAS / Pequenas Descobertas · 0 a 42 meses | Reagrupado por tarefa |
| 42 | Atalhos clínicos / Rotas do Movimento · Bebês a adultos | `/atividades-guiadas/rotas-movimento` | 100 | OUTRAS ATIVIDADES GUIADAS / Rotas do Movimento · Bebês a adultos | Reagrupado por tarefa |
| 43 | Conexões / Contato e lista de espera | `/marcacao` | 9 | Conexões / Contato e lista de espera | Mantido |
| 44 | Conexões / NeuroPed Conecta | `/conecta` | 10 | Conexões / NeuroPed Conecta | Mesmo destino: fica uma única entrada |
| 45 | PRÉ-CONSULTA GUIADA / Super NeuroPad Game | `/super-neuropad-game` | 1 | Atalhos clínicos / Super NeuroPad Game | Mesmo destino: fica uma única entrada |
| 46 | PRÉ-CONSULTA GUIADA / Arena · NeuroPad | `/neuropad-arena` | 24 | PRÉ-CONSULTA GUIADA / Arena · NeuroPad | Mesmo destino: fica uma única entrada |
| 47 | PRÉ-CONSULTA GUIADA / SuperNeuroPad Não Verbal | `/super-neuropad-nao-verbal` | 25 | PRÉ-CONSULTA GUIADA / SuperNeuroPad Não Verbal | Mantido |
| 48 | PRÉ-CONSULTA GUIADA / OBS-10 · Pré-Consulta | `/avaliacao-pre-consulta-faixa-etaria` | 4 | Atalhos clínicos / OBS-10 · Pré-Consulta | Mesmo destino: fica uma única entrada |
| 49 | Início / Início | `/` | 11 | Início / Início | Mantido |
| 50 | COMUNICAÇÃO E INTERAÇÃO / Social Mind | `/social-mind` | 51 | COMUNICAÇÃO E INTERAÇÃO / Social Mind | Mantido |
| 51 | COMUNICAÇÃO E INTERAÇÃO / Habilidades Sociais | `/habilidades-sociais` | 52 | COMUNICAÇÃO E INTERAÇÃO / Habilidades Sociais | Mantido |
| 52 | COMUNICAÇÃO E INTERAÇÃO / Pragmática | `/pragmatica` | 53 | COMUNICAÇÃO E INTERAÇÃO / Pragmática | Mantido |
| 53 | COMUNICAÇÃO E INTERAÇÃO / Expressões idiomáticas | `/expressoes-idiomaticas` | 54 | COMUNICAÇÃO E INTERAÇÃO / Expressões idiomáticas | Mantido |
| 54 | ATENDIMENTO / Atividades guiadas · 21 abas | `/atividades-guiadas` | 12 | ATENDIMENTO / Atividades guiadas · 21 abas | Mantido |
| 55 | ATENDIMENTO / Amanda 60 · Circuito de observação | `/amanda` | 7 | Atalhos clínicos / Amanda 60 · Circuito de observação | Mesmo destino: fica uma única entrada |
| 56 | ATENDIMENTO / Superpowers | `/superpowers` | 13 | ATENDIMENTO / Superpowers | Mantido |
| 57 | ATENDIMENTO / Exame neurológico e mental | `/exame-neurologico-mental` | 14 | ATENDIMENTO / Exame neurológico e mental | Mantido |
| 58 | ATENDIMENTO / Exame via assistente | `/exame-via-assistente` | 15 | ATENDIMENTO / Exame via assistente | Mantido |
| 59 | ATENDIMENTO / Escolher atividade por idade | `/avaliar-direto` | 16 | ATENDIMENTO / Escolher atividade por idade | Mesmo destino: fica uma única entrada |
| 60 | ATENDIMENTO / EON Digital · Tablet único | `/eon-digital` | 17 | ATENDIMENTO / EON Digital · Tablet único | Mesmo destino: fica uma única entrada |
| 61 | ATENDIMENTO / Só tablet | `/so-tablet` | 18 | ATENDIMENTO / Só tablet | Mantido |
| 62 | ATENDIMENTO / Observação Motora | `/observacao-motora` | 19 | ATENDIMENTO / Observação Motora | Mantido |
| 63 | ATENDIMENTO / Guia Neurológico | `/guia-neurologico` | 20 | ATENDIMENTO / Guia Neurológico | Mantido |
| 64 | ATENDIMENTO / Alfabeto | `/alfabeto` | 21 | ATENDIMENTO / Alfabeto | Mantido |
| 65 | ATENDIMENTO / Números | `/numeros` | 22 | ATENDIMENTO / Números | Mantido |
| 66 | ATENDIMENTO / Prontuários | `/pacientes` | 5 | Atalhos clínicos / Prontuários | Mesmo destino: fica uma única entrada |
| 67 | ATENDIMENTO / Agenda da clínica | `/agenda` | 6 | Atalhos clínicos / Agenda da clínica | Mesmo destino: fica uma única entrada |
| 68 | ATENDIMENTO / Editor de laudos | `/laudo-neuroped` | 26 | DOCUMENTOS / Editor de laudos | Mesmo destino: fica uma única entrada |
| 69 | ATENDIMENTO / PANT Studio · Gerar PDF | `/renderizador` | 27 | DOCUMENTOS / PANT Studio · Gerar PDF | Mesmo destino: fica uma única entrada |
| 70 | ATENDIMENTO / Montar rascunho de laudo | `/laudo-um-clique` | 28 | DOCUMENTOS / Montar rascunho de laudo | Reagrupado por tarefa |
| 71 | ATENDIMENTO / Checagem de dose (apoio) | `/checagem-dose` | 57 | ACOMPANHAMENTO CLÍNICO / Checagem de dose (apoio) | Reagrupado por tarefa |
| 72 | ATENDIMENTO / Receita C1 | `/receita-c1` | 29 | DOCUMENTOS / Receita C1 | Mesmo destino: fica uma única entrada |
| 73 | ATENDIMENTO / Receita A1 | `/receita-a1` | 30 | DOCUMENTOS / Receita A1 | Mesmo destino: fica uma única entrada |
| 74 | ATENDIMENTO / Receita B1 | `/receita-b1` | 31 | DOCUMENTOS / Receita B1 | Mesmo destino: fica uma única entrada |
| 75 | ATENDIMENTO / Laudos SuperNeuroPed | `/laudo-super` | 32 | DOCUMENTOS / Laudos SuperNeuroPed | Reagrupado por tarefa |
| 76 | CLÍNICA E ACOMPANHAMENTO / Especialidades | `/especialidades` | 66 | CLÍNICA E ACOMPANHAMENTO / Especialidades | Mantido |
| 77 | CLÍNICA E ACOMPANHAMENTO / Acompanhamento | `/neuroacompanhamento` | 67 | CLÍNICA E ACOMPANHAMENTO / Acompanhamento | Mantido |
| 78 | CLÍNICA E ACOMPANHAMENTO / Diário escolar | `/diario-escola` | 68 | CLÍNICA E ACOMPANHAMENTO / Diário escolar | Mantido |
| 79 | CLÍNICA E ACOMPANHAMENTO / Avaliação multiprofissional | `/avaliacao-multiprofissional` | 69 | CLÍNICA E ACOMPANHAMENTO / Avaliação multiprofissional | Mantido |
| 80 | CLÍNICA E ACOMPANHAMENTO / Neuropsicologia | `/neuropsicologia` | 70 | CLÍNICA E ACOMPANHAMENTO / Neuropsicologia | Mantido |
| 81 | CLÍNICA E ACOMPANHAMENTO / Serviços da Clínica | `/servicos-clinica` | 71 | CLÍNICA E ACOMPANHAMENTO / Serviços da Clínica | Mantido |
| 82 | TRIAGEM E FERRAMENTAS / DIRECT-5 · Estações digitais | `/direct5` | 8 | Atalhos clínicos / DIRECT-5 · Estações digitais | Mesmo destino: fica uma única entrada |
| 83 | TRIAGEM E FERRAMENTAS / Teste de Reconhecimento Visual | `/testes-reconhecimento` | 34 | TRIAGEM E FERRAMENTAS / Teste de Reconhecimento Visual | Mesmo destino: fica uma única entrada |
| 84 | TRIAGEM E FERRAMENTAS / Testes cognitivos por faixa etária | `/testes-cognitivos` | 35 | TRIAGEM E FERRAMENTAS / Testes cognitivos por faixa etária | Mesmo destino: fica uma única entrada |
| 85 | TRIAGEM E FERRAMENTAS / Leitura e ditado | `/por-faixa-etaria` | 36 | TRIAGEM E FERRAMENTAS / Leitura e ditado | Mesmo destino: fica uma única entrada |
| 86 | TRIAGEM E FERRAMENTAS / Dyslexia Risk · Jogo 5–18 | `/dyslexia-risk` | 2 | Atalhos clínicos / Dyslexia Risk · Jogo 5–18 | Mesmo destino: fica uma única entrada |
| 87 | TRIAGEM E FERRAMENTAS / Sonda Dez · Avaliação Direta | `/testes-diretos` | 3 | Atalhos clínicos / Sonda Dez · Avaliação Direta | Mesmo destino: fica uma única entrada |
| 88 | TRIAGEM E FERRAMENTAS / OBSERVA-TEA-2A6 | `/observa-tea-2a6` | 37 | TRIAGEM E FERRAMENTAS / OBSERVA-TEA-2A6 | Mesmo destino: fica uma única entrada |
| 89 | TRIAGEM E FERRAMENTAS / Trilha 6–12 · Edição 1 · Superpowers | `/superpowers-trilha-6-12-ed1` | 38 | TRIAGEM E FERRAMENTAS / Trilha 6–12 · Edição 1 · Superpowers | Mesmo destino: fica uma única entrada |
| 90 | TRIAGEM E FERRAMENTAS / Circuito Visual 2–6 · Superpowers | `/superpowers-circuito-visual-2-6` | 39 | TRIAGEM E FERRAMENTAS / Circuito Visual 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 91 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 2–6 · Superpowers | `/superpowers-circuito-habilidades-2-6` | 40 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 92 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 6–13 · Superpowers | `/superpowers-circuito-habilidades-6-13` | 41 | TRIAGEM E FERRAMENTAS / Circuito de Habilidades 6–13 · Superpowers | Mesmo destino: fica uma única entrada |
| 93 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 2–6 · Superpowers | `/superpowers-oficina-descobertas-2-6` | 42 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 2–6 · Superpowers | Mesmo destino: fica uma única entrada |
| 94 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 6–17 · Superpowers | `/superpowers-oficina-descobertas-6-17` | 43 | TRIAGEM E FERRAMENTAS / Oficina de Descobertas 6–17 · Superpowers | Mesmo destino: fica uma única entrada |
| 95 | TRIAGEM E FERRAMENTAS / Bateria Jadson | `/bateria-jadson` | 44 | TRIAGEM E FERRAMENTAS / Bateria Jadson | Mantido |
| 96 | TRIAGEM E FERRAMENTAS / Fluxograma Clínico | `/fluxograma` | 45 | TRIAGEM E FERRAMENTAS / Fluxograma Clínico | Mantido |
| 97 | TRIAGEM E FERRAMENTAS / PAC | `/pac` | 46 | TRIAGEM E FERRAMENTAS / PAC | Mantido |
| 98 | TRIAGEM E FERRAMENTAS / Autoavaliação | `/inventarios-auto` | 47 | TRIAGEM E FERRAMENTAS / Responder autoavaliação | Rótulo pela ação; anterior preservado na busca |
| 99 | TRIAGEM E FERRAMENTAS / AH/SD × TEA | `/ahsd-tea` | 48 | TRIAGEM E FERRAMENTAS / AH/SD × TEA | Mantido |
| 100 | TRIAGEM E FERRAMENTAS / Guia psiquiátrico | `/psiquiatria` | 49 | TRIAGEM E FERRAMENTAS / Guia psiquiátrico | Mantido |
| 101 | TRIAGEM E FERRAMENTAS / CAA · Vou Falar | `/caa` | 50 | TRIAGEM E FERRAMENTAS / CAA · Vou Falar | Mantido |
| 102 | ACOMPANHAMENTO CLÍNICO / Medicamentos | `/medicamentos` | 55 | ACOMPANHAMENTO CLÍNICO / Acompanhar medicamentos | Mesmo destino: fica uma única entrada |
| 103 | ACOMPANHAMENTO CLÍNICO / Calculadora de dose | `/calculadora-dose` | 56 | ACOMPANHAMENTO CLÍNICO / Calculadora de dose | Mesmo destino: fica uma única entrada |
| 104 | ACOMPANHAMENTO CLÍNICO / Diário de epilepsia | `/epilepsia` | 58 | ACOMPANHAMENTO CLÍNICO / Diário de epilepsia | Mantido |
| 105 | ACOMPANHAMENTO CLÍNICO / Calendário de cefaleia | `/cefaleia` | 59 | ACOMPANHAMENTO CLÍNICO / Calendário de cefaleia | Mantido |
| 106 | ACOMPANHAMENTO CLÍNICO / Diário do sono | `/diario-sono` | 60 | ACOMPANHAMENTO CLÍNICO / Diário do sono | Mantido |
| 107 | ACOMPANHAMENTO CLÍNICO / Diário alimentar | `/diario-alimentar` | 61 | ACOMPANHAMENTO CLÍNICO / Diário alimentar | Mantido |
| 108 | ACOMPANHAMENTO CLÍNICO / Diário de aderência | `/diario-aderencia` | 62 | ACOMPANHAMENTO CLÍNICO / Diário de aderência | Mantido |
| 109 | ACOMPANHAMENTO CLÍNICO / Diário de desregulação | `/diario-desregulacao` | 63 | ACOMPANHAMENTO CLÍNICO / Diário de desregulação | Mantido |
| 110 | ACOMPANHAMENTO CLÍNICO / Diário da dieta sensorial | `/diario-dieta-sensorial` | 64 | ACOMPANHAMENTO CLÍNICO / Diário da dieta sensorial | Mantido |
| 111 | ACOMPANHAMENTO CLÍNICO / Farmacologia | `/farmacologia` | 65 | ACOMPANHAMENTO CLÍNICO / Farmacologia | Mantido |
| 112 | ACOMPANHAMENTO CLÍNICO / NeuroPed Conecta | `/conecta` | 10 | Conexões / NeuroPed Conecta | Mesmo destino: fica uma única entrada |
| 113 | REFERÊNCIA / Biblioteca Clínica · Capítulos | `/biblioteca-clinica` | 72 | REFERÊNCIA / Biblioteca Clínica · Capítulos | Mantido |
| 114 | REFERÊNCIA / Instrumentos padronizados | `/instrumentos-padronizados` | 73 | REFERÊNCIA / Instrumentos padronizados | Mantido |
| 115 | REFERÊNCIA / Biblioteca de instrumentos | `/biblioteca-instrumentos` | 74 | REFERÊNCIA / Biblioteca de instrumentos | Mantido |
| 116 | REFERÊNCIA / Fluxogramas | `/fluxogramas` | 75 | REFERÊNCIA / Fluxogramas | Mantido |
| 117 | REFERÊNCIA / Marcos do desenvolvimento | `/marcos-desenvolvimento` | 76 | REFERÊNCIA / Marcos do desenvolvimento | Mantido |
| 118 | REFERÊNCIA / Valores de referência | `/valores-referencia` | 77 | REFERÊNCIA / Valores de referência | Mantido |
| 119 | REFERÊNCIA / Curvas de crescimento | `/curvas-crescimento` | 78 | REFERÊNCIA / Curvas de crescimento | Mantido |
| 120 | REFERÊNCIA / Espasticidade | `/espasticidade` | 79 | REFERÊNCIA / Espasticidade | Mantido |
| 121 | REFERÊNCIA / Classificações | `/classificacoes` | 80 | REFERÊNCIA / Classificações | Mantido |
| 122 | REFERÊNCIA / Orientação parental | `/orientacao-parental` | 81 | REFERÊNCIA / Orientação parental | Mantido |
| 123 | PORTAIS E SUPORTE / Brincando e Aprendendo | `/brincando-e-aprendendo` | 82 | PORTAIS E SUPORTE / Brincando e Aprendendo | Mantido |
| 124 | PORTAIS E SUPORTE / Missão Saúde | `/missao-saude` | 83 | PORTAIS E SUPORTE / Missão Saúde | Mantido |
| 125 | PORTAIS E SUPORTE / Política de acesso | `/portal-familia/acesso` | 84 | PORTAIS E SUPORTE / Política de acesso | Mantido |
| 126 | PORTAIS E SUPORTE / Ajuda | `/ajuda` | 85 | PORTAIS E SUPORTE / Ajuda | Mantido |
| 127 | PORTAIS E SUPORTE / Sobre | `/sobre` | 86 | PORTAIS E SUPORTE / Sobre | Mantido |
| 128 | PORTAIS E SUPORTE / Sobre o NeuroPed | `/sobre-neuroped` | 87 | PORTAIS E SUPORTE / Sobre o NeuroPed | Mantido |
| 129 | PORTAIS E SUPORTE / Acessibilidade | `/acessibilidade` | 88 | PORTAIS E SUPORTE / Acessibilidade | Mantido |
| 130 | PORTAIS E SUPORTE / Qualidade | `/qualidade` | 89 | PORTAIS E SUPORTE / Qualidade | Mantido |
| 131 | Rodapé / Configurações | `/configuracoes` | 102 | Rodapé / Configurações | Mantido |

## Reconciliação de 14/12, 22h (Petrolina)

- Candidato atualizado sobre `cf8a7856e237ee500b63639341082c1b9966ce10`, sem alterações novas de rota ou conteúdo de outras frentes.
- O workflow Superpowers falhou no head anterior porque contava três chamadas de filtragem em Layout. A filtragem passou para a projeção compartilhada da barra. A prova agora exige zero links para as quatro edições ocultas, um por edição visível, busca para todas e uso da mesma projeção pelo Layout. Reprodução local: 97/98 antes, 98/98 depois.
- O #1834 segue separado. Ele propõe mostrar “Triar sem cadastrar” na barra, além de ajustes em destaque e menu mobile. Os dois destinos não são duplicados. Nenhuma alteração naquele PR.

## Aceite dos retoques e integração com #1834

- As páginas de apresentação não são duplicadas: `/sobre` é o perfil médico e aparece como **Conhecer o Dr. Jadson**; `/sobre-neuroped` explica finalidade e limites da ferramenta e aparece como **Como funciona o NeuroPed**. A busca conserva os nomes anteriores.
- **Acessibilidade** fica logo após **Ajuda**, no grupo **Portais e Suporte**, com a mesma aparência de um link comum. Só recebe o estado ativo padrão quando é o destino aberto.
- O merge na branch preserva a projeção sem duplicados e a solução do #1834: Amanda na rota de observação por idade, aliases históricos, atalho em destaque que fecha o menu mobile mesmo na rota atual e **Triar sem cadastrar** visível novamente. Não se funde com **Filtro de Escalas**; a pesquisa genérica aponta para o Filtro, e a pesquisa específica acha a triagem efêmera.
- Contagem reconciliada: **os mesmos 102 destinos + 1 rota existente reexibida**, total **103** no menu autenticado sintético. Nenhuma rota foi criada. O inventário acima representa a etapa anterior e mantém rastreabilidade da deduplicação.
- Smoke somente do cliente já publicado: definir `NEUROPED_SIDEBAR_LIVE_ORIGIN` e `NEUROPED_SIDEBAR_LIVE_SHA` com o SHA completo, para cada domínio, em `node --import tsx tests/e2e/sidebar-inventory.mjs after <diretório>`. Confere o SHA antes e depois, baixa o frontend dos domínios publicados e intercepta a API com uma sessão fictícia local, sem autenticação nem escrita no backend real.
