// Nexo das cenas animadas de pragmática com a avaliação por faixa etária
// (ordem do Dr. Jadson, 12/12/2026): cada cena ligada à faixa, ao alvo
// pragmático, ao domínio/estação correspondente no Circuito Amanda 60 e ao
// registro de avaliação. Conteúdo aprovado para piloto pelo Dr. Jadson (13/12/2026);
// sem escore, norma, corte ou diagnóstico automático.
// Integração de 15/12/2026 (ordem do Dr. Jadson): a partir de 24 meses, a
// cena É uma estação da rota do Circuito Amanda 60 — a estação referencia a
// cena por este nexo (domínio de origem: linguagem) e a apresentação monta
// o componente real da Pragmática. Abaixo de 24 meses, a cena segue só no
// módulo, como observação mediada, sem virar estação de tela.
import { socialMindAgeBands } from "@shared/social-mind-contract";
import {
  pragmaticScenes, pragmaticScenesForAge, type PragmaticScene,
} from "./pragmaticScenes";

/** Domínios do Circuito Amanda 60 tocados pela pragmática. */
export type PragmaticNexusDomain = "linguagem" | "social";

export interface PragmaticSceneNexus {
  sceneId: string;
  title: string;
  band: { minMonths: number; maxMonths: number; label: string };
  target: string;
  /** Pragmática é linguagem em uso social: domínio primário + transversal. */
  primaryDomain: PragmaticNexusDomain;
  crossDomain: PragmaticNexusDomain;
  /** Estação correspondente na rota do Circuito Amanda 60. */
  circuitoStation: string;
  /** Onde a cena vive no app, sem desconfigurar o existente. */
  surface: string;
  mediated: boolean;
  /** Campos do registro de avaliação gerado ao salvar. */
  recordFields: readonly string[];
  /** Leitura registrada ao compreender, nas palavras do Dr. Jadson. */
  readingWhenUnderstood: string;
  approval: PragmaticScene["approval"];
}

export const PRAGMATIC_NEXUS_RECORD_FIELDS = [
  "cena (id, título e enredo)",
  "faixa etária da cena e idade em meses completos",
  "alvo pragmático da faixa",
  "pergunta literal da assistente",
  "compreensão: entendeu / parcialmente / não entendeu / não respondeu",
  "resposta literal da criança",
  "observação e contexto",
  "leitura estruturada para o médico, sem escore nem diagnóstico",
  "quem registrou e quando",
] as const;

function bandOf(scene: PragmaticScene) {
  const band = socialMindAgeBands.find(
    (candidate) => candidate.minMonths === scene.minMonths && candidate.maxMonths === scene.maxMonths,
  );
  if (!band) throw new Error(`Cena ${scene.id} fora das faixas etárias existentes.`);
  return band;
}

export function pragmaticSceneNexus(scene: PragmaticScene): PragmaticSceneNexus {
  const band = bandOf(scene);
  return {
    sceneId: scene.id,
    title: scene.title,
    band: { minMonths: band.minMonths, maxMonths: band.maxMonths, label: band.label },
    target: scene.target,
    primaryDomain: "linguagem",
    crossDomain: "social",
    circuitoStation: scene.mediated
      ? "Circuito Amanda 60 · observação mediada (linguagem/social), sem tela ao bebê — não vira estação de tela; segue no módulo Pragmática"
      : "Circuito Amanda 60 · estação de linguagem (pragmática) na rota, leitura transversal social",
    surface: "Aba Pragmática (/pragmatica), Mente Social (/social-mind) e estação do Circuito Amanda 60 (a partir de 24 meses)",
    mediated: scene.mediated,
    recordFields: PRAGMATIC_NEXUS_RECORD_FIELDS,
    readingWhenUnderstood:
      `Compreender indica pragmática minimamente preservada para a faixa ` +
      `(${band.minMonths}–${band.maxMonths} meses) neste alvo; não compreender ` +
      `nesta oportunidade não conclui déficit isoladamente.`,
    approval: scene.approval,
  };
}

/** Nexo completo do banco: uma entrada por cena, na ordem do banco. */
export const pragmaticNexus: readonly PragmaticSceneNexus[] =
  pragmaticScenes.map(pragmaticSceneNexus);

/** Cenas + nexo aplicáveis a uma idade em meses completos. */
export function pragmaticNexusForAge(months: number): readonly PragmaticSceneNexus[] {
  return pragmaticScenesForAge(months).map(pragmaticSceneNexus);
}

/** Resumo por faixa para conferência clínica e documentação. */
export function pragmaticNexusByBand() {
  return socialMindAgeBands.map((band) => {
    const scenes = pragmaticNexusForAge(band.minMonths);
    return {
      band: { minMonths: band.minMonths, maxMonths: band.maxMonths, label: band.label },
      sceneCount: scenes.length,
      mediated: band.minMonths < 24,
      targets: scenes.map((nexus) => nexus.target),
      titles: scenes.map((nexus) => nexus.title),
    };
  });
}
