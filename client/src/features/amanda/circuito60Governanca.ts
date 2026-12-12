/**
 * Circuito Amanda 60 — governança da aplicação (funções puras, sem tela, sem rede).
 *
 * Complementa o motor de rota do circuito (PR 1756 do repositório) sem tocar nos arquivos dele:
 * os tipos abaixo são estruturais e o motor os satisfaz quando for integrado.
 *
 * O que entra aqui é regra de produto, não conteúdo clínico:
 * - protocolo versionado: impressão SHA-256 de cada estação aplicada;
 * - controle de qualidade da aplicação: puladas, incompletos, tempos e apoio não declarado;
 * - início fora da faixa: justificativa escrita obrigatória, descartada ao trocar idade/faixa;
 * - trilha de auditoria: quem fez o quê, em que momento da sessão e em qual versão;
 * - exportação para pesquisa: carga anonimizada, só com base legal confirmada.
 *
 * Nada é gravado por este módulo. Nenhuma função classifica a criança, gera escore,
 * norma, percentil, idade equivalente ou sugere conduta.
 */

export const CIRCUITO_PROTOCOL_ID = "circuito-amanda-60";
/** Versão do protocolo (regras de rota, desfechos e governança). Muda a cada mudança de regra. */
export const CIRCUITO_PROTOCOL_VERSION = "0.1.0-experimental";

/** Mesmos identificadores de desfecho do motor do circuito (oito estados, apoio separado). */
export const GOVERNANCE_OUTCOMES = [
  "demonstrou-espontaneamente",
  "demonstrou-com-apoio-verbal",
  "demonstrou-com-modelo-ou-gesto",
  "demonstrou-com-ajuda-fisica",
  "nao-demonstrou-nesta-oportunidade",
  "recusou",
  "sem-oportunidade",
  "nao-alcancado",
] as const;
export type GovernanceOutcome = (typeof GOVERNANCE_OUTCOMES)[number];
const DEMONSTRATED: readonly GovernanceOutcome[] = [
  "demonstrou-espontaneamente", "demonstrou-com-apoio-verbal",
  "demonstrou-com-modelo-ou-gesto", "demonstrou-com-ajuda-fisica",
];

export type GovernanceDomain = "linguagem" | "social" | "cognicao" | "motor-grosso" | "motor-fino";
export const GOVERNANCE_DOMAINS: readonly GovernanceDomain[] = ["linguagem", "social", "cognicao", "motor-grosso", "motor-fino"];

/** Forma mínima de uma estação do circuito usada pela governança. */
export type GovernanceStation = {
  id: string;
  domain: GovernanceDomain | null;
  title: string;
  source: string;
  minutes: number;
  maxMinutes: number;
  status: "ativa" | "sem-oportunidade" | "aguardando-decisao";
  prompt: string;
  observe: string;
  limit: string;
  setup: string;
};
export type GovernanceRecord = { outcome: GovernanceOutcome; note: string; touches?: number; revisions?: number };

// ---------------------------------------------------------------- versão do protocolo

/** JSON canônico (chaves ordenadas) para que a mesma estação gere sempre a mesma impressão. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Conteúdo da estação que, se mudar, muda a versão (texto aplicado, tempos, origem). */
export function stationContent(station: GovernanceStation) {
  const { id, domain, title, source, minutes, maxMinutes, status, prompt, observe, limit, setup } = station;
  return { id, domain, title, source, minutes, maxMinutes, status, prompt, observe, limit, setup };
}

export type StationVersion = { stationId: string; sha256: string; short: string };
export type ProtocolStamp = {
  protocol: typeof CIRCUITO_PROTOCOL_ID;
  version: string;
  /** Impressão do conjunto (ordem e conteúdo das estações aplicadas). */
  routeSha256: string;
  stations: StationVersion[];
};

/** Carimbo da versão exata das estações aplicadas nesta avaliação. */
export async function protocolStamp(stations: readonly GovernanceStation[]): Promise<ProtocolStamp> {
  const versions = await Promise.all(stations.map(async (station) => {
    const sha256 = await sha256Hex(canonicalJson(stationContent(station)));
    return { stationId: station.id, sha256, short: sha256.slice(0, 12) };
  }));
  const routeSha256 = await sha256Hex(canonicalJson({
    protocol: CIRCUITO_PROTOCOL_ID, version: CIRCUITO_PROTOCOL_VERSION, stations: versions.map((v) => [v.stationId, v.sha256]),
  }));
  return { protocol: CIRCUITO_PROTOCOL_ID, version: CIRCUITO_PROTOCOL_VERSION, routeSha256, stations: versions };
}

