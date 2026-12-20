// ============================================================================
// client/src/lib/laudo/emissaoEditor.ts — gates de emissão do Editor de Laudos
// ----------------------------------------------------------------------------
// Decisão do titular (2026-12-20, "sigo o recomendado"):
//
//   1. O PDF gerado pelo Editor de Laudos passa pelo MESMO gate do
//      Renderizador: auditoria 5-A executada sobre o texto + aprovação
//      explícita do titular ligada ao SHA-256 do texto integral. Sem
//      aprovação+hash, sem PDF — imprimir/salvar e o painel ICP incluídos.
//
// O gate NÃO é reimplementado aqui: este módulo reaproveita
// `motivosParaNaoLiberarPdf`/`podeLiberarPdf` e os tipos `AprovacaoPant`/
// `Auditoria5A` de `fluxoPant.ts` — é o mesmo código que trava o PDF
// definitivo do Renderizador. O que este módulo acrescenta é só a
// adaptação ao Editor: o hash do texto integral em edição, o ato de
// aprovação sobre o texto atual e a guarda que os caminhos de emissão
// (imprimir e buildPdf) chamam antes de gerar qualquer PDF.
//
// Falha fechada: texto vazio, auditoria ausente ou de outro texto,
// aprovação ausente, sem responsável, sem data ou com hash divergente
// bloqueiam a emissão e dizem exatamente qual elo faltou.
// ============================================================================
import {
  auditar5A,
  motivosParaNaoLiberarPdf,
  type AprovacaoPant,
  type Auditoria5A,
} from "./fluxoPant";

export type { AprovacaoPant, Auditoria5A };

/** SHA-256 hexadecimal de um texto (mesma codificação do Renderizador). */
export async function sha256HexTexto(texto: string): Promise<string> {
  const bytes = new TextEncoder().encode(texto);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}

export interface AprovacaoEditorPdf {
  auditoria: Auditoria5A;
  aprovacao: AprovacaoPant;
}

/**
 * Ato de aprovação do titular sobre o texto atual do Editor: executa a
 * auditoria 5-A sobre ESTE texto (ela só aponta; nunca altera o laudo) e
 * registra a aprovação explícita ligada ao hash dele. Qualquer edição
 * posterior muda o hash e o gate volta a bloquear.
 */
export async function criarAprovacaoEditorPdf(entrada: {
  texto: string;
  aprovadoPor: string;
  agora?: Date;
}): Promise<AprovacaoEditorPdf> {
  const agora = entrada.agora ?? new Date();
  const markdownSha256 = await sha256HexTexto(entrada.texto);
  return {
    auditoria: {
      executadaEm: agora.toISOString(),
      markdownSha256,
      achados: auditar5A(entrada.texto),
    },
    aprovacao: {
      aprovadoPor: entrada.aprovadoPor,
      aprovadoEm: agora.toISOString(),
      markdownSha256,
    },
  };
}

/**
 * Motivos que impedem o PDF do Editor neste instante — o gate do
 * Renderizador (`motivosParaNaoLiberarPdf`), sem fork nem regra paralela.
 */
export function motivosBloqueioPdfEditor(entrada: {
  textoSha256Atual: string | null;
  auditoria: Auditoria5A | null;
  aprovacao: AprovacaoPant | null;
}): string[] {
  return motivosParaNaoLiberarPdf({
    markdownSha256Atual: entrada.textoSha256Atual,
    auditoria: entrada.auditoria,
    aprovacao: entrada.aprovacao,
  });
}

/**
 * Guarda de emissão do PDF do Editor: chamada pelos caminhos de emissão
 * (imprimir/salvar PDF e buildPdf do painel ICP) ANTES de gerar qualquer
 * arquivo. Sem aprovação válida para o hash do texto atual, lança erro e
 * nenhum PDF é gerado. Devolve o hash conferido quando libera.
 */
export async function exigirPdfEditorLiberado(entrada: {
  texto: string;
  auditoria: Auditoria5A | null;
  aprovacao: AprovacaoPant | null;
}): Promise<string> {
  const textoSha256Atual = entrada.texto.trim()
    ? await sha256HexTexto(entrada.texto)
    : null;
  const motivos = motivosBloqueioPdfEditor({
    textoSha256Atual,
    auditoria: entrada.auditoria,
    aprovacao: entrada.aprovacao,
  });
  if (motivos.length) {
    throw new Error(
      "PDF bloqueado: aprove o texto atual na seção de emissão antes de gerar (" +
        motivos.join(", ") +
        ").",
    );
  }
  return textoSha256Atual as string;
}
