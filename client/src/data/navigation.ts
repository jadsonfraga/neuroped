import { GUIDED_ACTIVITY_ROUTE, guidedActivities, guidedActivityHref, supplementaryActivities } from "@/features/atividades-guiadas/manifest";
import type { LucideIcon } from "lucide-react";
import { LEGACY_DIRECT_TEST_REDIRECTS } from "@/data/legacyInstrumentRoutes";
import {
  Accessibility,
  Activity,
  Baby,
  Gamepad2,
  Star,
  BookOpen,
  Brain,
  BrainCog,
  Calculator,
  Calendar,
  ClipboardCheck,
  ClipboardList,
  FileText,
  Filter,
  Hash,
  HeartPulse,
  HelpCircle,
  Images,
  Home,
  KeyRound,
  LineChart,
  ListChecks,
  MessageCircle,
  Moon,
  Newspaper,
  PenLine,
  Pill,
  Ruler,
  Scale,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Tablet,
  Target,
  Thermometer,
  Users,
  Waves,
} from "lucide-react";
import { visibleInAndroidApp } from "@/lib/androidApp";

export type NavTone = "golden" | "connection" | "priority";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  tone?: NavTone;
  description?: string;
  /** Nomes antigos e sinônimos: não aparecem no menu, mas a busca (palette e Home) os encontra. */
  aliases?: string[];
  /**
   * Fora do menu lateral e dos destaques, mas a rota continua abrindo por link
   * direto e sendo reconhecida (cabeçalho, seção, busca de rota). Usado para
   * edições repetidas que não precisam ocupar o menu.
   */
  menuHidden?: boolean;
  /**
   * Destaque vermelho de atalho clínico: no bloco "Atalhos clínicos" o item
   * vira cartão-herói (np-side-hero), o mesmo tratamento do Super NeuroPad
   * Game. O primeiro atalho clínico é sempre herói; esta flag soma outros.
   */
  hero?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

export interface NavigationMatch {
  section: NavSection;
  item: NavItem;
}

const superNeuroPadNavigation: NavItem = {
  href: "/super-neuropad-game",
  label: "Super NeuroPad Game",
  icon: Gamepad2,
  tone: "priority",
  description: "Pré-consulta integrada · 6 mundos · 2 a 17 anos · até 20 min · PDF",
};

const superNeuroPadNaoVerbalNavigation: NavItem = {
  href: "/super-neuropad-nao-verbal",
  label: "SuperNeuroPad Não Verbal",
  icon: Gamepad2,
  tone: "priority",
  description: "Tocar em figuras · 2 a 6 anos · sem fala · até 12 desafios",
};

const arenaNavigation: NavItem = {
  href: "/neuropad-arena",
  label: "Arena · NeuroPad",
  icon: Star,
  tone: "priority",
  description: "Cinco brincadeiras curtas · 5 a 11 anos · leitura da rodada no aparelho",
};

const dyslexiaRiskNavigation: NavItem = {
  href: "/dyslexia-risk",
  label: "Dyslexia Risk · Jogo 5–18",
  icon: BookOpen,
  tone: "priority",
  hero: true,
  description: "Jogo: ditado, leitura e aritmética · 5 a 18 anos · até 15 min · PDF · ICED-8 incluso",
};

const amandaNavigation: NavItem = {
  href: "/amanda", label: "Amanda · Observação por idade", icon: ClipboardList, tone: "priority",
  description: "Roteiro de observação por faixa etária · aplicação com assistente · sem escore",
  aliases: ["Amanda", "Amanda 60", "Circuito Amanda 60", "Amanda 60 · Circuito de observação"],
};

const superpowersNavigation: NavItem = {
  href: "/superpowers", label: "Superpowers", icon: Sparkles, tone: "priority",
  description: "Dez roteiros observacionais em abas · sem escore",
};

const direct5Navigation: NavItem = {
  href: "/direct5",
  label: "DIRECT-5 · Estações digitais",
  icon: Target,
  tone: "priority",
  description: "2 a 5 anos · 5 estações · avaliação direta guiada",
};

