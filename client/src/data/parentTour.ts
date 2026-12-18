/**
 * Tour guiada do Espaço das Famílias ("Conheça o NeuroPed").
 *
 * Público: pais e responsáveis — linguagem simples, sem jargão clínico.
 * Os 6 passos espelham, na mesma ordem, a série de vídeos aprovada
 * "App NeuroPed para pais" (2026-12-12): app completo, desenvolvimento
 * por faixa, escalas/questionários, documentos/orientações,
 * acompanhamento/evolução e como acessar. Os vídeos da série vivem fora
 * do app (e-mail/WhatsApp/Instagram); aqui cada passo ganha uma cena
 * animada leve no mesmo espírito das cenas que o app já usa.
 *
 * Travas permanentes desta tour:
 * - agendamento é só com a recepção, pelo WhatsApp — o app não reserva
 *   horário (a área pública é contato/lista de espera);
 * - escala respondida em casa não gera resultado: quem interpreta é o
 *   médico, junto da família, na consulta;
 * - serviços encerrados da clínica nunca são citados nem oferecidos.
 */

export const PARENT_TOUR_DONE_KEY = "np_tour_pais_v1_done";

export type ParentTourScene =
  | "welcome"
  | "growth"
  | "checklist"
  | "documents"
  | "chart"
  | "chat";

export interface ParentTourStep {
  id: string;
  scene: ParentTourScene;
  title: string;
  benefit: string;
  href: string;
  cta: string;
}

export const PARENT_TOUR_STEPS: ParentTourStep[] = [
  {
    id: "boas-vindas",
    scene: "welcome",
    title: "Bem-vindo ao NeuroPed!",
    benefit:
      "Aqui a sua família encontra, num só lugar, tudo para acompanhar o desenvolvimento da sua criança — com calma e sem complicação.",
    href: "/familia",
    cta: "Ver o Espaço das Famílias",
  },
  {
    id: "faixas",
    scene: "growth",
    title: "Cada idade, um olhar",
    benefit:
      "Veja o que é esperado em cada fase — dos primeiros meses à adolescência — e o que vale observar, sem pressa e sem comparação com outras crianças.",
    href: "/marcos-desenvolvimento",
    cta: "Ver os marcos por idade",
  },
  {
    id: "escalas-casa",
    scene: "checklist",
    title: "Questionários sem sair de casa",
    benefit:
      "Quando o médico pedir, você responde às escalas com calma, aí da sua casa. As respostas vão para a consulta — quem interpreta é o médico, junto com você.",
    href: "/portal-familia",
    cta: "Conhecer o Portal da Família",
  },
  {
    id: "documentos",
    scene: "documents",
    title: "Documentos sempre à mão",
    benefit:
      "Orientações e documentos liberados pelo médico ficam organizados e protegidos: só a sua família acessa, pelo link seguro da clínica.",
    href: "/portal-familia",
    cta: "Ver como funciona o acesso",
  },
  {
    id: "evolucao",
    scene: "chart",
    title: "A evolução, passo a passo",
    benefit:
      "Entre uma consulta e outra, acompanhe orientações, novidades e os próximos passos do cuidado. Este espaço não substitui a consulta — ele ajuda você a chegar nela mais preparado.",
    href: "/orientacao-parental",
    cta: "Ver as orientações para pais",
  },
  {
    id: "recepcao",
    scene: "chat",
    title: "Falar com a clínica é simples",
    benefit:
      "Para marcar, remarcar ou tirar dúvidas, chame a recepção no WhatsApp (87) 9 9109-7371. É a recepção quem agenda — aqui pelo app a gente só se conhece melhor.",
    href: "/portal-familia",
    cta: "Ver os canais da clínica",
  },
];

function storageAvailable(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

export function hasSeenParentTour(): boolean {
  if (!storageAvailable()) return true;
  try {
    return window.localStorage.getItem(PARENT_TOUR_DONE_KEY) === "1";
  } catch {
    return true;
  }
}

export function markParentTourSeen(): void {
  if (!storageAvailable()) return;
  try {
    window.localStorage.setItem(PARENT_TOUR_DONE_KEY, "1");
  } catch {
    // Sem armazenamento, a tour apenas não insiste — nunca trava a página.
  }
}
