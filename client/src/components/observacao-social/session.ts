import { bands, domains } from "../../data/observacaoSocial";
import { welcomeProfile } from "../../lib/examWelcome";

export type Stage = "choose" | "prepare" | "record" | "review";
export const socialSpontaneous = "Interação espontânea";
export const socialObservedAfterSupport = "Interação após apoio";
export const socialNotObserved = "Resposta não observada nesta oportunidade";
export const socialStopped = "Participante preferiu parar";
export const socialNoOpportunity = "Oportunidade insuficiente";
export const socialConditions = [socialSpontaneous, socialObservedAfterSupport, socialNotObserved, socialStopped, socialNoOpportunity];

export const socialModalities = [
  ["speech", "Fala ou vocalização"],
  ["gesture", "Gesto ou apontar"],
  ["sign", "Sinal manual"],
  ["look", "Escolha pelo olhar"],
  ["symbols", "Figuras, símbolos ou prancha (CAA)"],
  ["other", "Outra forma"],
] as const;

type Modality = typeof socialModalities[number][0];
type TextNote = { condition: string; invitation: string; reaction: string; accessSupport: string; context: string; video: string; interpretation: string };
export type Note = TextNote & { modalities: Modality[] };
export const blank: Note = { condition: "", invitation: "", reaction: "", accessSupport: "", context: "", video: "", interpretation: "", modalities: [] };

export function hasSocialResponse(condition: string) {
  return condition === socialSpontaneous || condition === socialObservedAfterSupport;
}

export function socialObservationLines(note: Note) {
  const modalities = hasSocialResponse(note.condition) ? socialModalities.filter(([id]) => note.modalities.includes(id)).map(([, label]) => label) : [];
  const limited = [socialStopped, socialNoOpportunity, socialNotObserved].includes(note.condition);
  return [
    note.condition,
    note.invitation.trim() && "Proposta realizada: " + note.invitation.trim(),
    note.reaction.trim() && "Observação direta: " + note.reaction.trim(),
    modalities.length > 0 && "Modalidade observada: " + modalities.join("; ") + ".",
    note.accessSupport.trim() && "Apoio oferecido: " + note.accessSupport.trim(),
    note.context.trim() && "Contexto e limites: " + note.context.trim(),
    limited && "Este registro não permite concluir ausência de habilidade.",
  ].filter(Boolean);
}

export type Session = {
  band: number | null;
  scene: number;
  stage: Stage;
  records: Record<string, Note>;
};
export const alternativeScene = 3;

export function canPresentSocialCards(band: number | null) {
  const name = band === null ? undefined : bands[band]?.[0];
  return Boolean(name && welcomeProfile(name) !== "presencial");
}

export function canInterpretSocialObservation(role: string | undefined) {
  return role === "admin" || role === "professional";
}

export function socialReviewLabel(count: number) {
  return "Revisar sessão (" + count + (count === 1 ? " registro)" : " registros)");
}

export function describeSocialScene(band: number, scene: number): string | null {
  const selected = bands[band];
  if (!selected) return null;
  if (scene === alternativeScene) return selected[0] + " · Brincadeira sem tela";
  return selected[1][scene] ? selected[0] + " · " + selected[1][scene][0] + " · " + domains[scene][0] : null;
}

export const fresh: Session = { band: null, scene: 0, stage: "choose", records: {} };
export type Action =
  | { type: "age"; band: number }
  | { type: "open"; scene: number }
  | { type: "stage"; stage: Stage }
  | { type: "edit"; field: keyof TextNote; value: string }
  | { type: "toggle-modality"; modality: Modality }
  | { type: "reset" };
export function session(state: Session, action: Action): Session {
  switch (action.type) {
    case "age": return Object.keys(state.records).length || !bands[action.band] ? state : { ...state, band: action.band, scene: 0, stage: "choose" };
    case "open": return state.band === null || !describeSocialScene(state.band, action.scene) ? state : { ...state, scene: action.scene, stage: "prepare" };
    case "stage": return { ...state, stage: action.stage };
    case "reset": return fresh;
    case "edit":
    case "toggle-modality": {
      if (state.band === null) return state;
      const id = state.band + "/" + state.scene;
      const current = state.records[id] ?? blank;
      if (action.type === "toggle-modality" && !hasSocialResponse(current.condition)) return state;
      const entry = action.type === "edit" ? {
        ...current,
        [action.field]: action.value,
        ...(action.field === "condition" && !action.value.trim() ? { modalities: [] } : {}),
      } : {
        ...current,
        modalities: current.modalities.includes(action.modality)
          ? current.modalities.filter(value => value !== action.modality)
          : [...current.modalities, action.modality],
      };
      const records = { ...state.records, [id]: entry };
      if (!Object.values(entry).some(value => typeof value === "string" ? value.trim() : value.length)) delete records[id];
      return { ...state, records };
    }
  }
}

export function videoStamp(clip: number, time: number) {
  if (!Number.isFinite(time) || time < 0) return null;
  const seconds = Math.floor(time);
  const minutesPart = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secondsPart = String(seconds % 60).padStart(2, "0");
  return "Vídeo " + clip + " · " + minutesPart + ":" + secondsPart;
}