const obs10Navigation: NavItem = {
  href: "/avaliacao-pre-consulta-faixa-etaria",
  label: "OBS-10 · Pré-Consulta",
  icon: Baby,
  tone: "priority",
  description: "Observação guiada · 13 faixas etárias · guia da assistente",
};

const observaTeaNavigation: NavItem = {
  href: "/observa-tea-2a6",
  label: "OBSERVA-TEA-2A6",
  icon: Target,
  tone: "priority",
  description: "Trilha TEA · 2 a 6 anos · 8 estações lúdicas, sem escore",
};

/**
 * Roteiros Superpowers em destaque e em triagem: uma entrada por aba, com a mesma prioridade
 * de OBSERVA-TEA-2A6. Os nomes batem com shared/superpowers/catalog.ts;
 * tests/unit/superpowers-tools.test.ts confere.
 */
const superpowersToolNavigation: NavItem[] = [
  { href: "/superpowers-trilha-6-12-ed1", label: "Trilha 6–12 · Edição 1 · Superpowers", icon: Sparkles, tone: "priority", description: "Trilha de observação · 6 a 12 anos · sem escore" },
  { href: "/superpowers-trilha-6-12-ed2", label: "Trilha 6–12 · Edição 2 · Superpowers", icon: Sparkles, tone: "priority", description: "Trilha de observação · 6 a 12 anos · sem escore", menuHidden: true },
  { href: "/superpowers-trilha-6-12-ed3", label: "Trilha 6–12 · Edição 3 · Superpowers", icon: Sparkles, tone: "priority", description: "Trilha de observação · 6 a 12 anos · sem escore", menuHidden: true },
  { href: "/superpowers-trilha-6-12-ed4", label: "Trilha 6–12 · Edição 4 · Superpowers", icon: Sparkles, tone: "priority", description: "Trilha de observação · 6 a 12 anos · sem escore", menuHidden: true },
  { href: "/superpowers-trilha-6-12-ed5", label: "Trilha 6–12 · Edição 5 · Superpowers", icon: Sparkles, tone: "priority", description: "Trilha de observação · 6 a 12 anos · sem escore", menuHidden: true },
  { href: "/superpowers-circuito-visual-2-6", label: "Circuito Visual 2–6 · Superpowers", icon: Sparkles, tone: "priority", description: "Circuito visual · 2 a 6 anos · sem escore" },
  { href: "/superpowers-circuito-habilidades-2-6", label: "Circuito de Habilidades 2–6 · Superpowers", icon: Sparkles, tone: "priority", description: "Circuito de habilidades · 2 a 6 anos · sem escore" },
  { href: "/superpowers-circuito-habilidades-6-13", label: "Circuito de Habilidades 6–13 · Superpowers", icon: Sparkles, tone: "priority", description: "Circuito de habilidades · 6 a 13 anos · sem escore" },
  { href: "/superpowers-oficina-descobertas-2-6", label: "Oficina de Descobertas 2–6 · Superpowers", icon: Sparkles, tone: "priority", description: "Oficina de descobertas · 2 a 6 anos · sem escore" },
  { href: "/superpowers-oficina-descobertas-6-17", label: "Oficina de Descobertas 6–17 · Superpowers", icon: Sparkles, tone: "priority", description: "Oficina de descobertas · 6 a 17 anos · sem escore" },
];

/**
 * Sonda Dez e OBS-10 abrem o bloco clínico; a rotina de atendimento vem a
 * seguir. Conexões usam um grupo compacto separado, independente da cor.
 */
