// ============================================================================
// evolucaoEscalas/evolucao.ts — séries de evolução e alertas (APOIO AO MÉDICO)
// ----------------------------------------------------------------------------
// Entrada: resultados salvos (formato local ou LIVE). Saída: por instrumento,
// pontos ordenados no tempo, faixa do classificador do app e alertas.
// Regras (todas rotuladas como apoio, nunca decisão):
//  • mudança de faixa entre aplicações consecutivas (piora/melhora);
//  • variação expressiva ≥ limiar da amplitude do instrumento (padrão 20%,
//    LIMIAR DE TRIAGEM DO APP, NÃO validado psicometricamente; ajustável);
//  • versão ausente, divergente ou contraditória → sem comparação;
//  • identificadores ou fontes explícitas diferentes → sem comparação;
//  • escore fora do intervalo documentado → excluído e sinalizado;
//  • intervalo < 14 dias entre aplicações → aviso de comparabilidade.
// Instrumentos fora do registro ficam "pendentes": só listagem, sem alerta.
// ============================================================================
import { formatIsoDateBr } from "../clinicalDate";
import { faixasDe, instrumentoDe, rankDaFaixa, type InstrumentoEvolucao } from "./registro";

export type NivelAlerta = "atencao" | "informativo";

export type MotivoComparacaoBloqueada =
  | "versao-ausente" | "versao-diferente" | "versao-conflitante"
  | "instrumento-incompativel" | "fontes-diferentes" | "aplicacao-intermediaria";

export interface AlertaEvolucao {
  codigo: MotivoComparacaoBloqueada | "piora-de-faixa" | "melhora-de-faixa" | "variacao-expressiva" | "escore-fora-do-intervalo" | "intervalo-curto";
  nivel: NivelAlerta;
  mensagem: string;
  /** Data (ISO) da aplicação a que o alerta se refere. */
  data: string;
}

export interface PontoEvolucao {
  id: string;
  data: string; // ISO
  escore: number;
  faixa: string;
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
  aplicacoes: { data: string; escore: number | null }[];
  motivo: string;
}

export interface OpcoesEvolucao {
  /** Fração da amplitude (0–1) para "variação expressiva". Padrão 0,2. */
  limiarAmplitude?: number;
}

export const AVISO_APOIO =
  "As faixas são referências atuais do app. Comparar números exige versões registradas compatíveis e não confirma que informante, contexto, método ou completude sejam equivalentes. Não substituem o julgamento do médico, não indicam causa nem conduta.";

export const LIMIAR_PADRAO = 0.2;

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
const MOTIVOS: Record<MotivoComparacaoBloqueada, string> = {
  "versao-ausente": "a versão não foi registrada em uma ou ambas as aplicações",
  "versao-diferente": "as versões registradas são diferentes",
  "versao-conflitante": "há versões conflitantes nos metadados da aplicação",
  "instrumento-incompativel": "os identificadores registrados não coincidem",
  "fontes-diferentes": "as fontes registradas são diferentes",
  "aplicacao-intermediaria": "há aplicação intermediária sem escore aproveitável",
};

function bloqueio(antes: MetadadosComparacao, depois: MetadadosComparacao): MotivoComparacaoBloqueada | null {
  if (antes.versaoConflitante || depois.versaoConflitante) return "versao-conflitante";
  if (!antes.versao || !depois.versao) return "versao-ausente";
  if (antes.versao !== depois.versao) return "versao-diferente";
  if (antes.instrumentoId && depois.instrumentoId && antes.instrumentoId !== depois.instrumentoId) return "instrumento-incompativel";
  if (antes.fonte && depois.fonte && antes.fonte !== depois.fonte) return "fontes-diferentes";
  return null;
}

function fmt(iso: string): string {
  return formatIsoDateBr(iso) ?? "data não registrada";
}
const DIA = 86_400_000;

export function calcularEvolucao(resultados: unknown[], opcoes: OpcoesEvolucao = {}): { series: SerieEvolucao[]; pendentes: PendenteEvolucao[] } {
  const limiar = opcoes.limiarAmplitude ?? LIMIAR_PADRAO;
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
        aplicacoes: ordenadas.map((r) => ({ data: dataDe(r), escore: escoreDe(r) })),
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
        id: s(r.id) || `${inst.id}-${pontos.length + 1}`, data, escore, faixa: inst.faixa(escore),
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
        const ra = rankDaFaixa(inst, pontoAnterior.faixa);
        const rb = rankDaFaixa(inst, ponto.faixa);
        if (rb !== ra) {
          const piorou = inst.maiorEhPior ? rb > ra : rb < ra;
          alertas.push({
            codigo: piorou ? "piora-de-faixa" : "melhora-de-faixa",
            nivel: piorou ? "atencao" : "informativo",
            data,
            mensagem: `${inst.nome}: faixa mudou de "${pontoAnterior.faixa}" (${pontoAnterior.escore}) para "${ponto.faixa}" (${escore}) entre ${fmt(pontoAnterior.data)} e ${fmt(data)}.`,
          });
        }
        if (inst.minimo !== undefined && inst.maximo !== undefined) {
          const amp = inst.maximo - inst.minimo;
          if (amp > 0 && Math.abs(escore - pontoAnterior.escore) / amp >= limiar) {
            alertas.push({
              codigo: "variacao-expressiva",
              nivel: "informativo",
              data,
              mensagem: `${inst.nome}: diferença aritmética de ${escore - pontoAnterior.escore > 0 ? "+" : ""}${escore - pontoAnterior.escore} pontos (≥ ${Math.round(limiar * 100)}% da amplitude ${inst.minimo}–${inst.maximo}) entre ${fmt(pontoAnterior.data)} e ${fmt(data)}. Este limiar não comprova melhora, piora ou mudança clínica.`,
            });
          }
        }
      }
      pontos.push(ponto);
      anterior = { ponto, meta };
      lacuna = false;
    }

    if (pontos.length || alertas.length) {
      series.push({ instrumento: inst, pontos, alertas, cortes: faixasDe(inst).slice(1) });
    } else {
      pendentes.push({ nome: g.nome, aplicacoes: ordenadas.map((r) => ({ data: dataDe(r), escore: null })), motivo: "Nenhuma aplicação com escore salvo; nada a comparar." });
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
