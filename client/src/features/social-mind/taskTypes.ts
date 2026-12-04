export type Subdomain = "receptive" | "expressive" | "cognitive" | "affective";
export type Domain = "pragmatics" | "theory-of-mind";
export type Complexity = 1 | 2 | 3 | 4 | 5;
export type Language = "initial" | "functional" | "extended";
export type Modality = "visual" | "oral" | "gesture" | "aac" | "object" | "mixed";
export type ControlKind = "language" | "memory" | "reality" | "access" | "attention";
export type ControlResult = "pass" | "fail" | "not-tested";
export type Outcome = "spontaneous" | "independent" | "repeated" | "prompted" |
  "not-demonstrated" | "not-evaluable" | "refused" | "not-administered";
export type SceneIcon = "talk" | "look" | "feel" | "think" | "help" | "box" | "ball" |
  "book" | "draw" | "group" | "door" | "gift" | "phone" | "game" | "clock";
export interface SceneVisual {
  left: string;
  center: string;
  right: string;
}

export interface TaskSeed {
  id: string;
  title: string;
  skill: string;
  subdomain: Subdomain;
  complexity: Complexity;
  language: Language;
  frames: readonly { scene: string; icon: SceneIcon; visual?: SceneVisual }[];
  instruction: string;
  accessibleInstruction: string;
  options?: readonly string[];
  optionVisuals?: readonly string[];
  correctOption?: number;
  expected: string;
  alternatives: string;
  controls: readonly { kind: ControlKind; prompt: string; expected: string }[];
  mediation: string;
  materials?: string;
}

export interface SocialMindTask extends TaskSeed {
  domain: Domain;
  kind: "direct" | "observation";
  minMonths: number;
  maxMonths: number;
  modalities: readonly Modality[];
}

export interface PatientProfile {
  support: "level-1" | "level-2" | "unknown";
  language: Language | "unknown";
  modality?: Modality;
}

export interface TaskFilters {
  domain?: Domain;
  subdomain?: Subdomain;
  complexity?: Complexity;
  language?: Language;
  modality?: Modality;
}

export interface AssessmentEntry {
  taskId: string;
  outcome: Outcome;
  modality: Modality;
  response: string;
  mediation: string;
  interference: string;
  notes: string;
  controlResults: readonly ControlResult[];
  presentation?: "standard" | "simplified";
  sceneReplays?: number;
}