export const featuredNavigation: NavItem[] = [
  superNeuroPadNavigation,
  {
    href: "/testes-diretos",
    label: "Sonda Dez · Avaliação Direta",
    icon: Sparkles,
    tone: "priority",
    description: "Avaliação direta pré-consulta · 10 min",
  },
  obs10Navigation,
  observaTeaNavigation,
  ...superpowersToolNavigation,
  {
    href: "/testes-reconhecimento",
    label: "Reconhecimento Visual",
    icon: Images,
    tone: "priority",
    description: "Figuras por idade · reconhecer, nomear e parear",
  },
  {
    href: "/testes-cognitivos",
    label: "Testes cognitivos por faixa etária",
    icon: Brain,
    tone: "priority",
    description: "Aventura em 4 mundos · visual, leitura, escrita e aritmética",
  },
  {
    href: "/pacientes",
    label: "Prontuários",
    icon: Users,
    tone: "priority",
    description: "Abrir prontuário longitudinal",
    aliases: ["Pacientes", "Pacientes / Prontuário", "Prontuário"],
  },
  {
    href: "/agenda",
    label: "Agenda da clínica",
    icon: Calendar,
    tone: "priority",
    description: "Consultas e organização do atendimento",
    aliases: ["Agenda & Gestão", "Agenda"],
  },
  {
    href: "/laudo-neuroped",
    label: "Editor de laudos",
    icon: FileText,
    tone: "priority",
    description: "Editar laudos · rascunho, revisão e emissão são passos distintos",
    aliases: ["Laudos"],
  },
  {
    href: "/receita-c1",
    label: "Receita C1",
    icon: Pill,
    tone: "priority",
    description: "Receita de Controle Especial · Lista C1",
  },
  amandaNavigation,
  direct5Navigation,
  {
    href: "/receita-a1", label: "Receita A1", icon: Pill, tone: "priority",
    description: "Notificação física A · número fornecido pela VISA",
  },
  {
    href: "/receita-b1", label: "Receita B1", icon: Pill, tone: "priority",
    description: "Notificação física B · número fornecido pela VISA",
  },
  { href: "/avaliar-direto", label: "Escolher atividade por idade", icon: Target, tone: "priority", description: "Atividade avulsa por idade, objetivo e forma de resposta", aliases: ["Avaliar direto"] },
  { href: "/eon-digital", label: "EON Digital · Tablet único", icon: Gamepad2, tone: "priority", description: "32 missões mediadas · 2–5 anos · registro observacional" },
  {
    href: "/renderizador",
    label: "PANT Studio · Gerar PDF",
    icon: FileText,
    tone: "priority",
    description: "Markdown para PDF · revise o texto antes de gerar",
    aliases: ["Renderizador", "PANT Studio"],
  },
  arenaNavigation,
  {
    href: "/por-faixa-etaria",
    label: "Leitura e ditado",
    icon: PenLine,
    tone: "priority",
    description: "Ditado e leitura · 5–19 anos · acertos e erros em detalhe",
    aliases: ["Por faixa etária"],
  },
  dyslexiaRiskNavigation,
  {
    href: "/filtro",
    label: "Filtro de Escalas",
    icon: Filter,
    tone: "priority",
    description: "Escolha por idade e queixa",
  },
  {
    href: "/escuta-clinica",
    label: "Escuta Clínica",
    icon: Waves,
    tone: "priority",
    description: "Áudio e anamnese estruturada",
  },
  {
    href: "/medicamentos",
    label: "Medicamentos",
    icon: Pill,
    tone: "priority",
    description: "Acompanhamento farmacológico",
  },
  {
    href: "/calculadora-dose",
    label: "Calculadora de dose",
    icon: Calculator,
    tone: "priority",
    description: "Apoio ao cálculo clínico",
  },
  ...supplementaryActivities.map((item): NavItem => ({
    href: guidedActivityHref(item),
    label: `${item.title} · ${item.age}`,
    icon: Gamepad2,
    tone: "priority",
    description: item.mode ?? item.group,
  })),
  {
    href: "/marcacao",
    label: "Contato e lista de espera",
    icon: Calendar,
    tone: "connection",
    description: "Contato com a recepção · lista de espera · sem reserva de horário",
    aliases: ["Secretaria IA", "Marcação", "Lista de espera"],
  },
  // prettier-ignore — formato preservado pelo guard de integração do Conecta.
  { href: "/conecta", label: "NeuroPed Conecta", icon: Activity, tone: "connection", description: "Portais e conexões" },
];

export const SOCIAL_NAV_SECTION_TITLE = "COMUNICAÇÃO E INTERAÇÃO";

