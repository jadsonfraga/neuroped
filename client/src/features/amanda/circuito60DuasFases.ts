/** Núcleo experimental, não montado em produção. Sem rede ou persistência. */
import {
  CIRCUITO_DOMAINS, buildDomainMap, buildRoute, createSession, pauseSession, resumeSession,
  markStationOpened, presentStation, applyPresentationEvent, confirmOffScreenPresentation,
  recordOutcome, clearOutcome,
  type CircuitoDomain, type CircuitoOutcome, type CircuitoRoute, type CircuitoRouteInput,
  type CircuitoSession, type CircuitoStation,
} from "./circuito60";
import type { InteractionEvent } from "./interaction";
import { buildRoute20 } from "./circuito60Faixa20";
import { promotionsFor } from "./circuito60Promocoes";

const BLOCK_MS = 30 * 60_000;
const ROOM_WRAP_MS = 25 * 60_000;
const PRE_BUDGET = [7, 6, 6, 4, 4] as const;
type Phase = "pre" | "deslocamento" | "sala" | "final";
export type TwoPhasePlan = {
  year: number;
  source: CircuitoRoute | null;
  pre: CircuitoStation[];
  room: CircuitoStation[];
  gaps: CircuitoDomain[];
};

/** Usa a duração e a origem de cada atividade sem cortar sua aplicação. */
export function planTwoPhases(input: CircuitoRouteInput): TwoPhasePlan | null {
  if (!Number.isInteger(input.months) || input.months < 24 || input.months >= 252) return null;
  const year = Math.floor(input.months / 12);
  // 240–251 meses: a rota legada termina em 239; a faixa de 20 anos tem rota
  // própria (lote AM20 aprovado). 240 nunca é arredondado para a faixa anterior.
  const source = buildRoute(input) ?? buildRoute20(input);
  const active = source?.stations.filter(s => s.status === "ativa") ?? [];
  const gaps = CIRCUITO_DOMAINS.filter(domain => !source?.stations.some(s => s.domain === domain && s.status !== "aguardando-decisao"));
  // Pares com fase designada na ficha de origem (lote de 20 anos): a fase vem
  // da ficha, não do otimizador de orçamento — Pré é cobertura e Sala é o
  // segundo contexto da mesma área, nunca a mesma atividade reaplicada.
  if (active.some(s => s.phase)) {
    return {
      year, source,
      pre: active.filter(s => s.phase === "pre"),
      room: active.filter(s => s.phase === "sala"),
      gaps,
    };
  }
  // O orçamento por domínio é um guia, não autorização para encurtar uma
  // atividade aprovada. Escolhe a combinação que cobre mais domínios em 27 min.
  // Empate: não perder a estação física (que não pode migrar à sala); depois,
  // preferir o menor desvio do orçamento e preservar a ordem da origem.
  let pre: CircuitoStation[] = [];
  let bestDeviation = Infinity;
  const choose = (index: number, selected: CircuitoStation[], minutes: number, deviation: number) => {
    if (index === CIRCUITO_DOMAINS.length) {
      const hasMotor = (items: CircuitoStation[]) => Number(items.some(s => s.domain === "motor-grosso"));
      const motorDelta = hasMotor(selected) - hasMotor(pre);
      if (selected.length > pre.length || selected.length === pre.length &&
        (motorDelta > 0 || motorDelta === 0 && deviation < bestDeviation)) {
        pre = selected;
        bestDeviation = deviation;
      }
      return;
    }
    for (const station of active) {
      if (station.domain !== CIRCUITO_DOMAINS[index] || minutes + station.minutes > 27) continue;
      choose(index + 1, [...selected, station], minutes + station.minutes,
        deviation + Math.abs(station.minutes - PRE_BUDGET[index]));
    }
    choose(index + 1, selected, minutes, deviation);
  };
  choose(0, [], 0, 0);
  const remaining = active.filter(s => s.domain && s.domain !== "motor-grosso" && !pre.includes(s));
  const firstRoom: CircuitoStation[] = [];
  let available = 25;
  // Cobertura primeiro; só depois considerar atividades adicionais já existentes.
  for (const domain of CIRCUITO_DOMAINS) {
    if (pre.some(s => s.domain === domain)) continue;
    const station = remaining.find(s => s.domain === domain);
    if (!station || station.minutes > available) continue;
    firstRoom.push(station);
    available -= station.minutes;
  }
  const room = [...firstRoom];
  for (const station of remaining) {
    if (room.includes(station) || station.minutes > available) continue;
    room.push(station);
    available -= station.minutes;
  }
  // Promoções aprovadas da curadoria (2026-12-14) RELIGADAS por decisão
  // expressa do Dr. Jadson em 2026-12-15 17:50 -03: "RELIGUE TUDO MESMO QUE
  // PASSE DE 60 MINUTOS". As promoções entram na Sala junto com as demais
  // estações (inclusive as cenas da Pragmática), SEM corte por orçamento:
  // se a soma passar do teto de 25 min da Sala, o estouro é aceito por
  // decisão do titular e fica visível no total real exibido no painel —
  // nunca truncado em silêncio. A rota clássica não muda: as promoções
  // existem só no plano desta sessão de dois blocos.
  if (source) {
    const promoted = promotionsFor(input, Number.POSITIVE_INFINITY);
    if (promoted.length) {
      return {
        year,
        source: { ...source, stations: [...source.stations, ...promoted] },
        pre, room: [...room, ...promoted], gaps,
      };
    }
  }
  return { year, source, pre, room, gaps };
}

