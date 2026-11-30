// ============================================================================
// evolucaoEscalas/evolucao.ts — séries de evolução e alertas (APOIO AO MÉDICO)
// ----------------------------------------------------------------------------
// Entrada: resultados salvos (formato local ou LIVE). Saída: por instrumento,
// pontos ordenados no tempo, faixa do classificador do app e alertas.
// Regras (todas rotuladas como apoio, nunca decisão):
//  • mudança de faixa entre aplicações consecutivas (piora/melhora);
//  • versão ausente, divergente ou contraditória → sem comparação;
//  • identificadores divergentes ou fonte informante indeterminada/distinta → sem comparação;
//  • escore fora do intervalo documentado → excluído e sinalizado;
//  • intervalo < 14 dias entre aplicações → aviso de comparabilidade.
// Instrumentos fora do registro ficam "pendentes": só listagem, sem alerta.
// ============================================================================
import { formatIsoDateBr } from "../clinicalDate";
import { faixasDe, instrumentoDe, rankDaFaixa, type InstrumentoEvolucao } from "./registro";

export type NivelAlerta = "atencao" | "informativo";

export type MotivoComparacaoBloqueada =
  | "versao-ausente" | "versao-diferente" | "versao-conflitante"
  | "instrumento-incompativel" | "fonte-indeterminada" | "fontes-diferentes" | "aplicacao-intermediaria";

export interface AlertaEvolucao {
  codigo: MotivoComparacaoBloqueada | "piora-de-faixa" | "melhora-de-faixa" | "escore-fora-do-intervalo" | "intervalo-curto";
  nivel: NivelAlerta;
  mensagem: string;
  /** Data (ISO) da aplicação a que o alerta se refere. */
  data: string;
}

export interface PontoEvolucao {
  id: string;
  data: string; // ISO
  escore: number;
  faixa: string | null;
  versao: string;
  versaoConflitante: boolean;
  fonte: string;
  /** Diferença aritmética para a aplicação adjacente, quando comparável. */
  delta: number | null;
}

export interface SerieEvolucao {
  instrumento: InstrumentoEvolucao;
  pontos: PontoEvolucao[];
  alertas: AlertaEvolucao[];
  /** Pontos de corte (primeiro escore de cada faixa, exceto a primeira) para linhas de referência. */
  cortes: { nome: string; deEscore: number }[];
}

export interface PendenteEvolucao {
  nome: string;
  aplicacoes: (Pick<PontoEvolucao, "data" | "versao" | "versaoConflitante" | "fonte"> & { escore: number | null })[];
  motivo: string;
}