const baseNavSections: NavSection[] = [
  { title: "PRÉ-CONSULTA GUIADA", items: [superNeuroPadNavigation, arenaNavigation, superNeuroPadNaoVerbalNavigation, obs10Navigation] },
  {
    title: "",
    items: [{ href: "/", label: "Início", icon: Home }],
  },
  {
    title: SOCIAL_NAV_SECTION_TITLE,
    items: [
      { href: "/social-mind", label: "Social Mind", icon: Brain, tone: "priority", description: "Situações sociais · cognição social e comunicação" },
      { href: "/habilidades-sociais", label: "Habilidades Sociais", icon: Users, tone: "priority", description: "Roteiro de interação · 17 faixas etárias" },
      { href: "/pragmatica", label: "Pragmática", icon: MessageCircle, tone: "priority", description: "Uso da comunicação no contexto" },
      { href: "/expressoes-idiomaticas", label: "Expressões idiomáticas", icon: MessageCircle, tone: "priority", description: "Linguagem figurada por faixa etária" },
    ],
  },
  {
    title: "ATENDIMENTO",
    items: [
      { href: GUIDED_ACTIVITY_ROUTE, label: `Atividades guiadas · ${guidedActivities.length} abas`, icon: Gamepad2, tone: "priority", description: "Circuitos por idade, observação social e foco em ação" },
      amandaNavigation,
      superpowersNavigation,
      { href: "/exame-neurologico-mental", label: "Exame neurológico e mental", icon: Brain, description: "Roteiro de exame por faixa etária" },
      { href: "/exame-via-assistente", label: "Exame via assistente", icon: ClipboardCheck, description: "Guia observacional temporário" },
      { href: "/avaliar-direto", label: "Escolher atividade por idade", icon: Target, tone: "priority", description: "Atividade avulsa por idade, objetivo e forma de resposta", aliases: ["Avaliar direto"] },
      { href: "/eon-digital", label: "EON Digital · Tablet único", icon: Gamepad2, tone: "priority", description: "32 missões mediadas · 2–5 anos · registro observacional" },
      { href: "/so-tablet", label: "Só tablet", icon: Tablet, tone: "priority", description: "34 atividades virtuais · 17 faixas" },
      { href: "/observacao-motora", label: "Observação Motora", icon: Activity, tone: "priority", description: "O que observar no movimento espontâneo" },
      { href: "/guia-neurologico", label: "Guia Neurológico", icon: BrainCog, tone: "priority", description: "O que pode e o que não pode ser observado no tablet" },
      { href: "/alfabeto", label: "Alfabeto", icon: BookOpen, description: "Reconhecimento de letras bastão e cursivas" },
      { href: "/numeros", label: "Números", icon: Hash, description: "Reconhecimento de números fora de ordem" },
      { href: "/pacientes", label: "Prontuários", icon: Users, tone: "priority", aliases: ["Pacientes", "Pacientes / Prontuário", "Prontuário"] },
      { href: "/agenda", label: "Agenda da clínica", icon: Calendar, tone: "priority", aliases: ["Agenda & Gestão", "Agenda"] },
      { href: "/laudo-neuroped", label: "Editor de laudos", icon: FileText, tone: "priority", aliases: ["Laudos"] },
      { href: "/renderizador", label: "PANT Studio · Gerar PDF", icon: FileText, tone: "priority", description: "Markdown para PDF · revise o texto antes de gerar", aliases: ["Renderizador", "PANT Studio"] },
      { href: "/laudo-um-clique", label: "Montar rascunho de laudo", icon: FileText, description: "Rascunho para revisão do médico · não é o PDF final", aliases: ["Laudo em um clique"] },
      { href: "/checagem-dose", label: "Checagem de dose (apoio)", icon: ShieldCheck },
      { href: "/receita-c1", label: "Receita C1", icon: Pill, tone: "priority" },
      { href: "/receita-a1", label: "Receita A1", icon: Pill, tone: "priority", description: "Notificação física A · Lista A1" },
      { href: "/receita-b1", label: "Receita B1", icon: Pill, tone: "priority", description: "Notificação física B · Lista B1" },
      { href: "/memoria-clinica", label: "Memória clínica", icon: BrainCog },
      { href: "/laudo-super", label: "Laudos SuperNeuroPed", icon: ShieldCheck },
    ],
  },
  {
    title: "CLÍNICA E ACOMPANHAMENTO",
    items: [
      { href: "/especialidades", label: "Especialidades", icon: Stethoscope, tone: "golden" },
      { href: "/neuroacompanhamento", label: "Acompanhamento", icon: Baby, description: "NeuroAcompanhamento · evolução ao longo do tempo", aliases: ["NeuroAcompanhamento"] },
      { href: "/diario-escola", label: "Diário escolar", icon: ClipboardList },
      { href: "/avaliacao-multiprofissional", label: "Avaliação multiprofissional", icon: ClipboardCheck },
      { href: "/neuropsicologia", label: "Neuropsicologia", icon: BrainCog },
      { href: "/servicos-clinica", label: "Serviços da Clínica", icon: Stethoscope, tone: "golden" },
    ],
  },
  {
    title: "TRIAGEM E FERRAMENTAS",
    items: [
      direct5Navigation,
      { href: "/filtro-escalas", label: "Triar sem cadastrar", icon: Filter, tone: "priority", description: "Escolher instrumentos sem gravar cadastro ou vincular paciente" },
      {
        href: "/testes-reconhecimento",
        label: "Teste de Reconhecimento Visual",
        icon: Images,
        tone: "priority",
        description: "Figuras e conceitos organizados por faixa etária",
      },
      {
        href: "/testes-cognitivos",
        label: "Testes cognitivos por faixa etária",
        icon: Brain,
        tone: "priority",
        description: "Visual, fala/leitura, letras/escrita e números · 1–19 anos",
      },
      {
        href: "/cognitiva",
        label: "NeuroPed COGNITIVA",
        icon: Brain,
        tone: "priority",
        description: "Bateria lúdica por idade · em revisão clínica · liga por clínica",
      },
      {
        href: "/por-faixa-etaria",
        label: "Leitura e ditado",
        icon: PenLine,
        tone: "priority",
        description: "Ditado e leitura por faixa etária · 5–19 anos · acertos e erros em detalhe",
        aliases: ["Por faixa etária"],
      },
      dyslexiaRiskNavigation,
      {
        href: "/testes-diretos",
        label: "Sonda Dez · Avaliação Direta",
        icon: Sparkles,
        tone: "priority",
        description: "Aplicação guiada em 10 minutos",
      },
      observaTeaNavigation,
      ...superpowersToolNavigation,
      { href: "/bateria-jadson", label: "Bateria Jadson", icon: ClipboardCheck },
      { href: "/fluxograma", label: "Fluxograma Clínico", icon: Target },
      { href: "/pac", label: "PAC", icon: Brain },
      { href: "/inventarios-auto", label: "Autoavaliação", icon: ClipboardList },
      { href: "/ahsd-tea", label: "AH/SD × TEA", icon: Sparkles },
      { href: "/psiquiatria", label: "Guia de saúde mental", icon: BrainCog },
      { href: "/caa", label: "CAA · Vou Falar", icon: MessageCircle, description: "Comunicação alternativa · recurso de comunicação, não é teste" },
    ],
  },
  {
    title: "ACOMPANHAMENTO CLÍNICO",
    items: [
      { href: "/medicamentos", label: "Medicamentos", icon: Pill, tone: "priority" },
      { href: "/calculadora-dose", label: "Calculadora de dose", icon: Calculator, tone: "priority" },
      { href: "/epilepsia", label: "Diário de epilepsia", icon: Activity },
      { href: "/cefaleia", label: "Calendário de cefaleia", icon: Calendar },
      { href: "/diario-sono", label: "Diário do sono", icon: Moon },
      { href: "/diario-alimentar", label: "Diário alimentar", icon: ClipboardList },
      { href: "/diario-aderencia", label: "Diário de aderência", icon: Pill },
      { href: "/diario-desregulacao", label: "Diário de desregulação", icon: Activity },
      { href: "/diario-dieta-sensorial", label: "Diário da dieta sensorial", icon: Waves },
      { href: "/farmacologia", label: "Farmacologia", icon: Pill },
      { href: "/conecta", label: "NeuroPed Conecta", icon: Activity, tone: "connection" },
    ],
  },
  {
    title: "REFERÊNCIA",
    items: [
      { href: "/biblioteca-clinica", label: "Biblioteca Clínica · Capítulos", icon: BookOpen, description: "Guias ilustrados, casos didáticos e evidências" },
      { href: "/novidades-neuropediatria", label: "Novidades em Neuropediatria", icon: Newspaper, description: "Artigos recentes do PubMed, traduzidos automaticamente · atualização diária", aliases: ["Novidades", "PubMed", "Artigos científicos", "Notícias da ciência"] },
      { href: "/instrumentos-padronizados", label: "Instrumentos padronizados", icon: BookOpen },
      { href: "/biblioteca-instrumentos", label: "Biblioteca de instrumentos", icon: ListChecks },
      { href: "/fluxogramas", label: "Fluxogramas", icon: Brain },
      { href: "/marcos-desenvolvimento", label: "Marcos do desenvolvimento", icon: Calendar },
      { href: "/valores-referencia", label: "Valores de referência", icon: Thermometer },
      { href: "/curvas-crescimento", label: "Curvas de crescimento", icon: LineChart },
      { href: "/espasticidade", label: "Espasticidade", icon: Ruler },
      { href: "/classificacoes", label: "Classificações", icon: Scale },
      { href: "/orientacao-parental", label: "Orientação parental", icon: Users },
    ],
  },
  {
    title: "FAMÍLIAS",
    items: [
      { href: "/familia", label: "Espaço das Famílias", icon: Users, tone: "priority", description: "Início das famílias · tour do app, marcos e orientações" },
      { href: "/portal-familia/alfabetizacao", label: "Alfabetização · Do som à leitura", icon: BookOpen, tone: "priority", description: "Cartilha fônica e missões diárias para praticar em casa" },
    ],
  },
  {
    title: "PORTAIS E SUPORTE",
    items: [
      { href: "/brincando-e-aprendendo", label: "Brincando e Aprendendo", icon: Sparkles },
      { href: "/missao-saude", label: "Missão Saúde", icon: HeartPulse },
      { href: "/portal-familia/acesso", label: "Política de acesso", icon: KeyRound },
      { href: "/ajuda", label: "Ajuda", icon: HelpCircle },
      { href: "/acessibilidade", label: "Acessibilidade", icon: Accessibility },
      { href: "/sobre", label: "Sobre", icon: ShieldCheck },
      { href: "/sobre-neuroped", label: "Sobre o NeuroPed", icon: ShieldCheck },
      { href: "/qualidade", label: "Qualidade", icon: ShieldCheck },
    ],
  },
];

