import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { VaultData } from '../src/types/tender.ts';

/**
 * Shared institutional Washi & Sumi ink RGB color palette for programmatic PDF generation.
 */
export const PDF_COLORS = {
  SUMI: rgb(0.169, 0.169, 0.169), // #2B2B2B
  MUTED: rgb(0.38, 0.38, 0.38),
  MATSU: rgb(0.231, 0.478, 0.341), // #3B7A57
  BORDER: rgb(0.82, 0.82, 0.82), // #D1D1D1
  KINARI: rgb(0.953, 0.941, 0.902), // #F3F0E6
} as const;

/**
 * Wraps a single paragraph string into visual lines that fit within `maxWidth`
 * using the embedded font's exact glyph metrics.
 */
export function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Draws a word-wrapped paragraph onto a PDF page and returns the next available Y cursor.
 */
export function drawWrappedParagraph(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  font: PDFFont,
  size: number,
  lineHeight: number,
  color = PDF_COLORS.SUMI,
): number {
  const lines = wrapText(text, font, size, maxWidth);
  let cursorY = y;
  for (const line of lines) {
    page.drawText(line, { x, y: cursorY, size, font, color });
    cursorY -= lineHeight;
  }
  return cursorY;
}

/**
 * Normalizes text for WinAnsi StandardFonts by replacing the INR glyph with `Rs. `
 * and stripping non-Latin-1 code points that pdf-lib cannot encode.
 */
export function sanitizePdfText(value: string): string {
  return value.replace(/₹/g, 'Rs. ').replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

/**
 * Formats a compilation timestamp in Indian Standard Time (`Asia/Kolkata`) for PDF footers and cover sheets.
 */
export function formatCompilationTimestamp(date: Date): string {
  const formatted = date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  });
  return `${formatted} IST`;
}

/**
 * Renders the institutional A4 outer frame, Kinari header band, and Matsu Pine accent rule.
 */
export function drawInstitutionalFrame(
  page: PDFPage,
  headerBottomY: number,
  headerHeight: number,
  accentThickness = 2,
): void {
  page.drawRectangle({
    x: 36,
    y: 36,
    width: 523.28,
    height: 769.89,
    borderColor: PDF_COLORS.BORDER,
    borderWidth: 1,
  });
  page.drawRectangle({
    x: 36,
    y: headerBottomY,
    width: 523.28,
    height: headerHeight,
    color: PDF_COLORS.KINARI,
  });
  page.drawLine({
    start: { x: 36, y: headerBottomY },
    end: { x: 559.28, y: headerBottomY },
    color: PDF_COLORS.MATSU,
    thickness: accentThickness,
  });
}

/**
 * Draws the MSME company letterhead banner (name, address, GSTIN/PAN/Udyam) at the top of declaration PDFs.
 */
export function drawLetterheadBand(
  page: PDFPage,
  vault: VaultData,
  fontBold: PDFFont,
  fontRegular: PDFFont,
  fontMono: PDFFont,
): void {
  page.drawRectangle({
    x: 42,
    y: 736,
    width: 511.28,
    height: 68,
    color: PDF_COLORS.KINARI,
    borderColor: PDF_COLORS.BORDER,
    borderWidth: 1,
  });
  page.drawLine({
    start: { x: 42, y: 736 },
    end: { x: 553.28, y: 736 },
    color: PDF_COLORS.MATSU,
    thickness: 2,
  });

  page.drawText(sanitizePdfText(vault.company_name.toUpperCase()), {
    x: 56,
    y: 780,
    size: 13.5,
    font: fontBold,
    color: PDF_COLORS.SUMI,
  });
  page.drawText(sanitizePdfText(vault.registered_address), {
    x: 56,
    y: 762,
    size: 8.5,
    font: fontRegular,
    color: PDF_COLORS.MUTED,
  });
  page.drawText(
    sanitizePdfText(`GSTIN: ${vault.gstin}  |  PAN: ${vault.pan}  |  Udyam: ${vault.udyam}`),
    {
      x: 56,
      y: 746,
      size: 8.5,
      font: fontMono,
      color: PDF_COLORS.MATSU,
    },
  );
}

/**
 * Loads an in-memory PDF byte buffer and appends all of its pages onto `targetPdf`.
 */
export async function appendPdfDocumentBytes(
  targetPdf: PDFDocument,
  sourceBytes: Uint8Array,
): Promise<void> {
  const srcDoc = await PDFDocument.load(sourceBytes);
  const copiedPages = await targetPdf.copyPages(srcDoc, srcDoc.getPageIndices());
  for (const page of copiedPages) {
    targetPdf.addPage(page);
  }
}
