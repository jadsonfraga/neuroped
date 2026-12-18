import type { jsPDF } from "jspdf";
export const sample: string;
export interface CoverMetadata {
  patient: string;
  detail: string;
  title: string;
  subtitle: string;
  /** "definitive" só após revisão médica; qualquer outro valor é rascunho. */
  releaseStatus?: "draft" | "definitive";
  /**
   * Instante ISO do aceite médico. Fixa o CreationDate do PDF para a
   * reimpressão ser byte a byte idêntica e o SHA-256 do manifesto conferir.
   */
  releaseAcceptedAt?: string | null;
}
export interface RenderAssets {
  fonts: { normal: string; bold: string; italic: string };
  logo: string;
  /** Assinatura manuscrita; só é desenhada na versão definitiva. */
  signature?: string;
}
export interface MarkdownBlock {
  type: string;
  [key: string]: unknown;
}
export function contentFromMarkdown(md: string): MarkdownBlock[];
export function createPantPdf(
  constructor: typeof jsPDF,
  md: string,
  meta: CoverMetadata,
  assets: RenderAssets,
): jsPDF;
export function createPdfBlob(
  constructor: typeof jsPDF,
  md: string,
  meta: CoverMetadata,
  assets: RenderAssets,
): Blob;
