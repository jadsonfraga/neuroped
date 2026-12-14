// ============================================================================
// consultaProsa.ts — itens 2 e 3: PRÉ em prosa clínica e resumo
// pós-consulta para a família. Módulo puro e determinístico.
// ----------------------------------------------------------------------------
// Regras (não negociáveis):
//  - só campos já registrados/aprovados entram no texto; campo vazio vira
//    [FALTANTE: ...], nunca conteúdo inventado;
//  - contradições entre fontes ficam lado a lado, sem concluir divergência;
//  - nenhum diagnóstico, dose, promessa de cura/resultado ou conduta nova
//    é gerado pelo app; o validador barra esses termos no texto da família;
//  - fluxo rascunho → revisão → aprovação → liberação manual, com trilha
//    quem/quando; editar invalida a aprovação; cópia/exportação só após
//    aprovação; nada é enviado automaticamente e nenhum PDF é gerado aqui.
// ============================================================================
import { findForbiddenInterpretation, findForbiddenPromiseOrDose } from "../../../shared/family-portal";

export interface CampoRegistrado {
  rotulo: string;
  valor?: string | null;
  fonte?: string;
}

export interface ContradicaoRegistrada {
  rotulo: string;
  valores: { fonte: string; valor: string }[];
}

export interface EntradaPreConsulta {
  pacienteNome?: string;
  idade?: string;
  campos: CampoRegistrado[];
  contradicoes?: ContradicaoRegistrada[];
  pendencias?: string[];
  perguntas?: string[];
}

const t = (s: unknown): string => (typeof s === "string" ? s.trim() : "");
const frase = (s: string): string => (/[.!?]$/.test(s) ? s : `${s}.`);

/**
 * PRÉ em prosa clínica formal, em primeira pessoa, para revisão do médico.
 * Não é conduta nem conclusão: organiza o que já está registrado.
 */
export function gerarPreConsultaProsa(e: EntradaPreConsulta): string {
  const L: string[] = [];
  L.push("PRÉ-CONSULTA — RASCUNHO PARA REVISÃO MÉDICA");
  L.push("Texto montado apenas com campos já registrados. Não é conduta, não contém conclusão diagnóstica e nenhum PDF foi gerado.");
  L.push("");
  const quem = [t(e.pacienteNome), t(e.idade)].filter(Boolean).join(", ");
  L.push(
    quem
      ? `Considero, para a consulta de ${quem}, o que já se encontra registrado no prontuário, a fim de orientar a minha revisão antes do atendimento.`
      : "Considero, para esta consulta, o que já se encontra registrado no prontuário, a fim de orientar a minha revisão antes do atendimento.",
  );
  L.push("");
  for (const campo of e.campos) {
    const valor = t(campo.valor);
    if (valor) {
      L.push(`Registro, quanto a ${campo.rotulo.toLowerCase()}: ${frase(valor)}${campo.fonte ? ` (fonte registrada: ${campo.fonte})` : ""}`);
    } else {
      L.push(`[FALTANTE: ${campo.rotulo} — sem registro; não preencher por inferência.]`);
    }
  }
  for (const c of e.contradicoes ?? []) {
    L.push("");
    L.push(`Quanto a ${c.rotulo.toLowerCase()}, preservo os registros lado a lado, sem concluir divergência:`);
    for (const v of c.valores) L.push(`- ${v.fonte}: ${frase(t(v.valor))}`);
    L.push("Decidirei na consulta o que perguntar para compreender cada contexto.");
  }
  const pendencias = (e.pendencias ?? []).map(t).filter(Boolean);
  if (pendencias.length) {
    L.push("");
    L.push("Indico conferir, antes ou durante a consulta, as seguintes pendências registradas:");
    for (const p of pendencias) L.push(`- ${frase(p)}`);
  }
  const perguntas = (e.perguntas ?? []).map(t).filter(Boolean);
  if (perguntas.length) {
    L.push("");
    L.push("Perguntas sugeridas (sugestão, não é conduta; escolherei o que fizer sentido):");
    for (const p of perguntas) L.push(`- ${p}`);
  }
  L.push("");
  L.push("Este rascunho aguarda a minha revisão e aprovação. Nada foi liberado ou enviado.");
  return L.join("\n");
}

export interface EntradaPosConsulta {
  pacienteNome?: string;
  /** Somente campos já registrados e aprovados pelo médico. */
  campos: CampoRegistrado[];
}

export interface ResumoPosConsulta {
  texto: string;
  violacoes: string[];
}

/** Valida texto livre para a família: sem promessa, dose ou diagnóstico novo. */
export function validarTextoFamilia(texto: string): string[] {
  const violacoes: string[] = [];
  const interpretacao = findForbiddenInterpretation(texto);
  if (interpretacao) violacoes.push(`diagnóstico/classificação: "${interpretacao}"`);
  const promessaDose = findForbiddenPromiseOrDose(texto);
  if (promessaDose) violacoes.push(`promessa de cura/resultado ou dose: "${promessaDose}"`);
  return violacoes;
}

