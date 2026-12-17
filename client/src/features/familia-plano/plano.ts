/**
 * Plano do dia, rotina visual e trilha dos pais (lacunas 3, 20 e 18 da matriz
 * de 16/12/2026), atrás de VITE_PLANO_FAMILIA (desligada por padrão).
 *
 * Só reaproveita conteúdo que o app já tem: as 30 missões de "Do som à
 * leitura" e as orientações da página de orientação parental. Nada pontua,
 * nada avalia, nada promete resultado. Nenhum dado sai do aparelho; guardar
 * neste aparelho só acontece se a família pedir, e pode ser apagado.
 */
import data from "@/features/alfabetizacao/colecoes.json";

export { planoFamiliaEnabled } from "./flag";

export const PLANO_STORAGE_KEY = "neuroped:plano-familia:v1";
export const MISSION_COUNT = (data.missoes as Array<{ id: number }>).length;

export interface MissaoResumo { id: number; title: string; group: string }

export function missionById(id: number): MissaoResumo | null {
  const found = (data.missoes as Array<{ id: number; title: string; group: string }>).find((m) => m.id === id);
  return found ? { id: found.id, title: found.title, group: found.group } : null;
}

/** Próxima missão depois de fazer a atual; depois da última, recomeça na 1. */
export function nextMission(id: number): number {
  return id >= MISSION_COUNT ? 1 : Math.max(1, id + 1);
}

export interface PassoRotina { id: string; icon: string; label: string }

/** Passos genéricos de rotina; a família escolhe, reordena e escreve os seus. */
export const ROTINA_SUGESTOES: readonly PassoRotina[] = [
  { id: "acordar", icon: "🌅", label: "Acordar" },
  { id: "banheiro", icon: "🚽", label: "Banheiro" },
  { id: "dentes", icon: "🪥", label: "Escovar os dentes" },
  { id: "vestir", icon: "👕", label: "Vestir a roupa" },
  { id: "cafe", icon: "🥣", label: "Café da manhã" },
  { id: "escola", icon: "🎒", label: "Escola" },
  { id: "almoco", icon: "🍽️", label: "Almoço" },
  { id: "licao", icon: "📚", label: "Lição de casa" },
  { id: "brincar", icon: "🧸", label: "Brincar" },
  { id: "banho", icon: "🛁", label: "Banho" },
  { id: "jantar", icon: "🍲", label: "Jantar" },
  { id: "dormir", icon: "🌙", label: "Hora de dormir" },
];

export const ROTINA_MAX = 15;
export const ROTINA_LABEL_MAX = 40;

export function addPasso(rotina: PassoRotina[], passo: PassoRotina): PassoRotina[] {
  if (rotina.length >= ROTINA_MAX) return rotina;
  const label = passo.label.trim().slice(0, ROTINA_LABEL_MAX);
  if (!label) return rotina;
  let id = passo.id;
  while (rotina.some((p) => p.id === id)) id = `${passo.id}-${rotina.length + 1}`;
  return [...rotina, { id, icon: passo.icon || "⭐", label }];
}

export function movePasso(rotina: PassoRotina[], index: number, delta: -1 | 1): PassoRotina[] {
  const target = index + delta;
  if (index < 0 || index >= rotina.length || target < 0 || target >= rotina.length) return rotina;
  const copy = [...rotina];
  [copy[index], copy[target]] = [copy[target], copy[index]];
  return copy;
}

export function removePasso(rotina: PassoRotina[], index: number): PassoRotina[] {
  return rotina.filter((_, i) => i !== index);
}

export interface PlanoSalvo {
  missao: number;
  rotina: PassoRotina[];
  /** Passos feitos HOJE; trocam de dia sozinhos. */
  feitos: { dia: string; ids: string[] };
  trilha: { tema: string | null; feitas: number[] };
}

export function planoVazio(): PlanoSalvo {
  return { missao: 1, rotina: [], feitos: { dia: "", ids: [] }, trilha: { tema: null, feitas: [] } };
}

/** Lê com validação; qualquer coisa estranha volta ao plano vazio (nunca quebra a página). */
export function lerPlano(raw: string | null): PlanoSalvo {
  if (!raw) return planoVazio();
  try {
    const value = JSON.parse(raw) as Partial<PlanoSalvo>;
    const base = planoVazio();
    const missao = Number.isInteger(value.missao) && value.missao! >= 1 && value.missao! <= MISSION_COUNT ? value.missao! : 1;
    const rotina = Array.isArray(value.rotina)
      ? value.rotina
          .filter((p): p is PassoRotina => Boolean(p) && typeof p.id === "string" && typeof p.label === "string" && typeof p.icon === "string")
          .slice(0, ROTINA_MAX)
          .map((p) => ({ id: p.id.slice(0, 40), icon: p.icon.slice(0, 8), label: p.label.slice(0, ROTINA_LABEL_MAX) }))
      : base.rotina;
    const feitos = value.feitos && typeof value.feitos.dia === "string" && Array.isArray(value.feitos.ids)
      ? { dia: value.feitos.dia, ids: value.feitos.ids.filter((id): id is string => typeof id === "string") }
      : base.feitos;
    const trilha = value.trilha && (typeof value.trilha.tema === "string" || value.trilha.tema === null) && Array.isArray(value.trilha.feitas)
      ? { tema: value.trilha.tema, feitas: value.trilha.feitas.filter((n): n is number => Number.isInteger(n) && n >= 0) }
      : base.trilha;
    return { missao, rotina, feitos, trilha };
  } catch {
    return planoVazio();
  }
}

/** Passos feitos valem só para o dia em que foram marcados. */
export function feitosDeHoje(plano: PlanoSalvo, hoje: string): string[] {
  return plano.feitos.dia === hoje ? plano.feitos.ids : [];
}

export function alternarFeito(plano: PlanoSalvo, hoje: string, id: string): PlanoSalvo {
  const atuais = feitosDeHoje(plano, hoje);
  const ids = atuais.includes(id) ? atuais.filter((x) => x !== id) : [...atuais, id];
  return { ...plano, feitos: { dia: hoje, ids } };
}

export interface EtapaTrilha { tipo: "faca" | "evite" | "procure"; texto: string }

/** A trilha usa, em ordem, o que fazer, o que evitar e quando procurar ajuda — o texto da orientação parental. */
export function etapasDaTrilha(tema: { doList: string[]; dontList: string[]; whenToSeekHelp: string[] }): EtapaTrilha[] {
  return [
    ...tema.doList.map((texto) => ({ tipo: "faca" as const, texto })),
    ...tema.dontList.map((texto) => ({ tipo: "evite" as const, texto })),
    ...tema.whenToSeekHelp.map((texto) => ({ tipo: "procure" as const, texto })),
  ];
}
