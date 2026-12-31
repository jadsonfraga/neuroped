// Fonte única das páginas públicas indexáveis do NeuroPed.
//
// Cada entrada vira uma "casca" estática no build (scripts/seo/
// gen-public-shells.mjs): um HTML próprio por rota, com título, descrição,
// canonical e texto legível da página, que abre o app já na rota certa
// (o roteamento do app é por hash). É isso que permite ao Google encontrar
// cada página pública individualmente, e não só a página inicial.
//
// REGRAS desta lista (conferidas por tests/unit/seo-public-pages.test.mjs):
// - Só rotas da allowlist pública (client/src/lib/publicRoutes.ts) com
//   conteúdo institucional ou para famílias. Nada de autenticação, token,
//   área clínica ou fluxo transacional (ex.: /agendar e /marcacao ficam
//   fora: o contato é mediado pela recepção, sem vitrine de agendamento).
// - Nunca anunciar serviço que a clínica não oferece; em especial, nada de
//   exame complementar como serviço. Nunca citar ferramenta abandonada.
// - Título, descrição e texto em pt-BR, fiéis ao que a página realmente é.

export const SITE_ORIGIN = "https://neuroped.pages.dev";

export const PUBLIC_PAGES = [
  {
    path: "/especialidades",
    title: "Especialidades · NeuroPed",
    description:
      "TEA, TDAH, epilepsia, desenvolvimento infantil e sono: conheça as especialidades da NeuroPed SDG, em Petrolina/PE, com o neuropediatra Dr. Jadson Fraga.",
    heading: "Especialidades da NeuroPed SDG",
    intro:
      "A NeuroPed SDG é a clínica de neuropediatria do Dr. Jadson Fraga Araújo Júnior (CRM-PE 25227 · RQE 17756), em Petrolina/PE. O cuidado é individualizado, com escuta da família e decisões clínicas responsáveis. Para informações, fale com a recepção pelo WhatsApp (87) 9 9109-7371: todo contato é mediado pela recepção.",
    bullets: [
      "TEA — Transtorno do Espectro Autista: avaliação cuidadosa e acompanhamento individualizado do desenvolvimento, da comunicação e da autonomia.",
      "TDAH — atenção, impulsividade e hiperatividade, com plano construído junto com a família e a escola.",
      "Epilepsia — diagnóstico e acompanhamento clínico de crises e episódios paroxísticos, com orientação à família.",
      "Desenvolvimento infantil — marcos e trajetória funcional em cada etapa da infância e da adolescência.",
      "Sono — o sono na infância e na adolescência e sua relação com aprendizagem e comportamento.",
    ],
  },
  {
    path: "/sobre",
    title: "Sobre o Dr. Jadson Fraga · NeuroPed",
    description:
      "Conheça o Dr. Jadson Fraga Araújo Júnior, neuropediatra em Petrolina/PE (CRM-PE 25227 · RQE 17756), e a proposta de cuidado da NeuroPed SDG.",
    heading: "Dr. Jadson Fraga — Neurologia Infantil",
    intro:
      "Médico neuropediatra em Petrolina/PE, o Dr. Jadson Fraga Araújo Júnior dedica-se ao desenvolvimento infantil, à aprendizagem e ao acompanhamento de crianças e adolescentes, com a família participando de cada passo do cuidado.",
    bullets: [
      "NeuroPed SDG — Rua Raimundo Lacerda, 001, São José, Petrolina/PE, CEP 56302-470.",
      "Contato sempre pela recepção: WhatsApp (87) 9 9109-7371.",
      "Instagram: @drjadsonfraganeuroped.",
    ],
  },
  {
    path: "/sobre-neuroped",
    title: "Sobre o NeuroPed · NeuroPed",
    description:
      "O NeuroPed é um projeto autoral do Dr. Jadson Fraga: educação em neuropediatria, apoio a famílias e profissionais, com privacidade e dados protegidos.",
    heading: "Um projeto autoral em neuropediatria",
    intro:
      "O NeuroPed reúne ciência, criatividade e experiência clínica em um espaço educativo para profissionais e famílias. Os conteúdos e ferramentas foram criados para apoiar o cuidado — nunca para substituir a avaliação médica de cada criança.",
    bullets: [
      "Conteúdo educativo para famílias, em linguagem acessível.",
      "Ferramentas de apoio para profissionais de saúde e de educação.",
      "Dados sensíveis protegidos e nunca expostos publicamente.",
    ],
  },
  {
    path: "/servicos-clinica",
    title: "Serviços da clínica · NeuroPed",
    description:
      "Serviços da NeuroPed SDG: avaliação do neurodesenvolvimento, linguagem e aprendizagem, altas habilidades e orientação às famílias, em Petrolina/PE.",
    heading: "Serviços da clínica",
    intro:
      "Cada criança é avaliada no seu contexto — história clínica, família, escola e exame neuropediátrico — para que a conduta faça sentido na vida real dela. Tecnologia só faz sentido quando ajuda a compreender melhor cada criança e cada família.",
    bullets: [
      "Neurodesenvolvimento — avaliação do desenvolvimento, da aprendizagem e da funcionalidade em cada etapa da infância e da adolescência.",
      "Crises e episódios paroxísticos — avaliação e acompanhamento clínico, com orientação à família.",
      "Linguagem e aprendizagem — sinais de linguagem, leitura, escrita e desempenho escolar interpretados no contexto da criança.",
      "Altas habilidades — reconhecimento de potencialidades e necessidades específicas, sem rótulos apressados.",
      "Orientação às famílias — conduta explicada em linguagem clara, com próximos passos combinados com a família.",
    ],
  },
  {
    path: "/portal-familia",
    title: "Portal da família · NeuroPed",
    description:
      "O Portal da Família é o espaço das famílias no NeuroPed: atividades, novidades em neuropediatria e orientações para acompanhar o desenvolvimento.",
    heading: "Portal da Família",
    intro:
      "Um espaço feito para quem cuida: atividades para fazer em casa, novidades explicadas em linguagem simples e caminhos de acompanhamento pensados para a rotina da família, no ritmo de cada criança.",
  },
  {
    path: "/familia",
    title: "Para as famílias · NeuroPed",
    description:
      "Guias práticos para famílias: marcos do desenvolvimento, glossário sem jargão e comunicação alternativa para apoiar a criança em casa.",
    heading: "Para as famílias",
    intro:
      "Guias práticos por tema, em linguagem simples, para entender o desenvolvimento da criança e saber como apoiar em casa, um passo de cada vez.",
    bullets: [
      "Marcos do desenvolvimento — o que esperar em cada idade.",
      "Glossário — termos da neuropediatria explicados sem jargão.",
      "Comunicação alternativa — apoio à fala e à comunicação da criança.",
    ],
  },
  {
    path: "/brincando-e-aprendendo",
    title: "Brincando e Aprendendo · NeuroPed",
    description:
      "Brincando e Aprendendo: atividades lúdicas e educativas para crianças, feitas para explorar, brincar e se movimentar com segurança.",
    heading: "Brincando e Aprendendo",
    intro:
      "Um espaço de brincadeiras e descobertas para as crianças: jogos e atividades educativas pensados para diferentes idades, sem pressa, sem competição e sem coleta de dados da criança.",
  },
  {
    path: "/missao-saude",
    title: "Missão Saúde · NeuroPed",
    description:
      "Missão Saúde: um percurso educativo em estações para a família brincar, explorar e se movimentar com segurança, dentro e fora de casa.",
    heading: "Missão Saúde",
    intro:
      "A Missão Saúde convida a família a pequenas missões de movimento e brincadeira: escolha uma ideia simples para uma pausa ativa, explore o ambiente e se movimente com segurança.",
  },
  {
    path: "/novidades-neuropediatria",
    title: "Novidades em Neuropediatria · NeuroPed",
    description:
      "Novidades em Neuropediatria: estudos recentes da literatura científica, traduzidos e explicados em linguagem acessível para famílias e profissionais.",
    heading: "Novidades em Neuropediatria",
    intro:
      "Seleção de estudos recentes de neuropediatria e desenvolvimento infantil, sempre com a referência da fonte original e tradução pensada para a leitura de famílias e profissionais.",
  },
  {
    path: "/orientacao-parental",
    title: "Orientação parental · NeuroPed",
    description:
      "Orientação parental no NeuroPed: rotina previsível, tarefas em passos pequenos e reforço positivo — orientações práticas para o dia a dia com a criança.",
    heading: "Orientação parental",
    intro:
      "Orientações práticas para mães, pais e cuidadores: previsibilidade na rotina, tarefas divididas em passos pequenos e reforço positivo na hora certa fazem diferença no dia a dia da criança.",
    bullets: [
      "Rotina fixa — café, escola, almoço, tarefa, banho, jantar e dormir em horários previsíveis.",
      "Tarefas em passos pequenos, um pedido de cada vez.",
      "Reforço positivo logo depois do acerto, nomeando o esforço da criança.",
    ],
  },
  {
    path: "/marcos-desenvolvimento",
    title: "Marcos do desenvolvimento · NeuroPed",
    description:
      "Marcos do desenvolvimento infantil: o que esperar em cada idade, do primeiro ano à adolescência, com base em referências como OMS e CDC.",
    heading: "Marcos do Desenvolvimento",
    intro:
      "Os marcos mostram habilidades que a maioria das crianças alcança em cada idade — sustentar a cabeça, abrir e fechar as mãos, levantar a cabeça quando de bruços. Cada criança tem o seu ritmo; sinais de atraso merecem conversa com o pediatra ou com o neuropediatra.",
  },
  {
    path: "/glossario",
    title: "Glossário · NeuroPed",
    description:
      "Glossário de neuropediatria em linguagem acessível: TEA, TDAH, marcos do desenvolvimento e outros termos explicados sem jargão.",
    heading: "Glossário",
    intro:
      "Termos da neuropediatria explicados sem jargão, para a família entender melhor o que ouve na consulta e nos relatórios — e perguntar com mais segurança.",
  },
  {
    path: "/caa",
    title: "Comunicação alternativa (CAA) · NeuroPed",
    description:
      "Comunicação alternativa e ampliada (CAA) no NeuroPed: pranchas e apoios visuais para ajudar a criança a se comunicar no seu ritmo.",
    heading: "Comunicação alternativa — Vou Falar",
    intro:
      "A comunicação alternativa apoia crianças que ainda não falam ou que estão desenvolvendo a fala: figuras e pranchas ajudam a pedir, a escolher e a participar. A comunicação vem antes da palavra.",
  },
  {
    path: "/qualidade",
    title: "Qualidade e segurança · NeuroPed",
    description:
      "Qualidade e segurança no NeuroPed: dados sensíveis protegidos, funcionamento offline, acessibilidade e fontes identificadas.",
    heading: "Qualidade e segurança",
    intro:
      "Prontuário, documentos e dados identificáveis nunca são expostos publicamente. O NeuroPed funciona offline para conteúdos locais, instala como aplicativo e se adapta a celular, tablet e computador.",
    bullets: [
      "Dados sensíveis protegidos por desenho, não por promessa.",
      "Instrumentos de terceiros remetem à fonte oficial e não reproduzem itens protegidos.",
      "Triagens autorais são identificadas como não normatizadas.",
    ],
  },
  {
    path: "/ajuda",
    title: "Ajuda · NeuroPed",
    description:
      "Ajuda do NeuroPed: como encontrar conteúdos e ferramentas, entender resultados e usar as áreas de famílias e de profissionais.",
    heading: "Ajuda",
    intro:
      "Como usar o NeuroPed: encontre conteúdos pela queixa ou pela idade, abra as ferramentas indicadas para cada situação e entenda o que cada área oferece a famílias e a profissionais.",
  },
  {
    path: "/acessibilidade",
    title: "Acessibilidade · NeuroPed",
    description:
      "Declaração de acessibilidade do NeuroPed: compromisso WCAG 2.2 AA, estrutura semântica, navegação por teclado e foco visível.",
    heading: "Acessibilidade",
    intro:
      "O NeuroPed busca ser utilizável por todas as famílias: estrutura semântica em HTML5, contraste cuidado, foco visível e navegação completa por teclado, seguindo o compromisso WCAG 2.2 AA.",
  },
  {
    path: "/privacidade",
    title: "Política de privacidade · NeuroPed",
    description:
      "Política de privacidade do NeuroPed: como os dados de famílias e profissionais são tratados e protegidos, e quais são os seus direitos.",
    heading: "Política de privacidade",
    intro:
      "Esta página resume, em linguagem clara, como o NeuroPed trata dados pessoais: o que é coletado, para quê, como é protegido e quais direitos cada pessoa pode exercer a qualquer momento.",
  },
  {
    path: "/termos",
    title: "Termos de uso e aviso legal · NeuroPed",
    description:
      "Termos de uso e aviso legal do NeuroPed: conteúdo educativo, que não substitui o profissional de saúde, e limites de uso da plataforma.",
    heading: "Termos de Uso e Aviso Legal",
    intro:
      "O conteúdo do NeuroPed é educativo e de apoio: ele não substitui a avaliação do profissional de saúde que acompanha a criança. Estes termos explicam os limites e as responsabilidades de uso da plataforma.",
  },
  {
    path: "/exclusao-de-conta",
    title: "Excluir minha conta · NeuroPed",
    description:
      "Como solicitar a exclusão da sua conta e dos seus dados no NeuroPed, com acompanhamento do andamento do pedido.",
    heading: "Excluir minha conta",
    intro:
      "Quem tem conta no NeuroPed pode solicitar a exclusão da conta e dos dados associados. A solicitação é registrada, passa por conferência e é processada com resposta ao solicitante em cada etapa.",
  },
];
