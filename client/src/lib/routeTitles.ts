import { navigablePages } from "@/data/navigation";
import { LEGACY_DIRECT_TEST_REDIRECTS, LEGACY_INSTRUMENT_REDIRECTS } from "@/data/legacyInstrumentRoutes";
import { isKnownRoute } from "@/security/knownRoutes";

/** Título de abertura (o mesmo do index.html), mantido na tela inicial. */
export const DEFAULT_DOCUMENT_TITLE = "NeuroPed — por Dr. Jadson Fraga | Neuropediatria";

/**
 * Telas que não estão no menu. Nada aqui (nem em routeTitle) usa dado de
 * paciente: o título da aba vai para o histórico do navegador.
 */
const EXTRA_TITLES: Readonly<Record<string, string>> = {
  "/login": "Entrar",
  "/esqueci-senha": "Recuperar acesso",
  "/redefinir-senha": "Definir nova senha",
  "/verificar-email": "Confirmar e-mail",
  "/planos": "Planos",
  "/cadastro": "Criar conta profissional",
  "/invite": "Convite",
  "/onboarding": "Configurar consultório",
  "/configuracoes": "Configurações",
  "/billing/retorno": "Retorno de pagamento",
  "/sessao-expirada": "Sessão expirada",
  "/consentimento-lgpd": "Privacidade e consentimento",
  "/snap": "SNAP-IV",
  "/pant": "PANT",
  "/phqa": "PHQ-A",
  "/cssrs": "C-SSRS",
  "/gmfcs": "GMFCS",
  "/ygtss": "YGTSS",
  "/tea": "Checklists TEA",
  "/tea-comportamentos": "Comportamentos atípicos em TEA",
  "/eye-lab": "Laboratório de rastreamento ocular",
  "/emdi": "EMDI-NEXUS",
  "/eaf": "EAF-NEXUS",
  "/ecsm": "ECSM-NEXUS",
  "/ips": "IPS-NEXUS",
  "/ecar-si": "ECAR-SI NEXUS",
  "/edi": "EDI-NEXUS",
  "/eai": "EAI-NEXUS",
  "/easi": "EASI-NEXUS",
  "/ems": "EMS-NEXUS",
  "/etare": "ETARE-NEXUS",
  "/eaah": "EAAH-NEXUS",
  "/termos": "Termos de uso e aviso legal",
  "/termos-de-uso": "Termos de uso da assinatura",
  "/privacidade": "Política de privacidade",
  "/exclusao-de-conta": "Excluir minha conta",
  "/tde2": "Ficha pedagógica autoral",
  "/psc17": "PSC-17",
  "/gad7": "GAD-7",
  "/aq10": "AQ-10",
  "/aq50": "AQ-50",
  "/ballard": "New Ballard Score",
  "/novidades": "Novidades em Neuropediatria",
  "/pdae": "PDAE-NEXUS",
  "/eusm10": "EUSM-10",
  "/jogos-familia": "Joguinhos para fazer em casa",
  "/pre-consulta": "Pré-consulta guiada",
  "/pre-retorno": "Pré-retorno familiar",
  "/efeitos-colaterais": "Pré-retorno familiar",
  "/recepcao": "Painel da recepção",
  "/prontuario": "Prontuário clínico",
  "/documentos": "Central de Documentos",
  "/assinatura-digital": "Assinatura digital",
  "/satisfacao-medicacao": "Satisfação com medicação",
  "/plano-terapeutico": "Plano terapêutico",
  "/plano-intervencao": "Guia de intervenção",
  "/fichas-registro": "Fichas de registro",
  "/evolucao-escalas": "Evolução das escalas",
  "/resumo-pre-consulta": "Resumo pré-consulta",
  "/receita-c1-express": "Preparo rápido da receita C1",
  "/verificar": "Verificação de documento",
  "/inventarios-escola": "Inventários para escola",
  "/agendar": "Contato e lista de espera",
  "/portal-familia": "Portal da família",
  "/portal-familia/brincamente": "BrincaMente",
  "/portal-familia/inventario-tea": "Inventário TEA",
  "/area-familia": "Área da família",
  "/glossario": "Glossário",
  "/portal-familia/novidades": "Novidades para a família",
  "/escalas-neuropsiquiatria": "Escalas de neuropsiquiatria",
};

const PREFIX_TITLES: ReadonlyArray<readonly [string, string]> = [
  ["/paciente/", "Ficha do paciente"],
  ["/generic-scale/", "Escala"],
  ["/classificacao/", "Classificação"],
  ["/atividades-guiadas/", "Atividades guiadas"],
];

const navigationTitles = new Map(navigablePages.map((page) => [page.href, page.label]));

/** Título da aba para a rota; null quando a rota não existe (o 404 cuida do seu). */
export function routeTitle(location: string): string | null {
  const pathname = location.replace(/^#/, "").split(/[?#]/, 1)[0].replace(/\/+$/, "") || "/";
  if (pathname === "/") return DEFAULT_DOCUMENT_TITLE;
  if (!isKnownRoute(pathname)) return null;
  // Endereços antigos de instrumentos só redirecionam; o título final vem do destino.
  if (pathname in LEGACY_INSTRUMENT_REDIRECTS || pathname in LEGACY_DIRECT_TEST_REDIRECTS) return "Escala · NeuroPed";
  const label = navigationTitles.get(pathname) ?? EXTRA_TITLES[pathname]
    ?? PREFIX_TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1];
  return label ? `${label} · NeuroPed` : DEFAULT_DOCUMENT_TITLE;
}