// ---------------------------------------------------------------- início fora da faixa

export const JUSTIFICATION_MIN_CHARS = 20;
export type EntryRequest = {
  /** Idade em meses completos. */
  months: number;
  /** Mês representativo da faixa que a equipe quer aplicar; ausente = faixa da idade. */
  requestedMonths?: number;
  justification?: string;
};
export type EntryDecision = {
  ok: boolean;
  outOfBand: boolean;
  bandMonths: number;
  justification: string;
  issue?: string;
};

/**
 * Faixa aplicada. Fora da faixa da idade só com justificativa escrita (sem identificador),
 * como na regra já vigente da ficha pedagógica. `bandOf` vem do roteamento etário existente.
 */
export function decideEntry(request: EntryRequest, bandOf: (months: number) => string | null): EntryDecision {
  const own = bandOf(request.months);
  const requested = request.requestedMonths ?? request.months;
  const target = bandOf(requested);
  const justification = (request.justification ?? "").trim();
  if (!own || !target) return { ok: false, outOfBand: false, bandMonths: requested, justification: "", issue: "Idade ou faixa fora de 0 a 239 meses." };
  const outOfBand = own !== target;
  if (!outOfBand) return { ok: true, outOfBand: false, bandMonths: requested, justification: "" };
  if (justification.length < JUSTIFICATION_MIN_CHARS) {
    return { ok: false, outOfBand: true, bandMonths: requested, justification, issue: `Para aplicar a faixa ${target} a uma idade da faixa ${own}, escreva a justificativa (mínimo de ${JUSTIFICATION_MIN_CHARS} caracteres).` };
  }
  const identifying = identifyingTextIssue(justification);
  if (identifying) return { ok: false, outOfBand: true, bandMonths: requested, justification, issue: identifying };
  return { ok: true, outOfBand: true, bandMonths: requested, justification };
}

/** Trocar idade ou faixa descarta a justificativa anterior. */
export function carryJustification(previous: EntryRequest, next: EntryRequest): EntryRequest {
  const same = previous.months === next.months && (previous.requestedMonths ?? previous.months) === (next.requestedMonths ?? next.months);
  return same ? next : { ...next, justification: "" };
}

/** Trava de digitação, não anonimização: números longos e e-mail não entram em texto livre. */
export function identifyingTextIssue(text: string): string | null {
  if (/\d[\d.\-/ ]{4,}\d/.test(text)) return "Retire números longos (documento, telefone ou data): o texto não leva identificador.";
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(text)) return "Retire o e-mail: o texto não leva identificador.";
  return null;
}

// ---------------------------------------------------------------- trilha de auditoria

export type AuditActor = "assistente" | "medico" | "sistema";
export type AuditAction =
  | "rota-montada" | "inicio-fora-da-faixa" | "estacao-iniciada" | "desfecho-registrado" | "desfecho-corrigido"
  | "adaptacao-sugerida" | "adaptacao-confirmada" | "adaptacao-recusada" | "pausa" | "retomada"
  | "revisao-aberta" | "mapa-conferido";
export type AuditEvent = {
  seq: number;
  /** Tempo ativo da sessão em ms (não é horário de relógio; não identifica a sessão). */
  atActiveMs: number;
  actor: AuditActor;
  action: AuditAction;
  protocolVersion: string;
  stationId?: string;
  stationSha?: string;
  rule?: string;
  outcome?: GovernanceOutcome;
  /** Para "adaptacao-confirmada"/"recusada": seq do evento de sugestão. */
  refersTo?: number;
};
export type AuditTrail = readonly AuditEvent[];

export function appendAudit(trail: AuditTrail, event: Omit<AuditEvent, "seq" | "protocolVersion">): AuditTrail {
  const last = trail[trail.length - 1];
  if (last && event.atActiveMs < last.atActiveMs) throw new Error("Trilha fora de ordem: tempo ativo não pode voltar.");
  return [...trail, { ...event, seq: trail.length + 1, protocolVersion: CIRCUITO_PROTOCOL_VERSION }];
}