/**
 * Resumo pós-consulta em linguagem simples, só de campos aprovados.
 * Se algum campo contiver termo barrado, ele aparece marcado e a
 * liberação fica travada até o médico corrigir — nada sai sozinho.
 */
export function gerarResumoPosConsultaFamilia(e: EntradaPosConsulta): ResumoPosConsulta {
  const L: string[] = [];
  L.push("RESUMO DA CONSULTA — RASCUNHO PARA REVISÃO DO MÉDICO");
  L.push("");
  L.push(
    t(e.pacienteNome)
      ? `Olá! Este é um resumo simples da consulta de ${t(e.pacienteNome)}, para vocês guardarem e relerem com calma.`
      : "Olá! Este é um resumo simples da consulta, para vocês guardarem e relerem com calma.",
  );
  for (const campo of e.campos) {
    const valor = t(campo.valor);
    L.push("");
    L.push(`${campo.rotulo}:`);
    L.push(valor ? frase(valor) : "[FALTANTE: sem registro aprovado para este item.]");
  }
  L.push("");
  L.push("Se surgir alguma dúvida, anotem e tragam para a próxima consulta. Em emergência, procurem atendimento imediato ou liguem 192 (SAMU).");
  L.push("Este texto é um rascunho: nada foi enviado automaticamente. Ele só é liberado após a revisão e a aprovação do médico.");
  const texto = L.join("\n");
  return { texto, violacoes: validarTextoFamilia(texto) };
}

// ── Fluxo rascunho → revisão → aprovação → liberação manual ────────────────

export type TipoDocumentoConsulta = "pre" | "pos";
export type EstadoDocumentoConsulta = "rascunho" | "revisao" | "aprovado" | "liberado";

export interface RegistroTrilha {
  acao: "criado" | "editado" | "revisao" | "aprovado" | "liberado";
  quem: string;
  quando: string;
}

export interface DocumentoConsulta {
  tipo: TipoDocumentoConsulta;
  texto: string;
  estado: EstadoDocumentoConsulta;
  trilha: RegistroTrilha[];
  aprovacao: { quem: string; quando: string; hash: string } | null;
}

/** Hash determinístico (FNV-1a) que amarra a aprovação ao texto aprovado. */
export function hashTexto(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i += 1) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function criarDocumento(tipo: TipoDocumentoConsulta, texto: string, quem: string, quando: string): DocumentoConsulta {
  return { tipo, texto, estado: "rascunho", trilha: [{ acao: "criado", quem, quando }], aprovacao: null };
}

/** Editar sempre volta a rascunho e invalida qualquer aprovação anterior. */
export function editarDocumento(doc: DocumentoConsulta, novoTexto: string, quem: string, quando: string): DocumentoConsulta {
  if (novoTexto === doc.texto) return doc;
  return {
    ...doc,
    texto: novoTexto,
    estado: "rascunho",
    aprovacao: null,
    trilha: [...doc.trilha, { acao: "editado", quem, quando }],
  };
}

export function enviarParaRevisao(doc: DocumentoConsulta, quem: string, quando: string): DocumentoConsulta {
  if (doc.estado !== "rascunho") throw new Error("Só um rascunho pode ser enviado para revisão.");
  if (!doc.texto.trim()) throw new Error("Texto vazio não pode ir para revisão.");
  return { ...doc, estado: "revisao", trilha: [...doc.trilha, { acao: "revisao", quem, quando }] };
}

export function aprovarDocumento(doc: DocumentoConsulta, quem: string, quando: string): DocumentoConsulta {
  if (doc.estado !== "revisao") throw new Error("Aprovação exige revisão prévia: envie o rascunho para revisão antes de aprovar.");
  return {
    ...doc,
    estado: "aprovado",
    aprovacao: { quem, quando, hash: hashTexto(doc.texto) },
    trilha: [...doc.trilha, { acao: "aprovado", quem, quando }],
  };
}

/** Cópia/exportação só após aprovação do texto exato (hash confere). */
export function podeCopiar(doc: DocumentoConsulta): boolean {
  return (doc.estado === "aprovado" || doc.estado === "liberado")
    && doc.aprovacao !== null
    && doc.aprovacao.hash === hashTexto(doc.texto);
}

/**
 * Liberação é sempre manual e só após aprovação. No resumo da família,
 * o validador barra promessa de cura/resultado, dose e diagnóstico novo.
 * Liberar não envia nada: apenas destrava a cópia para o médico usar.
 */
export function liberarDocumento(doc: DocumentoConsulta, quem: string, quando: string): DocumentoConsulta {
  if (!podeCopiar(doc)) throw new Error("Liberação exige aprovação prévia do texto exato. Revise e aprove antes de liberar.");
  if (doc.tipo === "pos") {
    const violacoes = validarTextoFamilia(doc.texto);
    if (violacoes.length) {
      throw new Error(`Texto da família barrado pelo validador (${violacoes.join("; ")}). Corrija promessa de cura/resultado, dose ou diagnóstico antes de liberar.`);
    }
  }
  return { ...doc, estado: "liberado", trilha: [...doc.trilha, { acao: "liberado", quem, quando }] };
}
