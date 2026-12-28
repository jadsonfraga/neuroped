/**
 * Novidades em Neuropediatria — leitura do JSON público gerado pelo coletor
 * diário (scripts/novidades). O arquivo vive em /data/novidades.json e traz
 * artigos recentes do PubMed com títulos traduzidos automaticamente
 * para pt-BR (ou o original, marcado, quando a tradução não foi possível).
 *
 * Nada aqui é conteúdo clínico autoral: é a fonte científica, com atribuição
 * e link. Este módulo só valida e formata — tolera JSON vazio, ausente ou
 * malformado devolvendo lista vazia (a página mostra o estado vazio).
 */

export interface NovidadeItem {
  pmid: string;
  /** Título exibido: tradução automática quando `traduzido`, senão o original. */
  titulo: string;
  tituloOriginal: string;
  autores: string[];
  periodico: string;
  /** ISO yyyy-mm-dd. */
  dataPublicacao: string;
  /** true quando o título passou por tradução automática. */
  traduzido: boolean;
  doi: string;
  /** Link da fonte original (PubMed). */
  url: string;
  /** Dia da coleta (yyyy-mm-dd). */
  coletadoEm: string;
}

export interface NovidadesPayload {
  geradoEm: string | null;
  itens: NovidadeItem[];
}

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function itemValido(bruto: unknown): NovidadeItem | null {
  if (!bruto || typeof bruto !== "object") return null;
  const r = bruto as Record<string, unknown>;
  const titulo = texto(r.titulo) || texto(r.tituloOriginal);
  const url = texto(r.url);
  if (!titulo || !url) return null;
  const autores = Array.isArray(r.autores)
    ? r.autores.filter((a): a is string => typeof a === "string" && a.trim().length > 0)
    : [];
  return {
    pmid: texto(r.pmid),
    titulo,
    tituloOriginal: texto(r.tituloOriginal) || titulo,
    autores,
    periodico: texto(r.periodico),
    dataPublicacao: texto(r.dataPublicacao),
    traduzido: r.traduzido === true,
    doi: texto(r.doi),
    url,
    coletadoEm: texto(r.coletadoEm),
  };
}

/** Valida o payload do JSON público; qualquer problema vira lista vazia. */
export function parseNovidadesPayload(bruto: unknown): NovidadesPayload {
  if (!bruto || typeof bruto !== "object") return { geradoEm: null, itens: [] };
  const r = bruto as Record<string, unknown>;
  const itensBrutos = Array.isArray(r.itens) ? r.itens : [];
  const itens = itensBrutos
    .map(itemValido)
    .filter((i): i is NovidadeItem => i !== null);
  return { geradoEm: texto(r.geradoEm) || null, itens };
}

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-10" → "10 de dez. de 2026"; inválida → "". */
export function formatNovidadeData(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso ?? "")) return "";
  const data = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(data.getTime())) return "";
  return formatoData.format(data);
}

/** Coleta diária: passadas 48 horas sem novo arquivo, a página avisa. */
export const COLETA_ATRASADA_APOS_MS = 48 * 60 * 60 * 1000;

export function coletaAtrasada(geradoEm: string | null, agora: number = Date.now()): boolean {
  const instante = geradoEm ? Date.parse(geradoEm) : Number.NaN;
  // Sem data legível não dá para afirmar que a lista está em dia.
  return !Number.isFinite(instante) || agora - instante > COLETA_ATRASADA_APOS_MS;
}

/** Data real da coleta no fuso do consultório; vazia quando ausente ou inválida. */
export function coletaLegivel(geradoEm: string | null): string {
  const instante = geradoEm ? Date.parse(geradoEm) : Number.NaN;
  if (!Number.isFinite(instante)) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Recife" }).format(instante);
}