/** Toda adaptação sugerida precisa de confirmação ou recusa de uma pessoa, nunca silenciosa. */
export function pendingAdaptations(trail: AuditTrail): AuditEvent[] {
  const answered = new Set(trail.filter((e) => e.action === "adaptacao-confirmada" || e.action === "adaptacao-recusada").map((e) => e.refersTo));
  return trail.filter((e) => e.action === "adaptacao-sugerida" && !answered.has(e.seq));
}

/** Reconstrói, só a partir da trilha, o desfecho final de cada estação (auditoria reprodutível). */
export function replayOutcomes(trail: AuditTrail): Record<string, GovernanceOutcome> {
  const outcomes: Record<string, GovernanceOutcome> = {};
  for (const event of trail) {
    if ((event.action === "desfecho-registrado" || event.action === "desfecho-corrigido") && event.stationId && event.outcome) {
      outcomes[event.stationId] = event.outcome;
    }
  }
  return outcomes;
}

// ---------------------------------------------------------------- controle de qualidade

export type QualityKind =
  | "estacao-pulada" | "registro-incompleto" | "tempo-curto" | "tempo-longo" | "tempo-ausente"
  | "apoio-nao-declarado" | "dominio-sem-registro" | "adaptacao-sem-confirmacao";
export type QualityIssue = { kind: QualityKind; stationId?: string; domain?: GovernanceDomain; message: string };

/** Fração do tempo-alvo abaixo da qual um desfecho "demonstrou" é sinalizado para conferência. */
export const QUALITY_MIN_FRACTION = 0.15;
/** Palavras que, na nota, indicam apoio dado pela aplicadora. Lista declarada e auditável. */
export const SUPPORT_WORDS = ["ajudei", "ajudou", "mostrei", "modelo", "demonstrei", "repeti", "segurei", "guiei", "apontei", "dei a dica", "pista"] as const;

export type QualityInput = {
  stations: readonly GovernanceStation[];
  records: Readonly<Record<string, GovernanceRecord | undefined>>;
  /** Tempo ativo gasto em cada estação; ausente = tempo não medido. */
  stationActiveMs?: Readonly<Record<string, number>>;
  trail?: AuditTrail;
};

/**
 * Sinaliza problemas da APLICAÇÃO para a assistente e o médico conferirem.
 * Fala do registro, nunca da criança; não muda desfecho nenhum.
 */
export function applicationQuality(input: QualityInput): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const active = input.stations.filter((s) => s.status === "ativa");
  for (const station of active) {
    const record = input.records[station.id];
    if (!record || record.outcome === "nao-alcancado") {
      issues.push({ kind: "estacao-pulada", stationId: station.id, domain: station.domain ?? undefined, message: `${station.title}: estação ativa sem desfecho registrado.` });
      continue;
    }
    if (record.outcome === "sem-oportunidade" && !record.note.trim()) {
      issues.push({ kind: "registro-incompleto", stationId: station.id, message: `${station.title}: "sem oportunidade" sem o motivo (material, tempo ou contexto).` });
    }
    const note = record.note.toLocaleLowerCase("pt-BR");
    if (record.outcome === "demonstrou-espontaneamente" && SUPPORT_WORDS.some((word) => note.includes(word))) {
      issues.push({ kind: "apoio-nao-declarado", stationId: station.id, message: `${station.title}: a nota descreve apoio, mas o desfecho foi "espontaneamente". Confira o nível de apoio.` });
    }
    const spent = input.stationActiveMs?.[station.id];
    if (spent === undefined) {
      if (input.stationActiveMs) issues.push({ kind: "tempo-ausente", stationId: station.id, message: `${station.title}: tempo da estação não medido.` });
    } else if (DEMONSTRATED.includes(record.outcome) && spent < station.minutes * 60_000 * QUALITY_MIN_FRACTION) {
      issues.push({ kind: "tempo-curto", stationId: station.id, message: `${station.title}: desfecho registrado em ${Math.round(spent / 1000)} s, muito abaixo do tempo-alvo de ${station.minutes} min. Confira se a estação foi aplicada.` });
    } else if (station.maxMinutes > 0 && spent > station.maxMinutes * 60_000 * 2) {
      issues.push({ kind: "tempo-longo", stationId: station.id, message: `${station.title}: ${Math.round(spent / 60_000)} min, mais que o dobro do máximo previsto (${station.maxMinutes} min).` });
    }
  }
  for (const domain of GOVERNANCE_DOMAINS) {
    const own = active.filter((s) => s.domain === domain);
    if (own.length && !own.some((s) => { const r = input.records[s.id]; return r && r.outcome !== "nao-alcancado"; })) {
      issues.push({ kind: "dominio-sem-registro", domain, message: `Domínio sem nenhum registro nesta sessão: fica como lacuna declarada no mapa.` });
    }
  }
  for (const event of pendingAdaptations(input.trail ?? [])) {
    issues.push({ kind: "adaptacao-sem-confirmacao", stationId: event.stationId, message: `Adaptação "${event.rule ?? "sem regra"}" sugerida e ainda não confirmada nem recusada.` });
  }
  return issues;
}

