/** Proveniência registrada na aplicação; não certifica quem respondeu. */
const texto = (v: unknown): string => typeof v === "string" ? v.trim() : "";

export function metadadosDaAplicacao(r: Record<string, unknown>) {
  const versoes = [...new Set([r.instrumentVersion, r.instrument_version, r.scaleVersion, r.scale_version].map(texto).filter(Boolean))];
  return {
    versao: versoes.length === 1 ? versoes[0] : "",
    versaoConflitante: versoes.length > 1,
    fonte: texto(r.provenanceSource) || texto(r.provenance_source),
  };
}

const LABEL_FONTE: Readonly<Record<string, string>> = {
  patient: "Paciente", family: "Família", school: "Escola", therapist: "Terapeuta",
  clinician: "Profissional", instrument: "Instrumento", document: "Documento", system: "Sistema",
};

export function nomeDaFonte(fonte: string): string {
  return fonte ? (Object.hasOwn(LABEL_FONTE, fonte) ? LABEL_FONTE[fonte] : "Outra fonte registrada") : "Não informada";
}

export function nomeDaVersao(m: { versao?: string; versaoConflitante?: boolean }): string {
  return m.versaoConflitante ? "Conflitante" : m.versao || "Não registrada";
}
