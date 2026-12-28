// ============================================================================
// client/src/lib/laudo/doutrina.ts — QA da prosa do laudo (equiv. a L.qa)
// ----------------------------------------------------------------------------
// Aplica os GUARDA-CORPOS do template PANT por VERIFICAÇÃO, não por confiança:
//   • CID-10 e CID-11 sempre em paralelo (capa + cada linha de diagnóstico)
//   • sem conector/perfumaria de IA ("vale ressaltar", "ademais", ...)
//   • sem escore inventado / "(est.)"
//   • seções essenciais presentes (Diagnósticos, Plano, Acompanhamento, Síntese)
// Retorna { aprovado, violacoes } — use no gate/teste antes de emitir o PDF.
// ============================================================================
import type { Laudo, LaudoSecao } from "./types";
import { blocoEmTexto } from "./paraTexto";

// Conectores e marcadores de IA vetados pela doutrina (caixa-insensível).
const CONECTORES_VETADOS = [
  "vale ressaltar", "vale destacar", "vale lembrar", "ademais", "outrossim",
  "neste sentido", "nesse sentido", "dessa forma", "desta forma", "em suma",
  "em síntese,", "neste contexto", "nesse contexto", "por fim,", "cabe ressaltar",
  "é importante notar", "nota-se que", "convém salientar", "salienta-se",
];

const CID10 = /\b[A-Z]\d{2}(\.\d+)?\b/;          // ex.: F84.0
const CID11 = /\b\d[A-Z]\d{2}(\.\d+)?\b/;        // ex.: 6A02.0

function textoDaSecao(s: LaudoSecao): string {
  // Extração ÚNICA, idêntica à do texto emitido: cada bloco entra pela
  // mesma composição de `laudoParaTexto` (`blocoEmTexto`). A extração
  // anterior montava os blocos à mão e descartava o `inicial` dos blocos
  // "p" — como a varredura é por substring, descartar texto não cria
  // falso positivo; cria CEGUEIRA: um conector vetado sentado no
  // `inicial` ("Vale ressaltar que o plano…") está no laudo emitido e
  // era invisível ao QA, que aprovava o que deveria reprovar. Com a
  // composição única, o QA julga exatamente o texto que será emitido.
  const out: string[] = [s.titulo];
  for (const b of s.blocos) out.push(blocoEmTexto(b));
  return out.join("\n");
}

export interface ResultadoDoutrina {
  aprovado: boolean;
  violacoes: string[];
}

export function validarDoutrina(laudo: Laudo): ResultadoDoutrina {
  const v: string[] = [];
  const { capa, corpo } = laudo;

  // 1. CID-10 e CID-11 em paralelo na capa
  if (!capa.cid10 || !CID10.test(capa.cid10)) v.push("capa: CID-10 ausente ou inválido");
  if (!capa.cid11 || !CID11.test(capa.cid11)) v.push("capa: CID-11 ausente ou inválido (CID-10 e CID-11 sempre em paralelo)");

  // 2. Cada diagnóstico da tabela com os DOIS CIDs
  for (const s of corpo) {
    for (const b of s.blocos) {
      if (b.tipo === "diagnosticos") {
        b.itens.forEach((d, i) => {
          if (!CID10.test(d.cid10 || "")) v.push(`§${s.numero} diagnóstico ${i + 1} ("${d.dx}"): CID-10 ausente/ inválido`);
          if (!CID11.test(d.cid11 || "")) v.push(`§${s.numero} diagnóstico ${i + 1} ("${d.dx}"): CID-11 ausente/ inválido`);
        });
      }
    }
  }

  // 3. Conectores/perfumaria de IA + escore inventado, em toda a prosa
  const textoTudo = corpo.map(textoDaSecao).join("\n").toLowerCase();
  for (const c of CONECTORES_VETADOS) {
    if (textoTudo.includes(c)) v.push(`prosa: conector/perfumaria vetado — "${c.trim()}"`);
  }
  if (/\(est\.\)|\(estimad/i.test(textoTudo)) v.push('prosa: escore/medida estimada "(est.)" — vetado (gravidade em prosa, não número inventado)');

  // 4. Seções essenciais do padrão PANT
  const titulos = corpo.map((s) => s.titulo.toLowerCase());
  for (const req of ["diagnóstic", "plano", "acompanhamento", "síntese"]) {
    if (!titulos.some((t) => t.includes(req))) v.push(`estrutura: seção essencial ausente ("${req}…")`);
  }

  return { aprovado: v.length === 0, violacoes: v };
}

/** Linha de QA estilo L.qa(): "APROVADO …" ou a lista de violações. */
export function qa(laudo: Laudo): string {
  const r = validarDoutrina(laudo);
  return r.aprovado
    ? "APROVADO — prosa orgânica, CID-10/CID-11 em paralelo, sem perfumaria."
    : "REPROVADO:\n  - " + r.violacoes.join("\n  - ");
}

// ============================================================================
// validarDoutrinaTexto — a MESMA doutrina sobre o TEXTO PLANO
// ----------------------------------------------------------------------------
// `validarDoutrina` julga o modelo tipado ANTES da edição. Depois que o
// médico edita o texto no Editor, o modelo não existe mais: quem garante
// que a edição manual não quebrou a doutrina é esta função, sobre a saída
// de `laudoParaTexto` (possivelmente editada). Sem ela, apagar o CID-11 da
// capa ou de uma linha de diagnóstico passava silenciosamente — o QA da
// fase 2c ficava cego exatamente sobre o texto que será emitido.
//
// Regras (espelho das de `validarDoutrina`, sobre o texto):
//   • capa com CID-10 e CID-11 em paralelo (linhas "CID-10: …"/"CID-11: …"
//     do bloco de identificação, antes da primeira seção);
//   • CADA linha de diagnóstico do §Diagnósticos com CID-10 e CID-11
//     rotulados NA PRÓPRIA LINHA — linha sem marcador "•", linha sem
//     códigos, linha numerada à mão ou linha colada ao parágrafo de
//     abertura continuam sendo linhas de diagnóstico: nenhuma se esconde
//     atrás de outra válida nem vira "cabeçalho";
//   • conectores/perfumaria vetados e "(est.)" em todo o texto;
//   • seções essenciais presentes (cabeçalhos numerados em caixa alta).
// ============================================================================

const CABECALHO_SECAO = /^(\d+)\.\s+(.+)$/;

/** Cabeçalho de seção do texto emitido ("6. DIAGNÓSTICOS"): número + título
 *  em CAIXA ALTA (é assim que `laudoParaTexto` o compõe). Uma linha numerada
 *  em caixa mista ("2. Transtorno de atenção | CID-10: …") NÃO é cabeçalho:
 *  é linha de diagnóstico editada à mão e deve ser validada como tal. */
function ehCabecalhoSecao(linha: string): boolean {
  const m = CABECALHO_SECAO.exec(linha);
  if (!m) return false;
  const letras = m[2].replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g, "");
  return letras.length > 0 && letras === letras.toUpperCase();
}