// ---------------------------------------------------------------- exportação anonimizada

export type ResearchExportInput = {
  bandLabel: string;
  months: number;
  outOfBand: boolean;
  stamp: ProtocolStamp;
  stations: readonly GovernanceStation[];
  records: Readonly<Record<string, GovernanceRecord | undefined>>;
  trail: AuditTrail;
  /** Base legal e destino confirmados pelo controlador (Dr. Jadson). Sem isso, não exporta. */
  legalBasisConfirmed: boolean;
};
export type ResearchExport = {
  protocol: string;
  version: string;
  routeSha256: string;
  band: string;
  /** Idade em anos completos (granularidade reduzida; meses não saem). */
  ageYears: number;
  outOfBand: boolean;
  stations: { stationSha: string; domain: GovernanceDomain | null; status: GovernanceStation["status"]; outcome: GovernanceOutcome | null }[];
  adaptations: { rule: string; confirmed: boolean }[];
  quality: QualityKind[];
};

/**
 * Carga para pesquisa: sem notas, sem justificativa, sem títulos livres, sem horário,
 * sem identificador de paciente, clínica, aplicadora ou sessão.
 */
export function researchExport(input: ResearchExportInput): ResearchExport {
  if (!input.legalBasisConfirmed) throw new Error("Exportação para pesquisa bloqueada: base legal e destino não confirmados.");
  const shaOf = new Map(input.stamp.stations.map((s) => [s.stationId, s.sha256]));
  const confirmedRefs = new Set(input.trail.filter((e) => e.action === "adaptacao-confirmada").map((e) => e.refersTo));
  const payload: ResearchExport = {
    protocol: input.stamp.protocol,
    version: input.stamp.version,
    routeSha256: input.stamp.routeSha256,
    band: input.bandLabel,
    ageYears: Math.floor(input.months / 12),
    outOfBand: input.outOfBand,
    stations: input.stations.map((s) => ({
      stationSha: shaOf.get(s.id) ?? "",
      domain: s.domain,
      status: s.status,
      outcome: input.records[s.id]?.outcome ?? null,
    })),
    adaptations: input.trail.filter((e) => e.action === "adaptacao-sugerida").map((e) => ({ rule: e.rule ?? "", confirmed: confirmedRefs.has(e.seq) })),
    quality: [...new Set(applicationQuality({ stations: input.stations, records: input.records, trail: input.trail }).map((i) => i.kind))],
  };
  const issue = deidentificationIssue(payload);
  if (issue) throw new Error(`Exportação recusada: ${issue}`);
  return payload;
}

const FORBIDDEN_KEYS = /^(note|notes|nota|justification|justificativa|name|nome|patient|paciente|clinic|clinica|user|usuario|email|phone|telefone|birth|nascimento|at|date|data|title|titulo)$/i;

/** Varredura profunda: chave proibida, número longo ou e-mail em qualquer texto recusa a carga. */
export function deidentificationIssue(value: unknown, path = "$"): string | null {
  if (typeof value === "string") {
    if (/^[0-9a-f]{64}$/.test(value)) return null; // impressão SHA-256 do protocolo
    return identifyingTextIssue(value) ? `texto identificável em ${path}` : null;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i++) { const issue = deidentificationIssue(value[i], `${path}[${i}]`); if (issue) return issue; }
    return null;
  }
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.test(key)) return `campo proibido "${key}" em ${path}`;
      const issue = deidentificationIssue(item, `${path}.${key}`);
      if (issue) return issue;
    }
  }
  return null;
}
