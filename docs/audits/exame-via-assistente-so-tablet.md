# Exame via Assistente · Só tablet

Na rota interna existente `/exame-via-assistente`, selecione a aba destacada **Só tablet**, escolha a faixa e abra uma das duas atividades. A aba Roteiro presencial continua disponível e é a seleção inicial. Use as setas e Enter para trocar o modo pelo teclado. Após uma anotação, revise e encerre antes de trocar o modo ou a faixa. O encaixe em Consulta de hoje segue o fluxo de revisão existente; não foi criada gravação automática.

| Idade | O que o tablet oferece |
| --- | --- |
| Nascimento–27 dias | Quadros para orientar voz familiar e observação espontânea de mãos. |
| 28 dias–2 meses | Quadros de fala e pausa; observação dos pés já visíveis. |
| 3–5 meses | Roteiro de olhar após a fala e gesto simples junto ao rosto do cuidador. |
| 6–8 meses | Roteiros de gesto breve e alternância de vocalizações; sem teste de alcance. |
| 9–11 meses | Gestos separados e aceno familiar sem pedido de imitação. |
| 12–14 meses | Roteiro de gesto sem objetos e narrativa oral; cesto e livro são apenas referências ilustradas para o adulto. |
| 15–17 meses | Turno de voz/gesto e reação a gesto familiar, sem bola ou outros objetos. |
| 18–23 meses | Modelo de gesto de juntar as mãos e convite oral breve, sem testar encaixe ou busca no livro. |
| 2 anos | Cena simples de faz de conta e marca livre na prancha. |
| 3 anos | Traço-modelo com prancha e escolha de destino ilustrado. |
| 4 anos | Dois objetos em cena narrativa e escolha de traços, com prancha. |
| 5 anos | Desenho compartilhado em turnos e organização hipotética da mochila. |
| 6–8 anos | Percursos e história opcional com três figuras. |
| 9–11 anos | Explicar o começo de um jogo e organizar uma tarefa fictícia. |
| 12–14 anos | Escolha da forma de resposta e planejamento de dois passos. |
| 15–17 anos | Orientar alguém em episódio fictício e comparar a mesma frase lida ou ouvida. |
| 18–19 anos | Organizar compromisso fictício e pedir outro formato de explicação. |

As 34 propostas têm ilustrações SVG locais, legendas e uma demonstração curta em quadros. Não são arquivos de vídeo nem consultam mídia externa. A reprodução é opcional, para ao fim, e se torna avanço manual quando há preferência por movimento reduzido. A prancha não é salva e a seleção de uma figura não preenche a anotação. O modo sem objetos não exige toque: aceite os modos habituais de comunicação. Nas oito faixas antes de 2 anos, as figuras e animações são apenas instruções para a equipe; a criança não precisa ver a tela.

O registro é descritivo e identificado como `Modo tablet`. Não há pontuação, ponto de corte ou equivalência com exame presencial. Ficam não avaliados os componentes que exigem contato, instrumentos, resistência, objetos, ou a execução da ação no ambiente real (por exemplo encaixe, pega de lápis e marcha). Se houver falta de oportunidade ou recusa, registre isso sem gerar erro ou observação inventada. A distinção entre observação funcional e instrumento padronizado é coerente com o [Practice Portal da ASHA sobre teleprática](https://www.asha.org/practice-portal/professional-issues/telepractice/); a referência não valida os itens desta proposta.

## Verificação
- `npm run check`.
- `node --import tsx --test tests/unit/exam-tablet.test.ts tests/unit/exam-resource-coverage.test.ts tests/unit/exam-synthetic-cases.test.ts tests/unit/exame-via-assistente-policy.test.ts`.
- `node --test tests/unit/exam-simple-flow.test.mjs tests/unit/assistant-quick-start.test.mjs`.
- `node --import tsx tests/e2e/exam-tablet.mjs` (build autenticado e navegador com serviço local sintético).
- `node tests/e2e/exame-via-assistente.mjs` (regressão do modo presencial e dos papéis).
- Rollback: reverter o commit desta mudança; nenhum D1, SGDB, workflow de deploy ou artefato gerado faz parte do diff.

## Observação motora opcional, por faixa
Em **Só tablet**, o painel não acrescenta manobras nem gera registros. Ele sugere à equipe o que descrever em cada faixa, aproveitando a observação espontânea ou o movimento livre que já ocorreu. Nos primeiros 24 meses, apenas a equipe vê as figuras. Em idade escolar ou adolescência, o painel distingue ação realizada, narrada ou operada por outra pessoa. Registre contexto, lado realmente visível e apoio utilizado. Dor, desconforto ou recusa encerram a proposta. Não medir força, tônus, reflexos ou amplitude; não solicitar resistência, mobilização ou teste de equilíbrio. A referência da [American Academy of Neurology](https://www.aan.com/siteassets/home-page/tools-and-resources/practicing-neurologist--administrators/telehealth/20-telemedicine-and-covid19-v103.pdf#page=6) distingue manobras motoras indiretas de componentes limitados remotamente; não valida as atividades deste app.

## Publicação
`BLOCKED_EXTERNAL_GITHUB_WRITE`: o remoto público permite leitura, mas a tentativa de push simulado HTTPS exige autenticação que não está configurada neste ambiente. Não houve push, PR, merge nem deploy desta entrega. Com uma sessão Git autorizada no repositório, aplicar o pacote na main atualizada em uma branch isolada, abrir PR somente do Exame via Assistente, exigir os checks obrigatórios e verificar Cloudflare Pages (canônico) e Vercel (espelho) no SHA integrado. Não usar push direto na main nem contornar bloqueios de CI. Nenhuma migração é necessária.

## Guia neurológico rápido
As 17 faixas receberam cinco domínios opcionais de referência para a equipe. Tônus e cutâneo-plantar ficam explicitamente **não examinados no tablet**; não se solicita manobra. Força é apenas informação indireta sobre movimento espontâneo/voluntário e apoio. Equilíbrio se limita a observar postura e ajustes espontâneos. Pares cranianos se limitam a reconhecer pistas em olhar, mímica, voz ou articulação em situações apropriadas, sem conclusão por par ou exame completo. Não incluir provas de marcha provocada, força resistida, retirada de apoios, luz sobre o olho nem deglutição. A lista não pontua nem altera a anotação; abrir ou fechar não é uma oportunidade avaliada. Em menores de 2 anos, a tela fica com a equipe. Para fundamentação dos limites, veja [AAN, exame remoto](https://www.aan.com/siteassets/home-page/tools-and-resources/practicing-neurologist--administrators/telehealth/20200326-telemedicine-and-covid-19-final.pdf#page=15).

## Verificações de publicação

As suítes do patch integram o gate existente de Exame via Assistente. O smoke
autenticado pós-Cloudflare usa a conta técnica já configurada, sem escrita,
e valida o modo Só tablet, dois cartões da amostra, os dois limites marcados
como não examinados e o retorno ao Roteiro presencial. O smoke confere o SHA
publicado antes e depois, bloqueia APIs clínicas durante a prova da aba e
não registra ou lê prontuários. A prova pós-deploy não substitui os testes
locais nas 17 faixas nem validação clínica.

## Reconciliação no PR #1527

O patch consolidado substitui a entrada antiga por botão. A prancha compartilhada
captura as coordenadas ainda no manipulador de toque, antes de atualizar o
estado. O teste traz do #1527 a regressão de dois toques na mesma tarefa,
primeiro toque real, preservação de traços ao girar a janela, desfazer e limpar.
Desfazer é oferecido na prancha do tablet sem alterar o fluxo presencial.