/** Parágrafo de abertura do §Diagnósticos (prosa fixa do gerador): prosa
 *  corrida terminada em ponto, sem marcador de lista e sem códigos
 *  rotulados na própria linha. Só a PRIMEIRA linha da seção pode ser a
 *  abertura; qualquer outra linha da seção é linha de diagnóstico. */
function ehAberturaDiagnosticos(linha: string): boolean {
  return (
    !linha.startsWith("•") &&
    !linha.includes("| CID-") &&
    linha.endsWith(".") &&
    (linha.toLowerCase().includes("diagnósticos") || linha.length > 80)
  );
}

function codigoRotulado(linha: string, rotulo: "CID-10" | "CID-11", padrao: RegExp): boolean {
  const m = new RegExp(`${rotulo}:\\s*(\\S+)`).exec(linha);
  return m !== null && padrao.test(m[1]);
}

export function validarDoutrinaTexto(texto: string): ResultadoDoutrina {
  const v: string[] = [];
  const linhas = texto.split("\n").map((l) => l.trim());

  const cabecalhos: { indice: number; titulo: string }[] = [];
  linhas.forEach((l, i) => {
    if (ehCabecalhoSecao(l)) cabecalhos.push({ indice: i, titulo: CABECALHO_SECAO.exec(l)![2] });
  });

  // 1. CID-10 e CID-11 em paralelo na capa (bloco antes da 1ª seção)
  const fimCapa = cabecalhos.length ? cabecalhos[0].indice : linhas.length;
  const capa = linhas.slice(0, fimCapa);
  const cid10Capa = capa.find((l) => l.startsWith("CID-10:"));
  const cid11Capa = capa.find((l) => l.startsWith("CID-11:"));
  if (!cid10Capa || !codigoRotulado(cid10Capa, "CID-10", CID10)) v.push("capa: CID-10 ausente ou inválido");
  if (!cid11Capa || !codigoRotulado(cid11Capa, "CID-11", CID11)) v.push("capa: CID-11 ausente ou inválido (CID-10 e CID-11 sempre em paralelo)");

  // 2. Cada linha de diagnóstico do §Diagnósticos com os DOIS CIDs na linha
  const secaoDx = cabecalhos.find((c) => c.titulo.toLowerCase().startsWith("diagnóstic"));
  if (!secaoDx) {
    v.push('estrutura: seção essencial ausente ("diagnóstic…")');
  } else {
    const proximo = cabecalhos.find((c) => c.indice > secaoDx.indice);
    const fim = proximo ? proximo.indice : linhas.length;
    const corpo = linhas.slice(secaoDx.indice + 1, fim).filter((l) => l.length > 0);
    const diagnosticos = corpo.length && ehAberturaDiagnosticos(corpo[0]) ? corpo.slice(1) : corpo;
    if (diagnosticos.length === 0) v.push("diagnósticos: nenhuma linha de diagnóstico na seção de diagnósticos");
    diagnosticos.forEach((linha, i) => {
      if (!codigoRotulado(linha, "CID-10", CID10)) v.push(`diagnóstico ${i + 1}: CID-10 ausente ou inválido no texto`);
      if (!codigoRotulado(linha, "CID-11", CID11)) v.push(`diagnóstico ${i + 1}: CID-11 ausente ou inválido no texto`);
    });
  }

  // 3. Conectores/perfumaria de IA + escore inventado, em todo o texto
  const textoTudo = texto.toLowerCase();
  for (const c of CONECTORES_VETADOS) {
    if (textoTudo.includes(c)) v.push(`prosa: conector/perfumaria vetado — "${c.trim()}"`);
  }
  if (/\(est\.\)|\(estimad/i.test(textoTudo)) v.push('prosa: escore/medida estimada "(est.)" — vetado (gravidade em prosa, não número inventado)');

  // 4. Seções essenciais do padrão PANT (pelos cabeçalhos do texto)
  const titulos = cabecalhos.map((c) => c.titulo.toLowerCase());
  for (const req of ["diagnóstic", "plano", "acompanhamento", "síntese"]) {
    if (!titulos.some((t) => t.includes(req))) v.push(`estrutura: seção essencial ausente ("${req}…")`);
  }

  return { aprovado: v.length === 0, violacoes: v };
}
