import { cognitivaBandForMonths, cognitivaBands, type CognitivaBandId } from "../cognitiva";
import rawCatalog from "./catalog.json";

export const BRINCAMENTE_NOTICE = "Brincadeira orientada de apoio. Não substitui terapia nem avaliação.";
export const BRINCAMENTE_OUTCOMES = [
  "fez sem apoio", "fez com apoio", "recusou", "sem oportunidade", "não observado",
] as const;

export type BrincaOutcome = (typeof BRINCAMENTE_OUTCOMES)[number];
export type BrincaSession = {
  activityId: string;
  outcome: BrincaOutcome;
  engagementSeconds: number | null;
  observation: string;
};
export const MAX_BRINCA_NOTE = 500;
export const MAX_BRINCA_SECONDS = 3600;

type Stimulus = { label: string; symbol: string };
type Guide = { present: string; observe: string; whenToStop: string; praise: string; withoutScreen: string };
export type BrincaActivity = {
  id: string;
  group: string;
  title: string;
  level: string;
  fromBand: string;
  toBand: string;
  guide: Guide;
  rounds: Array<{ prompt: string; stimulus: Stimulus; options: Stimulus[] }>;
};

export function brincamenteEnabled(env: { BRINCAMENTE_ENABLED?: string }): boolean {
  return env.BRINCAMENTE_ENABLED === "true";
}

export function allBrincaActivities(): BrincaActivity[] {
  return rawCatalog as BrincaActivity[];
}

export function brincaActivityById(id: string): BrincaActivity | undefined {
  return (rawCatalog as BrincaActivity[]).find(a => a.id === id);
}

/** Idade em meses completos a partir da data de nascimento (AAAA-MM-DD). */
export function brincaAgeMonths(birthDate: string, now: Date): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  if (!match) return null;
  const year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (birth.getUTCFullYear() !== year || birth.getUTCMonth() !== month - 1 || birth.getUTCDate() !== day) return null;
  let months = (now.getUTCFullYear() - year) * 12 + (now.getUTCMonth() - (month - 1));
  if (now.getUTCDate() < day) months -= 1;
  return months >= 0 ? months : null;
}

export type BrincaSessionInput = {
  activityId: string;
  outcome: BrincaOutcome;
  engagementSeconds: number | null;
  observation: string;
  clientRequestId: string;
};

const CLIENT_REQUEST_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{7,119}$/;

/**
 * Validação do relato enviado pela família — a mesma regra roda no cliente
 * (componente) e no servidor (host autenticado). Taxonomia literal, tempo
 * opcional limitado e observação livre com teto; nada além disso é aceito.
 */
export function validateBrincaSessionInput(body: unknown):
  | { ok: true; value: BrincaSessionInput }
  | { ok: false; message: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, message: "Confira os campos do registro." };
  }
  const input = body as Record<string, unknown>;
  if (typeof input.activityId !== "string" || !brincaActivityById(input.activityId)) {
    return { ok: false, message: "Brincadeira não encontrada." };
  }
  if (typeof input.outcome !== "string" || !(BRINCAMENTE_OUTCOMES as readonly string[]).includes(input.outcome)) {
    return { ok: false, message: "Escolha como foi nesta vez." };
  }
  let engagementSeconds: number | null = null;
  if (input.engagementSeconds !== undefined && input.engagementSeconds !== null) {
    if (typeof input.engagementSeconds !== "number" || !Number.isInteger(input.engagementSeconds)
      || input.engagementSeconds < 0 || input.engagementSeconds > MAX_BRINCA_SECONDS) {
      return { ok: false, message: "Informe um tempo em segundos de 0 a 3.600 ou deixe em branco." };
    }
    engagementSeconds = input.engagementSeconds;
  }
  if (input.observation !== undefined && typeof input.observation !== "string") {
    return { ok: false, message: "Confira os campos do registro." };
  }
  const observation = typeof input.observation === "string" ? input.observation.trim() : "";
  if (observation.length > MAX_BRINCA_NOTE) {
    return { ok: false, message: "A observação pode ter no máximo 500 caracteres." };
  }
  if (typeof input.clientRequestId !== "string" || !CLIENT_REQUEST_ID.test(input.clientRequestId)) {
    return { ok: false, message: "Confira os campos do registro." };
  }
  return {
    ok: true,
    value: {
      activityId: input.activityId,
      outcome: input.outcome as BrincaOutcome,
      engagementSeconds,
      observation,
      clientRequestId: input.clientRequestId,
    },
  };
}

/** Select only already released IDs; this presentation filter is not authorization. */
export function releasedBrincaActivities(ageMonths: number, releasedIds: readonly string[]): BrincaActivity[] {
  const current = cognitivaBandForMonths(ageMonths);
  if (!current || ageMonths < 24 || ageMonths >= 216) return [];
  const bandIndex = (id: string) => cognitivaBands.findIndex(b => b.id === (id as CognitivaBandId));
  const ageIndex = bandIndex(current.id);
  const allowed = new Set(releasedIds);
  return rawCatalog.filter(a => {
    const first = bandIndex(a.fromBand), last = bandIndex(a.toBand);
    return allowed.has(a.id) && first >= 0 && ageIndex >= first && ageIndex <= last;
  });
}