// App Android (18+): sem os módulos de uso direto pela criança; no navegador,
// as seções ficam idênticas.
export const navSections: NavSection[] = baseNavSections
  .map((section) => ({ ...section, items: visibleInAndroidApp(section.items, (item) => item.href) }))
  .filter((section) => section.items.length > 0);

const featuredSection: NavSection = { title: "DESTAQUES", items: featuredNavigation };
const allNavigationSections = [featuredSection, ...navSections];

/** Itens que o menu desenha; os marcados com menuHidden só abrem por link direto. */
export function isMenuVisible(item: NavItem): boolean {
  return !item.menuHidden;
}

// Camada de apresentação: o catálogo, seus IDs/URLs e a regra de seleção
// continuam sendo a fonte para busca, cabeçalhos e outras superfícies.
const sidebarTaskLabels: Readonly<Record<string, string>> = {
  "/escuta-clinica": "Estruturar anamnese por áudio",
  "/inventarios-auto": "Responder autoavaliação",
  "/medicamentos": "Acompanhar medicamentos",
  "/sobre": "Conhecer o Dr. Jadson",
  "/sobre-neuroped": "Como funciona o NeuroPed",
};

/**
 * Ordem dos atalhos em destaque na barra lateral (reorganização 16/12/2026):
 * a sequência é a do trilho recolhido (contrato do E2E featured-navigation:
 * jogo, Sonda e OBS no topo; Secretaria e Conecta no fim). No modo expandido
 * os cartões-herói são o primeiro atalho + os marcados com `hero` (Super
 * NeuroPad e Dyslexia), e os blocos seguintes sobem os fluxos de maior
 * impacto do dia — Amanda/Circuito, Agenda e Filtro de Escalas — sem tirar
 * nenhum destino. /amanda, /direct5, /marcacao e /conecta já são contratos
 * dos E2E respectivos.
 */
