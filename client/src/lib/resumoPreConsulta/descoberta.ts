import { getRemoteIntakeTemplate, type RemoteIntakeFormKind } from "@shared/remote-intake";

type Fonte = "family" | "school";

export interface AncoraDescoberta {
  fonte: Fonte;
  eventoId: string;
  data: string | null;
  campo: string;
  tipo: "resposta-formulario" | "registro-atribuido";
  texto: string;
  nomeInformado?: string;
  vinculoInformado?: string;
}

export interface DescobertaPreConsulta {
  ancoras: AncoraDescoberta[];
  faltam: Fonte[];
  /** Modelo que organiza a observação, nunca avalia uma diferença clínica. */
  pergunta: string;
}

const fontes = ["family", "school"] as const;
const camposRelevantes: Record<RemoteIntakeFormKind, readonly string[]> = {
  pre_consulta: ["chief_complaint", "development_history", "therapies_school"],
  pre_retorno: ["main_changes", "school_therapy_changes", "current_priorities"],
  school_report: ["main_difficulties", "attention_behavior", "academic_function", "communication_social", "supports"],
};

function obj(valor: unknown): Record<string, unknown> | undefined {
  return valor && typeof valor === "object" && !Array.isArray(valor)
    ? valor as Record<string, unknown> : undefined;
}

function textoLiteral(valor: unknown): string | undefined {
  return typeof valor === "string" && valor.trim().length > 0 ? valor : undefined;
}

function intencao(evento: unknown, remoto: boolean): AncoraDescoberta | null {
  const e = obj(evento);
  if (!e || typeof e.id !== "string" || !e.id.trim() || e.status !== "active") return null;
  const proveniencia = obj(e.provenance);
  const fonte = remoto ? e.provenanceSource : proveniencia?.source;
  const natureza = remoto ? e.provenanceKind : proveniencia?.kind;
  if (fonte !== "family" && fonte !== "school") return null;
  const payload = obj(remoto ? e.payload : e.data);
  if (!payload) return null;
  const data = typeof e.occurredAt === "string" && Number.isFinite(Date.parse(e.occurredAt)) ? e.occurredAt : null;
  const origem: Pick<AncoraDescoberta, "fonte" | "eventoId" | "data"> = { fonte, eventoId: e.id, data };

  if (e.eventType === "document" && natureza === "imported" && payload.documentKind === "remote_intake") {
    const formKind = payload.formKind;
    // Protocolo do formulário "v1" conhecido, já aceito no prontuário. O
    // tipo de respondente e o modelo devem corresponder à fonte estruturada.
    if (payload.respondentKind !== fonte || obj(payload.review)?.status !== "accepted") return null;
    if (fonte === "school" ? formKind !== "school_report" : formKind !== "pre_consulta" && formKind !== "pre_retorno") return null;
    const modelo = formKind as RemoteIntakeFormKind;
    if (payload.formId !== `remote-intake:${modelo}:v1`) return null;
    const content = obj(payload.content);
    const respostas = obj(content?.responses);
    const pessoa = obj(content?.respondent);
    for (const id of camposRelevantes[modelo]) {
      const texto = textoLiteral(respostas?.[id]);
      const campo = getRemoteIntakeTemplate(modelo).questions.find((q) => q.id === id);
      if (texto && campo) return {
        ...origem, texto, tipo: "resposta-formulario", campo: campo.label,
        nomeInformado: textoLiteral(pessoa?.name),
        vinculoInformado: textoLiteral(pessoa?.relationship),
      };
    }
  }

  if (e.eventType === "observation" && natureza === "reported") {
    const texto = textoLiteral(payload.valueText);
    if (texto) return {
      ...origem, tipo: "registro-atribuido", campo: "Relato registrado no prontuário", texto,
      nomeInformado: remoto ? undefined : textoLiteral(proveniencia?.sourceLabel),
    };
  }
  return null;
}

const perguntas = {
  ambas: "Em uma atividade parecida feita em casa e na escola nesta semana, o que a criança conseguiu fazer em cada lugar e que ajuda precisou para continuar?",
  family: "Na última vez que aconteceu a situação descrita pela família, o que a criança fez e que ajuda precisou para continuar?",
  school: "Na última vez que aconteceu a situação descrita pela escola, o que a criança fez e que ajuda precisou para continuar?",
};

export function montarDescoberta(eventos: unknown[], remoto = false): DescobertaPreConsulta {
  const atuais = new Map<Fonte, AncoraDescoberta>();
  const dataValida = (data: string | null): number => data ? Date.parse(data) : -Infinity;
  for (const evento of Array.isArray(eventos) ? eventos : []) {
    const ancora = intencao(evento, remoto);
    if (!ancora) continue;
    const atual = atuais.get(ancora.fonte);
    if (!atual || dataValida(ancora.data) > dataValida(atual.data)) atuais.set(ancora.fonte, ancora);
  }
  const ancoras = fontes.flatMap((fonte) => atuais.get(fonte) ?? []);
  const faltam = fontes.filter((fonte) => !atuais.has(fonte));
  const pergunta = ancoras.length === 2 ? perguntas.ambas : ancoras.length === 1 ? perguntas[ancoras[0].fonte] : "";
  return { ancoras, faltam, pergunta };
}
