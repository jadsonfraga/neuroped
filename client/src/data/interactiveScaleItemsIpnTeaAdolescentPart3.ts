import type { ScaleItem } from "@/components/GenericScale";

export const ipnTeaAdolescentDomainsPart3: Array<{
  name: string;
  items: ScaleItem[];
}> = [
  {
    name: "E. Amizades, vulnerabilidade e segurança",
    items: [
      {
        text: "Quero ter amigos, mas não sei como transformar colegas em amizades próximas.",
        example: "Considere iniciar, manter contato e reparar conflitos.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Às vezes não percebo quando alguém está me usando, enganando ou provocando.",
        example: "Explorar segurança digital e presencial.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Posso concordar com algo para evitar conflito, mesmo estando desconfortável.",
        example: "Avaliar limites, consentimento e assertividade.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Já fui excluído, humilhado ou perseguido e tive dificuldade para pedir ajuda.",
        example: "Exige avaliação do ambiente e proteção.",
      },
      {
        text: "Tenho dificuldade para perceber interesse romântico, flerte ou intenção sexual.",
        example: "Abordar com linguagem adequada e foco em consentimento.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Posso compartilhar informações pessoais demais ou confiar rápido.",
        example: "Inclua senhas, fotos, localização e segredos.",
      },
      {
        text: "Conflitos pequenos podem parecer o fim da amizade ou prova de rejeição.",
        example: "Explorar pensamento tudo-ou-nada e ansiedade.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — É difícil dizer “não”, bloquear alguém ou sair de uma situação social.",
        example: "Ensino explícito de segurança pode ser necessário.",
      },
      {
        text: "Prefiro relações on-line porque tenho mais tempo para entender e responder.",
        example: "Avaliar benefícios e riscos sem demonizar o meio.",
      },
      {
        text: "Sinto-me sozinho mesmo quando estou perto de outras pessoas.",
        example: "Explorar pertencimento, depressão e qualidade do vínculo.",
      },
    ],
  },
  {
    name: "F. Saúde mental, estudo e prioridades",
    items: [
      {
        text: "A ansiedade atrapalha escola, sono, alimentação, saídas ou comunicação.",
        example: "Descreva frequência, gatilhos e evitação.",
      },
      {
        text: "Tenho crises de medo, sintomas físicos ou necessidade constante de confirmação.",
        example: "Explorar pânico, ansiedade e TOC.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Meu humor piorou, perdi interesse ou sinto pouca esperança.",
        example: "Registrar duração e prejuízo.",
      },
      {
        text: "⚠️ ALERTA SENTINELA — Já pensei que seria melhor não existir, desaparecer ou morrer.",
        example: "Procure ajuda imediata e avaliação de segurança.",
        sentinel: {
          positiveOptionIndexes: [1, 2, 3],
          label: "Ideação suicida",
          riskType: "self_harm",
        },
      },
      {
        text: "⚠️ ALERTA SENTINELA — Já me machuquei de propósito ou pensei em me machucar.",
        example:
          "Não ficar sozinho em situação de risco; acionar rede de cuidado.",
        sentinel: { positiveOptionIndexes: [1, 2, 3], label: "Autolesão", riskType: "self_harm" },
      },
      {
        text: "Faltas, recusa escolar ou queda de rendimento aumentaram.",
        example: "Explorar burnout, bullying, sono, depressão e demandas.",
      },
      {
        text: "Tenho dificuldade para organizar materiais, prazos, trabalhos e autocuidado.",
        example: "Avaliar função executiva e suporte externo.",
      },
      {
        text: "Gostaria de ter adaptações, mas não sei quais seriam justas ou úteis.",
        example: "Priorizar acesso, participação, autonomia e dignidade.",
      },
      {
        text: "Há coisas que faço muito bem e que os adultos parecem não perceber.",
        example: "Registre forças, interesses e contribuições.",
      },
      {
        text: "Qual é a sua prioridade concreta para os próximos três meses?",
        example:
          "Descreva uma mudança específica, escolhida por você e que possa ser acompanhada.",
        responseType: "text",
        placeholder:
          "Ex.: conseguir pedir uma pausa quando eu estiver sobrecarregado.",
        maxLength: 600,
      },
    ],
  },
];