const sidebarShortcutOrder = [
  "/super-neuropad-game", "/testes-diretos", "/avaliacao-pre-consulta-faixa-etaria",
  "/dyslexia-risk",
  "/amanda", "/agenda", "/filtro", "/pacientes", "/direct5",
  "/marcacao", "/conecta",
];
const sidebarPinned = new Set(sidebarShortcutOrder);
const sidebarDocuments = new Set([
  "/laudo-neuroped", "/renderizador", "/laudo-um-clique",
  "/receita-c1", "/receita-a1", "/receita-b1", "/laudo-super",
]);

export function buildSidebarNavigation(canShow: (href: string) => boolean, publicZone: boolean) {
  const filter = (item: NavItem) => isMenuVisible(item) && canShow(item.href);
  const display = (item: NavItem): NavItem => sidebarTaskLabels[item.href]
    ? { ...item, label: sidebarTaskLabels[item.href] }
    : item;

  if (publicZone) {
    return { shortcuts: [] as NavItem[], sections: navSections
      .map(section => ({...section, items: section.items.filter(filter)}))
      .filter(section => section.items.length > 0) };
  }

  const featured = featuredNavigation.filter(filter);
  const shortcuts = featured
    .filter(item => sidebarPinned.has(item.href))
    .sort((a, b) => sidebarShortcutOrder.indexOf(a.href) - sidebarShortcutOrder.indexOf(b.href));
  const seen = new Set(shortcuts.map(item => item.href));
  const sections = navSections.map(section => ({
    ...section,
    items: section.items.filter(item => {
      if (!filter(item) || seen.has(item.href)) return false;
      seen.add(item.href);
      return true;
    }),
  }));
  const ungrouped = featured.filter(item => !seen.has(item.href));
  const attendance = sections.find(section => section.title === "ATENDIMENTO");
  const triage = sections.find(section => section.title === "TRIAGEM E FERRAMENTAS");
  const clinical = sections.find(section => section.title === "ACOMPANHAMENTO CLÍNICO");
  const docs = attendance?.items.filter(item => sidebarDocuments.has(item.href)) ?? [];
  if (attendance) {
    attendance.items = [
      ...attendance.items.filter(item => !sidebarDocuments.has(item.href) && item.href !== "/checagem-dose"),
      ...ungrouped.filter(item => item.href === "/escuta-clinica"),
    ];
  }
  if (triage) triage.items = [...ungrouped.filter(item => item.href === "/filtro"), ...triage.items];
  const doseSupport = navSections.find(section => section.title === "ATENDIMENTO")?.items
    .find(item => item.href === "/checagem-dose" && filter(item));
  if (clinical && doseSupport) {
    const calculatorIndex = clinical.items.findIndex(item => item.href === "/calculadora-dose");
    clinical.items = [...clinical.items.slice(0, calculatorIndex+1), doseSupport, ...clinical.items.slice(calculatorIndex+1)];
  }
  const ordered = [
    sections.find(section => !section.title),
    attendance,
    sections.find(section => section.title === "PRÉ-CONSULTA GUIADA"),
    {title:"DOCUMENTOS",items:docs},
    sections.find(section => section.title === "FAMÍLIAS"),
    triage,
    sections.find(section => section.title === SOCIAL_NAV_SECTION_TITLE),
    clinical,
    ...sections.filter(section => !["", "ATENDIMENTO", "PRÉ-CONSULTA GUIADA", "TRIAGEM E FERRAMENTAS",
      SOCIAL_NAV_SECTION_TITLE, "ACOMPANHAMENTO CLÍNICO", "FAMÍLIAS"].includes(section.title)),
    {title:"OUTRAS ATIVIDADES GUIADAS",items:ungrouped.filter(item => !["/filtro","/escuta-clinica"].includes(item.href))},
  ].filter((section): section is NavSection => !!section && section.items.length > 0);
  return { shortcuts: shortcuts.map(display), sections: ordered.map(section => ({
    ...section, items:section.items.map(display),
  })) };
}

