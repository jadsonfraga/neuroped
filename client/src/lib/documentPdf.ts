// ============================================================
// Construtor de PDF clínico premium — pdf-lib.
// Gera A4 multipágina com a identidade do emissor (issuer) recebida no
// DocSpec, logo opcional por tenant, seções, validação por QR e estrutura
// pronta para assinatura digital PFX/P12. Nenhuma identidade é embutida
// aqui: nome, credenciais, clínica e logo vêm sempre do chamador.
// ============================================================
import {
  PDFDocument,
  StandardFonts,
  rgb as pdfRgb,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import QRCode from "qrcode";
import { buildAppHashUrl } from "@/lib/appUrl";
import { wrapPdfText } from "@/lib/pdfTextWrap";
import { decodeLogoDataUri, hexToUnit, type ClinicBranding } from "@shared/clinic-branding";
import { loadIssuer } from "@/lib/issuer";
import { assertEmissionAllowed, assertNoUnconfiguredCredentials } from "@/lib/issuerEmission";
import { captureOwnerPdfScope, loadOwnerPdfFacsimile } from "@/lib/ownerPdfFacsimile";

/** Linha com destaque opcional: negrito e/ou tom de resposta (azul = certo, vermelho = errado, cinza = neutro). */
export interface DocLine {
  text: string;
  bold?: boolean;
  tone?: "correct" | "wrong" | "neutral";
}

export interface DocSection {
  heading: string;
  /** Texto corrido da seção (sempre preenchido; é o que outros consumidores e testes leem). */
  body: string;
  /** Quando presente, o PDF desenha estas linhas no lugar de `body`, com negrito/cor por linha. */
  rich?: DocLine[];
}

export interface DocSpec {
  title: string;
  subtitle?: string;
  /** Linhas do cabeçalho do profissional (nome, CRM/RQE, especialidade...). */
  credentials: string[];
  /** Novos documentos do titular incluem a imagem antes da assinatura; false só para modelos imutáveis. */
  includeOwnerFacsimile?: boolean;
  sections: DocSection[];
  /** Texto do rodapé (aviso legal, validade etc.). */
  footer?: string;
  validationUrl?: string;
  /**
   * Logo do emissor como data URI (JPEG). Opcional: sem logo por tenant
   * configurada, o documento sai sem selo gráfico — identidade nunca é
   * herdada de um asset pessoal embutido no app.
   */
  logoDataUri?: string;
  /** Nome da clínica do emissor para o selo textual das páginas. */
  clinicName?: string;
  /** Lema/assinatura editorial da clínica (opcional). */
  motto?: string;
  /**
   * Marca da clínica (cores, logo, cabeçalho e rodapé). Quando ausente,
   * `buildDocumentPdf` usa a marca da clínica ativa; `null` força o padrão NeuroPed.
   */
  brand?: PdfBrand | null;
}

export type PdfBrand = Pick<ClinicBranding, "primaryColor" | "accentColor" | "headerText" | "footerText" | "logoDataUri">;

const A4 = { w: 595.28, h: 841.89 };
const M = 46;
const LINE = 14;

// Paleta editorial do NeuroPed Master 2026: navy, bordô, dourado, teal,
// branco quente e cinza técnico. Centralizar as cores também evita espalhar
// valores visuais crus pelos templates clínicos.
const C = {
  navy: pdfRgb(0.043, 0.122, 0.227),
  bordo: pdfRgb(0.478, 0.118, 0.173),
  gold: pdfRgb(0.788, 0.635, 0.29),
  teal: pdfRgb(0.059, 0.463, 0.431),
  warm: pdfRgb(0.973, 0.961, 0.937),
  white: pdfRgb(1, 1, 1),
  ink: pdfRgb(0.2, 0.255, 0.333),
  muted: pdfRgb(0.39, 0.43, 0.49),
  soft: pdfRgb(0.94, 0.945, 0.95),
  // Tons de resposta (legíveis impressos e com contraste AA sobre o fundo quente):
  // azul (6,2:1) e vermelho (6,0:1), os mesmos tons dos tokens --snp-answer-*; neutro reutiliza `muted`.
  answerCorrect: pdfRgb(0.114, 0.306, 0.847),
  answerWrong: pdfRgb(0.725, 0.11, 0.11),
};

// pdf-lib desenha com Helvetica/WinAnsi (Windows-1252) e lança em qualquer
// caractere fora do Latin-1 — inclusive ao só medir a largura. Texto clínico
// colado costuma trazer ≥, ≤, setas, letras gregas e emoji; normalizamos aqui.
export function pdfSafe(input: string): string {
  return (input ?? "")
    .replace(/[–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/[≥]/g, ">=")
    .replace(/[≤]/g, "<=")
    .replace(/[→⇒]/g, "->")
    .replace(/[←]/g, "<-")
    .replace(/[×]/g, "x")
    .replace(/[^\t\n\r\x20-\x7E\xA0-\xFF]/g, "");
}

function wrap(text: string, font: Parameters<typeof wrapPdfText>[1], size: number, maxWidth: number): string[] {
  return wrapPdfText(text, font, size, maxWidth);
}

function defaultValidationUrl(): string {
  return buildAppHashUrl("/verificar");
}

async function embedValidationQr(pdf: PDFDocument, url: string) {
  const dataUrl = await QRCode.toDataURL(url, {
    width: 280,
    margin: 1,
    errorCorrectionLevel: "M",
  });
  const base64 = dataUrl.split(",")[1] ?? "";
  return pdf.embedPng(base64);
}

async function embedBrandLogo(pdf: PDFDocument, logoDataUri?: string | null): Promise<PDFImage | null> {
  if (!logoDataUri) return null;
  try {
    const logo = decodeLogoDataUri(logoDataUri);
    if (!logo) return null;
    return logo.mime === "image/png" ? await pdf.embedPng(logo.bytes) : await pdf.embedJpg(logo.bytes);
  } catch {
    // O documento continua gerável se a logo do tenant estiver indisponível;
    // a identificação segue textual, pelas linhas de credenciais.
    return null;
  }
}

function drawLogo(page: PDFPage, logo: PDFImage | null, x: number, y: number, box = 54) {
  if (!logo) {
    // Sem logo configurada não desenhamos selo algum: identidade visual
    // nunca é inventada — o masthead segue apenas com o texto.
    return;
  }
  const scale = Math.min(box / logo.width, box / logo.height);
  const width = logo.width * scale;
  const height = logo.height * scale;
  page.drawImage(logo, {
    x: x + (box - width) / 2,
    y: y + (box - height) / 2,
    width,
    height,
  });
}


export async function withClinicBrand(spec: DocSpec): Promise<DocSpec> {
  if (spec.brand !== undefined) return spec;
  try {
    const issuer = await loadIssuer();
    const b = issuer.branding;
    if (!b || !b.configured) return { ...spec, brand: null };
    return { ...spec, brand: { primaryColor: b.primaryColor, accentColor: b.accentColor, headerText: b.headerText, footerText: b.footerText, logoDataUri: b.logoDataUri } };
  } catch {
    return { ...spec, brand: null };
  }
}

/** Cores efetivas: padrão NeuroPed sem marca; com marca, só a moldura muda. */
export function brandColors(brand: PdfBrand | null) {
  const rgbOf = (hex: string) => { const [r, g, b] = hexToUnit(hex); return pdfRgb(r, g, b); };
  const primary = brand?.primaryColor ? rgbOf(brand.primaryColor) : null;
  const accent = brand?.accentColor ? rgbOf(brand.accentColor) : null;
  return {
    band: primary ?? C.navy,
    strip: accent ?? (primary ? primary : C.bordo),
    accentBand: accent ?? (primary ? C.white : C.gold),
    accentLight: accent ?? primary ?? C.gold,
    label: primary ?? C.bordo,
  };
}
export async function buildDocumentPdf(rawSpecIn: DocSpec): Promise<Uint8Array> {
  // Auditoria 23/12/2026, P0: sem registro profissional, nenhum PDF clínico.
  // Confere o perfil da conta (não só o texto): geradores que montam o próprio
  // cabeçalho, como o arquivamento no prontuário, também ficam travados.
  await assertEmissionAllowed();
  assertNoUnconfiguredCredentials(
    rawSpecIn.title,
    rawSpecIn.subtitle ?? "",
    ...rawSpecIn.credentials,
    ...rawSpecIn.sections.map((section) => section.body),
  );
  const withOwnerFacsimile = rawSpecIn.includeOwnerFacsimile !== false;
  const assertSameScope = withOwnerFacsimile ? captureOwnerPdfScope() : undefined;
  // Marca da clínica ativa: aplicada a TODOS os documentos por este ponto único,
  // sem editar cada gerador. Só afeta a moldura (faixa, cores, logo, cabeçalho
  // e rodapé), nunca as seções de conteúdo. O emissor em cache é escopado por
  // sessão + clínica ativa, então a marca de uma clínica não vaza para outra.
  const rawSpec = await withClinicBrand(rawSpecIn);
  const brand = rawSpec.brand ?? null;
  const B = brandColors(brand);
  const spec: DocSpec = {
    ...rawSpec,
    title: pdfSafe(rawSpec.title),
    subtitle: rawSpec.subtitle ? pdfSafe(rawSpec.subtitle) : undefined,
    credentials: rawSpec.credentials.map(pdfSafe),
    sections: rawSpec.sections.map((section) => ({
      heading: pdfSafe(section.heading),
      body: pdfSafe(section.body),
      ...(section.rich ? { rich: section.rich.map((line) => ({ ...line, text: pdfSafe(line.text) })) } : {}),
    })),
    footer: [rawSpec.footer, brand?.footerText].filter((t): t is string => Boolean(t && t.trim())).map(pdfSafe).join("\n") || undefined,
  };

  assertSameScope?.();
  const facsimileSource = withOwnerFacsimile ? await loadOwnerPdfFacsimile() : null;
  const pdf = await PDFDocument.create();
  const facsimile = !facsimileSource ? null : facsimileSource.media === "image/png"
    ? await pdf.embedPng(facsimileSource.bytes) : await pdf.embedJpg(facsimileSource.bytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const serif = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const maxW = A4.w - M * 2;
  const validationUrl = spec.validationUrl ?? defaultValidationUrl();
  const qrImage = await embedValidationQr(pdf, validationUrl);
  const logo = await embedBrandLogo(pdf, brand?.logoDataUri ?? rawSpec.logoDataUri);
  const headerLabel = brand?.headerText ? pdfSafe(brand.headerText) : "";
  const clinicLabel = rawSpec.clinicName ? pdfSafe(rawSpec.clinicName) : "";
  const mottoLabel = rawSpec.motto ? pdfSafe(rawSpec.motto) : "";

  const titleX = M + 70;
  const titleW = A4.w - M - titleX;

  const drawMasthead = (page: PDFPage, continuation: boolean): number => {
    page.drawRectangle({ x: 0, y: 0, width: A4.w, height: A4.h, color: C.warm });
    const bandH = continuation ? 72 : 112;
    const bandY = A4.h - bandH;
    page.drawRectangle({ x: 0, y: bandY, width: A4.w, height: bandH, color: B.band });
    page.drawRectangle({ x: 0, y: bandY, width: 7, height: bandH, color: B.strip });
    page.drawRectangle({ x: 0, y: bandY - 3, width: A4.w, height: 3, color: B.accentBand });

    const logoBox = continuation ? 38 : 56;
    const logoY = continuation ? A4.h - 55 : A4.h - 84;
    drawLogo(page, logo, M, logoY, logoBox);

    const x = continuation ? M + 50 : titleX;
    const w = continuation ? A4.w - M - x : titleW;
    const titleSize = continuation ? 10.5 : 18;
    const titleLines = wrap(spec.title, continuation ? bold : serif, titleSize, w).slice(0, continuation ? 2 : 3);
    let ty = continuation ? A4.h - 34 : A4.h - 43;
    for (const line of titleLines) {
      page.drawText(line, { x, y: ty, size: titleSize, font: continuation ? bold : serif, color: C.white });
      ty -= continuation ? 13 : 21;
    }

    if (!continuation && spec.subtitle) {
      const subtitleLines = wrap(spec.subtitle, font, 9.5, titleW).slice(0, 2);
      let sy = Math.min(ty - 2, A4.h - 83);
      for (const line of subtitleLines) {
        page.drawText(line, { x: titleX, y: sy, size: 9.5, font, color: B.accentBand });
        sy -= 12;
      }
    }

    if (!continuation) {
      const metaY = bandY - 24;
      page.drawText(clinicLabel ? `${clinicLabel.toUpperCase()}  |  DOCUMENTO CLINICO` : "DOCUMENTO CLINICO", {
        x: M,
        y: metaY,
        size: 7.2,
        font: bold,
        color: B.label,
      });
      let cy = metaY - 15;
      if (headerLabel) {
        for (const line of wrap(headerLabel, bold, 8.6, maxW).slice(0, 2)) {
          page.drawText(line, { x: M, y: cy, size: 8.6, font: bold, color: B.band });
          cy -= 12;
        }
      }
      for (const credential of spec.credentials.slice(0, 4)) {
        for (const line of wrap(credential, font, 8.3, maxW)) {
          page.drawText(line, { x: M, y: cy, size: 8.3, font, color: C.muted });
          cy -= 11;
        }
      }
      return cy - 10;
    }

    return bandY - 22;
  };

  let page: PDFPage = pdf.addPage([A4.w, A4.h]);
  let y = drawMasthead(page, false);

  const footerLineCount = spec.footer ? wrap(spec.footer, font, 7.3, maxW).length : 0;
  const facsimileArea = facsimile ? 58 : 0;
  const bottomContentFloor = 166 + footerLineCount * 9 + facsimileArea;

  const newPage = () => {
    page = pdf.addPage([A4.w, A4.h]);
    y = drawMasthead(page, true);
  };

  const ensure = (need: number) => {
    if (y - need < bottomContentFloor) newPage();
  };

  const drawBodyText = (value: string, size = 10, x = M + 12, color = C.ink) => {
    page.drawText(value, { x, y, size, font, color });
  };

  for (const section of spec.sections) {
    if (!section.body || !section.body.trim()) continue;
    ensure(LINE * 4);

    page.drawRectangle({
      x: M,
      y: y - 5,
      width: 4,
      height: 20,
      color: B.accentLight,
    });
    page.drawText(section.heading.toUpperCase(), {
      x: M + 12,
      y,
      size: 10.2,
      font: bold,
      color: B.label,
    });
    y -= 17;
    page.drawLine({
      start: { x: M + 12, y: y + 4 },
      end: { x: A4.w - M, y: y + 4 },
      thickness: 0.55,
      color: B.accentLight,
      opacity: 0.7,
    });
    y -= 7;

    if (section.rich?.length) {
      const toneColor = { correct: C.answerCorrect, wrong: C.answerWrong, neutral: C.muted } as const;
      for (const entry of section.rich) {
        const lineFont = entry.bold ? bold : font;
        const color = entry.tone ? toneColor[entry.tone] : C.ink;
        const lines = entry.text ? wrap(entry.text, lineFont, 10, maxW - 24) : [""];
        for (const line of lines) {
          ensure(LINE);
          if (!line) {
            y -= LINE * 0.7;
            continue;
          }
          page.drawText(line, { x: M + 12, y, size: 10, font: lineFont, color });
          y -= LINE;
        }
      }
      y -= 12;
      continue;
    }

    const bodyLines = wrap(section.body, font, 10, maxW - 24);
    for (const line of bodyLines) {
      ensure(LINE);
      if (!line) {
        y -= LINE * 0.7;
        continue;
      }
      drawBodyText(line);
      y -= LINE;
    }
    y -= 12;
  }

  // Rodapé textual e card de validação ficam apenas na última página, sem
  // invadir o corpo graças ao bottomContentFloor calculado acima.
  if (spec.footer) {
    const lines = wrap(spec.footer, font, 7.3, maxW);
    let fy = 156 + lines.length * 9 + facsimileArea;
    for (const line of lines) {
      page.drawText(line, { x: M, y: fy, size: 7.3, font, color: C.muted });
      fy -= 9;
    }
  }

  if (facsimile) {
    const stamp = facsimile.scale(Math.min(170 / facsimile.width, 35 / facsimile.height));
    page.drawImage(facsimile, { x: (A4.w - stamp.width) / 2, y: 160, width: stamp.width, height: stamp.height });
    const label = "Imagem manuscrita - nao e assinatura digital";
    page.drawText(label, { x: (A4.w - font.widthOfTextAtSize(label, 7.5)) / 2, y: 147, size: 7.5, font, color: C.muted });
  }

  const validationY = 48;
  const validationH = 92;
  page.drawRectangle({
    x: M,
    y: validationY,
    width: maxW,
    height: validationH,
    borderWidth: 0.9,
    borderColor: B.accentLight,
    color: C.white,
  });
  page.drawRectangle({
    x: M,
    y: validationY,
    width: 6,
    height: validationH,
    color: C.teal,
  });
  page.drawText("VALIDACAO E ASSINATURA DIGITAL", {
    x: M + 16,
    y: validationY + 68,
    size: 8.8,
    font: bold,
    color: B.band,
  });
  page.drawText("O PDF pode ser assinado localmente com certificado A1 PFX/P12.", {
    x: M + 16,
    y: validationY + 51,
    size: 7.5,
    font,
    color: C.ink,
  });
  page.drawText("Depois de assinado, confira o certificado e a integridade em leitor compativel.", {
    x: M + 16,
    y: validationY + 39,
    size: 7.2,
    font,
    color: C.ink,
  });
  const safeValidationUrl = pdfSafe(validationUrl);
  const urlLines = wrap(safeValidationUrl, font, 6.2, maxW - 105).slice(0, 2);
  let uy = validationY + 22;
  for (const line of urlLines) {
    page.drawText(line, { x: M + 16, y: uy, size: 6.2, font, color: C.teal });
    uy -= 8;
  }
  const qrSize = 62;
  page.drawImage(qrImage, {
    x: A4.w - M - qrSize - 10,
    y: validationY + 14,
    width: qrSize,
    height: qrSize,
  });

  // Assinatura editorial discreta em todas as páginas. A numeração é desenhada
  // depois que todas as quebras foram definidas.
  const pages = pdf.getPages();
  pages.forEach((currentPage, index) => {
    currentPage.drawLine({
      start: { x: M, y: 31 },
      end: { x: A4.w - M, y: 31 },
      thickness: 0.5,
      color: B.accentLight,
      opacity: 0.65,
    });
    currentPage.drawText([clinicLabel, mottoLabel].filter(Boolean).join("  |  ") || "Documento clinico", {
      x: M,
      y: 18,
      size: 6.4,
      font: bold,
      color: B.band,
    });
    const pageLabel = `${index + 1}/${pages.length}`;
    currentPage.drawText(pageLabel, {
      x: A4.w - M - font.widthOfTextAtSize(pageLabel, 6.4),
      y: 18,
      size: 6.4,
      font,
      color: C.muted,
    });
  });

  const bytes = await pdf.save({ useObjectStreams: false });
  assertSameScope?.();
  return bytes;
}