export const AVISO_APOIO =
  "As faixas são referências atuais do app. Comparar números exige versões registradas compatíveis e não confirma que informante, contexto, método ou completude sejam equivalentes. Não substituem o julgamento do médico, não indicam causa nem conduta.";

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}
const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function nomeDe(r: Record<string, unknown>): string {
  const payload = isRecord(r.payload) ? r.payload : null;
  return s(payload?.title) || s(r.scaleName) || s(r.scale_name) || s(r.instrumentName) || s(r.instrumentId) || "Instrumento";
}
function dataDe(r: Record<string, unknown>): string {
  return s(r.appliedAt) || s(r.applicationDate) || s(r.createdAt) || s(r.applied_at);
}
function escoreDe(r: Record<string, unknown>): number | null {
  const v = r.totalScore ?? r.total_score ?? r.score;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function metadadosDe(r: Record<string, unknown>) {
  const versoes = [...new Set([r.instrumentVersion, r.instrument_version, r.scaleVersion, r.scale_version].map(s).filter(Boolean))];
  return {
    versao: versoes.length === 1 ? versoes[0] : "",
    versaoConflitante: versoes.length > 1,
    instrumentoId: s(r.instrumentId) || s(r.instrument_id) || s(r.scaleId) || s(r.scale_id),
    fonte: s(r.provenanceSource) || s(r.provenance_source),
  };
}

type MetadadosComparacao = ReturnType<typeof metadadosDe>;
// Categoria de procedência humana não certifica a identidade de quem respondeu.
const FONTES_INFORMANTES = new Set(["patient", "family", "school", "therapist", "clinician"]);
const MOTIVOS: Record<MotivoComparacaoBloqueada, string> = {
  "versao-ausente": "a versão não foi registrada em uma ou ambas as aplicações",
  "versao-diferente": "as versões registradas são diferentes",
  "versao-conflitante": "há versões conflitantes nos metadados da aplicação",
  "instrumento-incompativel": "os identificadores registrados não coincidem",
  "fonte-indeterminada": "uma ou ambas as aplicações não registram uma categoria de informante",
  "fontes-diferentes": "as fontes registradas são diferentes",
  "aplicacao-intermediaria": "há aplicação intermediária sem escore aproveitável",
};

function bloqueio(antes: MetadadosComparacao, depois: MetadadosComparacao): MotivoComparacaoBloqueada | null {
  if (antes.versaoConflitante || depois.versaoConflitante) return "versao-conflitante";
  if (!antes.versao || !depois.versao) return "versao-ausente";
  if (antes.versao !== depois.versao) return "versao-diferente";
  if (antes.instrumentoId && depois.instrumentoId && antes.instrumentoId !== depois.instrumentoId) return "instrumento-incompativel";
  if (!FONTES_INFORMANTES.has(antes.fonte) || !FONTES_INFORMANTES.has(depois.fonte)) return "fonte-indeterminada";
  if (antes.fonte !== depois.fonte) return "fontes-diferentes";
  return null;
}

function aplicacaoPendente(r: Record<string, unknown>) {
  const { versao, versaoConflitante, fonte } = metadadosDe(r);
  return { data: dataDe(r), escore: escoreDe(r), versao, versaoConflitante, fonte };
}

function fmt(iso: string): string {
  return formatIsoDateBr(iso) ?? "data não registrada";
}
const DIA = 86_400_000;

export function calcularEvolucao(resultados: unknown[]): { series: SerieEvolucao[]; pendentes: PendenteEvolucao[] } {
  const linhas = (Array.isArray(resultados) ? resultados : []).filter(isRecord);
  const grupos = new Map<string, { inst: InstrumentoEvolucao | null; nome: string; linhas: Record<string, unknown>[] }>();
  for (const r of linhas) {
    const nome = nomeDe(r);
    const inst = instrumentoDe(`${nome} ${metadadosDe(r).instrumentoId}`);
    const chave = inst ? inst.id : `pendente:${nome.toLowerCase()}`;
    const g = grupos.get(chave) ?? { inst, nome, linhas: [] };
    g.linhas.push(r);
    grupos.set(chave, g);
  }

  const series: SerieEvolucao[] = [];
  const pendentes: PendenteEvolucao[] = [];

  for (const g of grupos.values()) {
    const ordenadas = [...g.linhas].sort((a, b) => dataDe(a).localeCompare(dataDe(b)));
    if (!g.inst) {
      pendentes.push({
        nome: g.nome,
        aplicacoes: ordenadas.map(aplicacaoPendente),
        motivo: "Sem regra de evolução validada no app (faixas e pontos de corte não registrados). Escores listados sem gráfico nem alerta.",
      });
      continue;
    }
    const inst = g.inst;
    const alertas: AlertaEvolucao[] = [];
    const pontos: PontoEvolucao[] = [];
    let anterior: { ponto: PontoEvolucao; meta: MetadadosComparacao } | null = null;
    let lacuna = false;
    const interromper = () => {
      lacuna ||= anterior !== null;
      anterior = null;
    };

    for (const r of ordenadas) {
      const data = dataDe(r);
      const escore = escoreDe(r);
      if (escore === null) { interromper(); continue; } // sem escore salvo: nunca inventar
      const foraMin = inst.minimo !== undefined && escore < inst.minimo;
      const foraMax = inst.maximo !== undefined && escore > inst.maximo;
      if (foraMin || foraMax) {
        alertas.push({ codigo: "escore-fora-do-intervalo", nivel: "atencao", data, mensagem: `Escore ${escore} fora do intervalo documentado (${inst.minimo ?? "…"}–${inst.maximo ?? "…"}) em ${fmt(data)}; aplicação excluída do gráfico. Conferir o registro.` });
        interromper();
        continue;
      }
      const meta = metadadosDe(r);
      const ponto: PontoEvolucao = {
        id: s(r.id) || `${inst.id}-${pontos.length + 1}`, data, escore, faixa: meta.versao && !meta.versaoConflitante ? inst.faixa(escore) : null,
        versao: meta.versao, versaoConflitante: meta.versaoConflitante, fonte: meta.fonte, delta: null,
      };
      const motivo = lacuna ? "aplicacao-intermediaria" : anterior ? bloqueio(anterior.meta, meta) : null;
      if (motivo) {
        alertas.push({
          codigo: motivo, nivel: "informativo", data,
          mensagem: `Comparação bloqueada em ${fmt(data)}: ${MOTIVOS[motivo]}. Escores mantidos sem variação calculada.`,
        });
      } else if (anterior) {
        const pontoAnterior = anterior.ponto;
        ponto.delta = escore - pontoAnterior.escore;
        const dias = (new Date(data).getTime() - new Date(pontoAnterior.data).getTime()) / DIA;
        if (Number.isFinite(dias) && dias < 14) {
          alertas.push({ codigo: "intervalo-curto", nivel: "informativo", data, mensagem: `Apenas ${Math.max(0, Math.round(dias))} dia(s) entre as aplicações de ${fmt(pontoAnterior.data)} e ${fmt(data)}: efeito de repetição e recorte do respondente podem pesar.` });
        }
        const ra = pontoAnterior.faixa === null ? -1 : rankDaFaixa(inst, pontoAnterior.faixa);
        const rb = ponto.faixa === null ? -1 : rankDaFaixa(inst, ponto.faixa);
        if (ra >= 0 && rb >= 0 && rb !== ra) {
          const piorou = inst.maiorEhPior ? rb > ra : rb < ra;
          alertas.push({
            codigo: piorou ? "piora-de-faixa" : "melhora-de-faixa",
            nivel: piorou ? "atencao" : "informativo",
            data,
            mensagem: `${inst.nome}: faixa mudou de "${pontoAnterior.faixa}" (${pontoAnterior.escore}) para "${ponto.faixa}" (${escore}) entre ${fmt(pontoAnterior.data)} e ${fmt(data)}.`,
          });
        }
      }
      pontos.push(ponto);
      anterior = { ponto, meta };
      lacuna = false;
    }

    if (pontos.length || alertas.length) {
      series.push({ instrumento: inst, pontos, alertas, cortes: faixasDe(inst).slice(1) });
    } else {
      pendentes.push({ nome: g.nome, aplicacoes: ordenadas.map(aplicacaoPendente), motivo: "Nenhuma aplicação com escore salvo; nada a comparar." });
    }
  }

  series.sort((a, b) => a.instrumento.nome.localeCompare(b.instrumento.nome));
  return { series, pendentes };
}

/** Só produz trechos com ligação válida; os demais pontos continuam na tabela. */
export function trechosComparaveis(pontos: readonly PontoEvolucao[]): number[][] {
  const trechos: number[][] = [];
  for (let indice = 1; indice < pontos.length; indice += 1) {
    if (pontos[indice].delta === null) continue;
    const ultimo = trechos[trechos.length - 1];
    if (ultimo?.[ultimo.length - 1] === indice - 1) ultimo.push(indice);
    else trechos.push([indice - 1, indice]);
  }
  return trechos;
}