const byHref = new Map<string, NavItem>();
for (const item of allNavigationSections.flatMap(section => section.items)) {
  const previous = byHref.get(item.href);
  const aliases = [...new Set([
    ...(previous?.aliases ?? []),
    ...(item.aliases ?? []),
    previous?.label,
    sidebarTaskLabels[item.href],
  ].filter((label): label is string => !!label && label !== item.label))];
  byHref.set(item.href, aliases.length ? { ...item, aliases } : item);
}
export const navigablePages = Array.from(byHref.values());

export function normalizeNavigationPath(pathname: string): string {
  const withoutHash = (pathname || "/").replace(/^#/, "");
  const withoutQuery = withoutHash.split("?")[0]?.split("#")[0] || "/";
  const path = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;
  return path !== "/" ? path.replace(/\/$/, "") : "/";
}

function matchesNavigationItem(pathname: string, href: string): boolean {
  const path = normalizeNavigationPath(pathname);
  const normalizedHref = normalizeNavigationPath(href);
  if (normalizedHref === "/") return path === "/";
  return path === normalizedHref || path.startsWith(`${normalizedHref}/`);
}

const filterOwnedRoutes = new Set([
  "/mchat", "/cars", "/denver", "/asq3", "/snap", "/sdq", "/vanderbilt",
  "/scared", "/phqa", "/cssrs", "/conners", "/cbcl", "/brief2", "/abc",
  "/cdi2", "/gmfcs", "/cshq", "/ygtss", "/crafft", "/pedsql",
  "/psc17", "/gad7", "/aq10", "/tea", "/tea-comportamentos", "/emdi", "/eaf",
  "/ecsm", "/ips", "/ecar-si", "/edi", "/eai", "/easi", "/ems", "/etare",
  "/eaah", "/tde2", "/pant",
]);

/**
 * Rotas antigas de teste direto continuam resolvendo para a Sonda Dez —
 * derivadas do mapa de redirects (fonte única; padrões :param ficam de fora
 * porque a navegação compara caminhos literais normalizados). Só entram as
 * origens cujo destino é a própria Sonda Dez: /avaliacao-cognitiva-infantil
 * hoje redireciona para /testes-cognitivos, que tem item próprio no menu.
 */
const sondaOwnedRoutes = new Set(
  Object.entries(LEGACY_DIRECT_TEST_REDIRECTS)
    .filter(([route, target]) => !route.includes(":") && target === "/testes-diretos")
    .map(([route]) => route),
);

export function findNavigationMatch(pathname: string): NavigationMatch | undefined {
  const normalizedPath = normalizeNavigationPath(pathname);
  const matches = allNavigationSections.flatMap((section) =>
    section.items
      .filter((item) => matchesNavigationItem(normalizedPath, item.href))
      .map((item) => ({ section, item })),
  );
  // Destaques repetem destinos para acesso rápido; a seção real é quem deve
  // abrir e receber o auto-scroll. Rotas mais específicas continuam vencendo.
  const directMatch = matches.sort((a, b) =>
    b.item.href.length - a.item.href.length ||
    Number(a.section === featuredSection) - Number(b.section === featuredSection),
  )[0];
  if (directMatch) return directMatch;

  if (sondaOwnedRoutes.has(normalizedPath) || normalizedPath.startsWith("/cognitive-lab/")) {
    const item = featuredNavigation.find((candidate) => candidate.href === "/testes-diretos");
    if (item) return { section: featuredSection, item };
  }
  if (
    filterOwnedRoutes.has(normalizedPath) ||
    normalizedPath.startsWith("/generic-scale/")
  ) {
    const item = featuredNavigation.find((candidate) => candidate.href === "/filtro");
    if (item) return { section: featuredSection, item };
  }
  return undefined;
}

export const getNavigationMatch = findNavigationMatch;
export { filterOwnedRoutes };
