import { BookText, FileText, type LucideIcon } from "lucide-react";
import { isPublicRoute } from "@/lib/publicRoutes";

/**
 * Palavras que a família digita na busca pública (auditoria de 29/12/2026).
 *
 * A busca pública só comparava o rótulo do menu: "autismo", "sono",
 * "glossário" e "marcar consulta" não achavam nada, embora o conteúdo exista.
 * Aqui ficam só palavras que correspondem a conteúdo já publicado na página de
 * destino. Nada clínico novo, nenhuma rota nova e nenhum dado registrado.
 */
type SearchablePage = {
  href: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  aliases?: string[];
};

export const PUBLIC_SEARCH_TERMS: Readonly<Record<string, readonly string[]>> = {
  "/orientacao-parental": [
    "Orientação aos pais", "TDAH", "Autismo", "TEA", "Ansiedade", "Depressão", "Epilepsia", "Atraso de linguagem",
    "Fala", "Dificuldade de aprendizagem", "Escola", "TOD", "Tiques", "Tourette", "Sono", "Seletividade alimentar",
    "Alimentação", "Enurese", "Xixi na cama",
    // Decisão de 30/12/2026: as duas palavras levam aos temas já publicados
    // nesta página (comportamento/TOD e epilepsia, com a orientação de crise).
    "Birra", "Comportamento", "Convulsão", "Crise convulsiva",
  ],
  "/marcos-desenvolvimento": ["Marcos", "Desenvolvimento do bebê", "Idade corrigida", "Prematuro"],
  "/caa": ["Fala", "Comunicação alternativa", "Pictogramas", "Prancha de comunicação"],
  "/portal-familia/alfabetizacao": ["Leitura", "Ler e escrever", "Letras", "Sílabas", "Escola"],
  "/brincando-e-aprendendo": ["Brincar", "Jogos", "Jogo da memória", "Brincadeiras", "Atividades", "Respirar"],
  "/missao-saude": ["Brincadeiras", "Movimento", "Rotina", "Sono", "Atividades"],
  "/marcacao": ["Marcar consulta", "Agendar", "Consulta", "Telefone", "WhatsApp", "Recepção", "Endereço", "Contato"],
  "/sobre": ["Dr. Jadson", "Médico", "Neuropediatra", "Endereço", "Telefone"],
  "/portal-familia": ["Rotina visual", "Documentos", "Link da clínica", "Plano do dia"],
  "/glossario": ["Glossário", "Significado", "O que quer dizer", "Termos"],
};

/** Páginas públicas que não estão no menu lateral, mas existem e são úteis. */
const EXTRA_PUBLIC_PAGES: readonly SearchablePage[] = [
  { href: "/glossario", label: "Glossário", icon: BookText, description: "Termos da neuropediatria explicados sem jargão" },
  { href: "/portal-familia", label: "Portal da família", icon: FileText, description: "Orientações, rotina visual e acesso da família" },
];

/** Soma as palavras da família às páginas públicas da busca, sem repetir rota. */
export function withPublicSearchTerms<T extends SearchablePage>(pages: readonly T[]): (T | SearchablePage)[] {
  const known = new Set(pages.map((page) => page.href));
  const extras = EXTRA_PUBLIC_PAGES.filter((page) => !known.has(page.href));
  return [...pages, ...extras]
    .filter((page) => isPublicRoute(page.href))
    .map((page) => {
      const terms = PUBLIC_SEARCH_TERMS[page.href];
      return terms ? { ...page, aliases: [...new Set([...(page.aliases ?? []), ...terms])] } : page;
    });
}
