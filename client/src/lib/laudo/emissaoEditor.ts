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
import { roleHasPermission } from "@shared/permissions";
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

// ============================================================================
// Emissão sobre QA de doutrina REPROVADO — decisão do titular (2026-12-20),
// fases 2b/2c:
//
//   • QA APROVADO → fluxo normal (o gate do PDF acima continua valendo).
//   • QA REPROVADO → imprimir/assinar/gerar PDF só prossegue com a
//     confirmação explícita do TITULAR, registrada: quem confirmou, com
//     qual papel, quando, sobre qual texto (SHA-256) e com quais
//     violações. Titular = papel com `clinical.write` na matriz única
//     (`shared/permissions.ts`): owner, clinic_admin e professional.
//     Recepção (assistant) e financeiro (financial) NÃO têm a permissão
//     e NÃO confirmam — a confirmação da recepção não conta.
//   • Sem geração (sem veredito de QA para este laudo), esta trava não
//     acrescenta bloqueio: quem governa a emissão é o gate do PDF.
//
// Falha fechada: confirmação ausente, sem responsável, sem data, de papel
// sem `clinical.write` ou ligada a outro texto bloqueia a emissão.
// A fase 2b vigora enquanto a extração do QA estiver na forma antiga; a
// fase 2c é esta mesma trava operando sobre a extração corrigida — a
// trava não muda, muda o texto que o QA enxerga.
// ============================================================================

/** Registro da confirmação do titular para emitir com QA reprovado. */
export interface ConfirmacaoEmissaoQa {
  confirmadoPor: string;
  papel: string;
  confirmadoEm: string;
  textoSha256: string;
  violacoes: string[];
}

/** Só o titular confirma: papel com `clinical.write` na matriz única. */
export function papelPodeConfirmarEmissaoQa(papel: unknown): boolean {
  return roleHasPermission(papel, "clinical.write");
}

/**
 * Ato de confirmação do titular: registra quem confirmou, o papel, o
 * instante, o hash do texto que será emitido e as violações do QA
 * reprovado. Recusa papel sem `clinical.write` e responsável vazio.
 * Qualquer edição posterior do texto muda o hash e a confirmação deixa
 * de valer para a emissão.
 */
export async function criarConfirmacaoEmissaoQa(entrada: {
  texto: string;
  violacoes: string[];
  confirmadoPor: string;
  papel: unknown;
  agora?: Date;
}): Promise<ConfirmacaoEmissaoQa> {
  if (!entrada.confirmadoPor) {
    throw new Error("Confirmação sem responsável identificado.");
  }
  if (!papelPodeConfirmarEmissaoQa(entrada.papel)) {
    throw new Error(
      "Só o titular (papel com clinical.write) pode confirmar a emissão com QA reprovado.",
    );
  }
  const agora = entrada.agora ?? new Date();
  return {
    confirmadoPor: entrada.confirmadoPor,
    papel: String(entrada.papel),
    confirmadoEm: agora.toISOString(),
    textoSha256: await sha256HexTexto(entrada.texto),
    violacoes: [...entrada.violacoes],
  };
}

/**
 * Motivos que impedem a emissão quando o QA de doutrina REPROVOU o laudo.
 * QA aprovado ou sem veredito → nenhum motivo desta trava.
 */
export function motivosBloqueioEmissaoQa(entrada: {
  qaAprovado: boolean | null;
  textoSha256Atual: string | null;
  confirmacao: ConfirmacaoEmissaoQa | null;
}): string[] {
  if (entrada.qaAprovado !== false) return [];
  const c = entrada.confirmacao;
  if (!c) return ["qa_reprovado_sem_confirmacao_do_titular"];
  const motivos: string[] = [];
  if (!c.confirmadoPor) motivos.push("confirmacao_qa_sem_responsavel");
  if (!c.confirmadoEm) motivos.push("confirmacao_qa_sem_data");
  if (!papelPodeConfirmarEmissaoQa(c.papel))
    motivos.push("confirmacao_qa_papel_sem_clinical_write");
  if (!entrada.textoSha256Atual || c.textoSha256 !== entrada.textoSha256Atual)
    motivos.push("confirmacao_qa_de_outro_texto");
  return motivos;
}

/**
 * Guarda de emissão sobre QA reprovado: chamada pelos caminhos de
 * emissão (imprimir/salvar e buildPdf do painel ICP) DEPOIS do gate do
 * PDF. Com o QA reprovado e sem a confirmação válida do titular para o
 * hash do texto atual, lança erro e nada é emitido.
 */
export async function exigirEmissaoQaLiberada(entrada: {
  texto: string;
  qaAprovado: boolean | null;
  confirmacao: ConfirmacaoEmissaoQa | null;
}): Promise<void> {
  const textoSha256Atual = entrada.texto.trim()
    ? await sha256HexTexto(entrada.texto)
    : null;
  const motivos = motivosBloqueioEmissaoQa({
    qaAprovado: entrada.qaAprovado,
    textoSha256Atual,
    confirmacao: entrada.confirmacao,
  });
  if (motivos.length) {
    throw new Error(
      "Emissão bloqueada: o QA de doutrina reprovou este laudo e a emissão " +
        "exige a confirmação explícita do titular (" +
        motivos.join(", ") +
        ").",
    );
  }
}