/** Identificador opaco e nome apenas em memória, para confirmação no painel adulto. */
type Identity = Readonly<{ key: string; label: string; months: number }>;
type Episode = { phase: "pre" | "sala"; at: number };
type Request = {
  id: number; domain: CircuitoDomain; status: "pendente" | "atendido" | "sem-oportunidade-tempo";
  stationId?: string;
};
type Entry = {
  person: Identity; plan: TwoPhasePlan; phase: Phase; session: CircuitoSession;
  preElapsed: number; roomElapsed: number; cursorTime: number | null; startedAt: number | null;
  episodes: readonly Episode[]; requests: readonly Request[];
};
type Shift = Readonly<{ selectedKey: string | null; entries: ReadonlyMap<string, Entry> }>;
type Action =
  | { type: "enroll"; person: Identity; resources?: CircuitoRouteInput["resources"] }
  | { type: "activate" | "start-room"; person: Identity; now: number }
  | { type: "tick" | "pause" | "finish" | "episode"; key: string; now: number }
  | { type: "open" | "confirm-offscreen" | "clear"; key: string; stationId: string; now: number }
  | { type: "present"; key: string; stationId: string; seed: number; now: number }
  | { type: "interact"; key: string; stationId: string; event: InteractionEvent; now: number }
  | { type: "record"; key: string; stationId: string; outcome: CircuitoOutcome; note?: string; now: number }
  | { type: "request"; key: string; domain: CircuitoDomain; now: number }
  | { type: "resolve-request"; key: string; requestId: number; stationId: string; now: number };

export function startShift(): Shift {
  return { selectedKey: null, entries: new Map() };
}

const applying = (entry: Entry) => entry.phase === "pre" || entry.phase === "sala";
const verified = (a: Identity, b: Identity) => a.key === b.key && a.label === b.label && a.months === b.months;
const activeFor = (entry: Entry, now: number) => Math.min(BLOCK_MS,
  (entry.phase === "pre" ? entry.preElapsed : entry.roomElapsed) +
  (entry.startedAt === null ? 0 : Math.max(0, now - entry.startedAt)));
const phases = (entry: Entry) => entry.phase === "pre" ? entry.plan.pre : entry.plan.room;

function freeze(entry: Entry, now: number): Entry {
  const active = activeFor(entry, now);
  return {
    ...entry, startedAt: null, cursorTime: now, session: pauseSession(entry.session, now),
    ...(entry.phase === "pre" ? { preElapsed: active } : { roomElapsed: active }),
  };
}

function finish(entry: Entry, now: number): Entry {
  const exactEnd = entry.startedAt === null ? now :
    Math.min(now, entry.startedAt + BLOCK_MS - (entry.phase === "pre" ? entry.preElapsed : entry.roomElapsed));
  const paused = freeze(entry, exactEnd);
  if (entry.phase === "pre") return { ...paused, phase: "deslocamento" };
  return {
    ...paused, phase: "final",
    requests: paused.requests.map(r => r.status === "pendente" ? { ...r, status: "sem-oportunidade-tempo" } : r),
  };
}

function replace(state: Shift, entry: Entry, selectedKey = state.selectedKey): Shift {
  const entries = new Map(state.entries);
  entries.set(entry.person.key, entry);
  return { entries, selectedKey };
}

