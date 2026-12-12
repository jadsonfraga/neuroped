import type { ScaleResponseItem } from "@/lib/scaleResponseReport";

/**
 * Converte o texto que a própria ferramenta já gera (registro, síntese,
 * resumo factual) em itens pergunta/resposta para o SaveToPatient.
 *
 * O texto é gravado literalmente: nenhuma linha é reescrita, resumida ou
 * reinterpretada. Textos longos são divididos em partes, sempre em quebra de
 * linha, para caber no limite por resposta da API (32.000 caracteres).
 */
export const TOOL_REPORT_PART_LIMIT = 30_000;

export interface ToolReportSection {
  label: string;
  text: string;
}

function splitByLines(text: string, limit: number): string[] {
  if (text.length <= limit) return [text];
  const parts: string[] = [];
  let current = "";
  for (const line of text.split("\n")) {
    const candidate = current ? `${current}\n${line}` : line;
    if (candidate.length <= limit) {
      current = candidate;
      continue;
    }
    if (current) parts.push(current);
    // Linha isolada maior que o limite: corta em blocos fixos, sem perder texto.
    let rest = line;
    while (rest.length > limit) {
      parts.push(rest.slice(0, limit));
      rest = rest.slice(limit);
    }
    current = rest;
  }
  if (current) parts.push(current);
  return parts;
}

export function buildToolReportItems(
  sections: ToolReportSection[],
  limit = TOOL_REPORT_PART_LIMIT,
): ScaleResponseItem[] {
  const items: ScaleResponseItem[] = [];
  for (const section of sections) {
    const text = section.text.trim();
    if (!text) continue;
    const parts = splitByLines(text, limit);
    parts.forEach((part, index) => {
      items.push({
        question: parts.length === 1 ? section.label : `${section.label} (parte ${index + 1} de ${parts.length})`,
        answer: part,
      });
    });
  }
  return items;
}

export interface ToolProntuarioConfig {
  toolName: string;
  instrumentId: string;
  instrumentVersion: string;
}

export const SONDA_DEZ_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "Sonda 10 — aplicação digital guiada",
  instrumentId: "sonda-dez-digital",
  instrumentVersion: "sonda-dez-digital-registro",
};

export const OBSERVACAO_SOCIAL_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "Observação social",
  instrumentId: "observacao-social",
  instrumentVersion: "observacao-social-sintese",
};

export const EON_DIGITAL_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "EON Digital",
  instrumentId: "eon-digital",
  instrumentVersion: "eon-digital-registro",
};

export const RECONHECIMENTO_VISUAL_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "Reconhecimento visual",
  instrumentId: "reconhecimento-visual",
  instrumentVersion: "reconhecimento-visual-registro",
};

export const ARENA_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "Arena NeuroPad",
  instrumentId: "neuropad-arena",
  instrumentVersion: "neuropad-arena-leitura",
};

export const OBS10_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "OBS-10 — pré-consulta observacional",
  instrumentId: "obs10-pre-consulta",
  instrumentVersion: "obs10-registro",
};

export const AMANDA_PRONTUARIO: ToolProntuarioConfig = {
  toolName: "Observação direta — Amanda",
  instrumentId: "amanda-observacao-direta",
  instrumentVersion: "amanda-previa-achados",
};