/** Ações da aplicadora só escrevem na sessão selecionada e no bloco ativo. */
export function updateShift(state: Shift, action: Action): Shift {
  if (action.type === "enroll") {
    const { person } = action;
    if (!person.key.trim() || !person.label.trim() || state.entries.has(person.key)) return state;
    const plan = planTwoPhases({ months: person.months, resources: action.resources });
    if (!plan?.source || plan.pre.length === 0) return state;
    return replace(state, {
      person: { ...person }, plan, phase: "pre",
      session: pauseSession(createSession(plan.source, 0), 0),
      preElapsed: 0, roomElapsed: 0, startedAt: null, cursorTime: null, episodes: [], requests: [],
    });
  }

  const key = "person" in action ? action.person.key : action.key;
  const entry = state.entries.get(key);
  const { now } = action;
  if (!entry || !Number.isFinite(now) || now < 0 || (entry.cursorTime !== null && now < entry.cursorTime)) return state;

  if (action.type === "activate" || action.type === "start-room") {
    if (!verified(entry.person, action.person)) return state;
    const other = state.selectedKey === null ? null : state.entries.get(state.selectedKey);
    if (other && other.person.key !== key && other.startedAt !== null) return state;
    if (action.type === "start-room") {
      if (entry.phase !== "deslocamento") return state;
      return replace(state, { ...entry, phase: "sala", startedAt: now, cursorTime: now, session: resumeSession(entry.session, now) }, key);
    }
    if (!applying(entry) || entry.startedAt !== null) return state;
    return replace(state, { ...entry, startedAt: now, cursorTime: now, session: resumeSession(entry.session, now) }, key);
  }

  if (key !== state.selectedKey || !applying(entry) || entry.startedAt === null) return state;
  const duration = activeFor(entry, now);
  if (duration >= BLOCK_MS || action.type === "finish") return replace(state, finish(entry, now), null);
  if (action.type === "tick") return state;
  if (action.type === "pause") return replace(state, freeze(entry, now), null);
  const current = { ...entry, cursorTime: now };
  if (action.type === "episode") return replace(state, {
    ...current, episodes: [...entry.episodes, { phase: entry.phase === "pre" ? "pre" : "sala", at: now }],
  });
  if (action.type === "request") {
    if (entry.phase !== "sala" || !CIRCUITO_DOMAINS.includes(action.domain)) return state;
    return replace(state, { ...current, requests: [
      ...entry.requests, { id: entry.requests.length + 1, domain: action.domain, status: "pendente" },
    ] });
  }

  if (!("stationId" in action)) return state;
  const station = phases(entry).find(s => s.id === action.stationId);
  if (!station) return state;
  const id = station.id;
  const session = entry.session;
  if (action.type === "resolve-request") {
    const outcome = session.records[id]?.outcome;
    if (!session.presented.includes(id) || !(outcome?.startsWith("demonstrou") ||
      outcome === "nao-demonstrou-nesta-oportunidade")) return state;
    if (!entry.requests.some(r => r.id === action.requestId && r.status === "pendente" && r.domain === station.domain)) return state;
    return replace(state, { ...current, requests: entry.requests.map(r =>
      r.id === action.requestId ? { ...r, status: "atendido", stationId: id } : r) });
  }

  const wrapping = entry.phase === "sala" && duration >= ROOM_WRAP_MS;
  let next = session;
  switch (action.type) {
    case "open": if (!wrapping) next = markStationOpened(session, id); break;
    case "present": if (!wrapping && station.childScreen) next = presentStation(session, id, action.seed); break;
    case "confirm-offscreen": if (!wrapping && !station.childScreen) next = confirmOffScreenPresentation(session, id); break;
    case "interact": if (!wrapping && session.presented.includes(id)) next = applyPresentationEvent(session, id, action.event); break;
    case "clear": next = clearOutcome(session, id); break;
    case "record":
      if (action.outcome === "sem-oportunidade" || session.presented.includes(id)) {
        next = recordOutcome(session, id, action.outcome, now, action.note);
      }
      break;
  }
  if (next === session) return state;
  const requests = action.type === "clear" || action.type === "record"
    ? entry.requests.map(r => r.stationId === id ? { id: r.id, domain: r.domain, status: "pendente" as const } : r)
    : entry.requests;
  return replace(state, { ...current, session: next, requests });
}

/** Projeção descritiva: não contém a identidade nem deduz desempenho de estação não alcançada. */
export function phaseMap(entry: Entry, view: "pre" | "final") {
  const include = new Set((view === "pre" ? entry.plan.pre : [...entry.plan.pre, ...entry.plan.room]).map(s => s.id));
  const stations = entry.session.route.stations.filter(s => s.status !== "ativa" || include.has(s.id));
  const deferred = entry.session.route.stations.filter(s => s.domain && s.status === "ativa" && !include.has(s.id));
  return {
    domains: buildDomainMap({ ...entry.session, route: { ...entry.session.route, stations } }),
    origin: stations.filter(s => s.status === "ativa").map(s => ({
      id: s.id, title: s.title, source: s.source, phase: entry.plan.pre.some(item => item.id === s.id) ? "pre" : "sala",
    })),
    deferred: deferred.map(s => ({ id: s.id, title: s.title, domain: s.domain })),
    gaps: entry.plan.gaps,
    episodes: entry.episodes.filter(e => view === "final" || e.phase === "pre"),
    requests: view === "pre" ? [] : entry.requests,
    elapsedMs: entry.preElapsed + (view === "final" ? entry.roomElapsed : 0),
  };
}
