import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { DeclarationType, VaultData } from '../src/types/tender.ts';
import {
  A4_PAGE_HEIGHT,
  A4_PAGE_WIDTH,
  ORDERED_VAULT_PDF_FILES,
} from './constants.ts';
import { SAMPLE_TENDERS, VAULT_DATA, type SampleTenderDefinition } from './data.ts';

// In-memory store for programmatically generated sample Vault and Tender PDFs.
// Keeps repository lightweight (< 10 MB) and guarantees zero sensitive files hit disk.
const vaultPdfStore = new Map<string, Uint8Array>();
const tenderPdfStore = new Map<string, Uint8Array>();

const SUMI = rgb(0.169, 0.169, 0.169); // #2B2B2B
const MUTED = rgb(0.38, 0.38, 0.38);
const MATSU = rgb(0.231, 0.478, 0.341); // #3B7A57
const BORDER = rgb(0.82, 0.82, 0.82); // #D1D1D1
const KINARI = rgb(0.953, 0.941, 0.902); // #F3F0E6

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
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

function drawWrappedParagraph(
  page: PDFPage,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  font: PDFFont,
  size: number,
  lineHeight: number,
  color = SUMI,
): number {
  const lines = wrapText(text, font, size, maxWidth);
  let cursorY = y;
  for (const line of lines) {
    page.drawText(line, { x, y: cursorY, size, font, color });
    cursorY -= lineHeight;
  }
  return cursorY;
}

function sanitizePdfText(value: string): string {
  // pdf-lib StandardFonts (WinAnsi) only support Latin-1 characters; map ₹ cleanly to Rs.
  return value.replace(/₹/g, 'Rs. ').replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');
}

function formatCompilationTimestamp(date: Date): string {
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

async function buildVaultCertificatePdf(
  title: string,
  subtitle: string,
  fields: Array<[string, string]>,
  footerNote: string,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]); // A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  // Outer institutional border
  page.drawRectangle({
    x: 36,
    y: 36,
    width: 523.28,
    height: 769.89,
    borderColor: BORDER,
    borderWidth: 1,
  });

  // Top header band
  page.drawRectangle({
    x: 36,
    y: 726,
    width: 523.28,
    height: 79.89,
    color: KINARI,
  });
  page.drawLine({
    start: { x: 36, y: 726 },
    end: { x: 559.28, y: 726 },
    color: MATSU,
    thickness: 2,
  });

  page.drawText(sanitizePdfText(title), {
    x: 56,
    y: 772,
    size: 16,
    font: fontBold,
    color: SUMI,
  });
  page.drawText(sanitizePdfText(subtitle), {
    x: 56,
    y: 748,
    size: 10,
    font: fontRegular,
    color: MUTED,
  });

  let y = 682;
  for (const [label, value] of fields) {
    page.drawText(sanitizePdfText(label), {
      x: 56,
      y,
      size: 9.5,
      font: fontBold,
      color: MUTED,
    });
    page.drawText(sanitizePdfText(value), {
      x: 230,
      y,
      size: 10.5,
      font: /^[A-Z0-9-]+$/.test(value.trim()) ? fontMono : fontRegular,
      color: SUMI,
    });
    page.drawLine({
      start: { x: 56, y: y - 10 },
      end: { x: 539, y: y - 10 },
      color: BORDER,
      thickness: 0.6,
    });
    y -= 34;
  }

  drawWrappedParagraph(
    page,
    sanitizePdfText(footerNote),
    56,
    120,
    480,
    fontRegular,
    9,
    14,
    MUTED,
  );

  page.drawText('VERIFIED VAULT COPY — ZERO-STORAGE RAM MODE', {
    x: 56,
    y: 58,
    size: 8.5,
    font: fontBold,
    color: MATSU,
  });

  return pdfDoc.save();
}

async function buildSampleTenderPdf(def: SampleTenderDefinition): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  for (const pageSpec of def.pages) {
    const page = pdfDoc.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]);
    page.drawRectangle({
      x: 40,
      y: 750,
      width: 515.28,
      height: 50,
      color: KINARI,
      borderColor: BORDER,
      borderWidth: 1,
    });
    page.drawText(sanitizePdfText(pageSpec.heading), {
      x: 52,
      y: 770,
      size: 11.5,
      font: fontBold,
      color: SUMI,
    });

    let cursorY = 716;
    for (const para of pageSpec.paragraphs) {
      cursorY = drawWrappedParagraph(
        page,
        sanitizePdfText(para),
        52,
        cursorY,
        490,
        fontRegular,
        10.5,
        16,
        SUMI,
      );
      cursorY -= 14;
    }

    page.drawText(
      `GeM Tender Document | ${def.summary.id} | Page ${pageSpec.page} of ${def.pages.length}`,
      {
        x: 52,
        y: 44,
        size: 8.5,
        font: fontRegular,
        color: MUTED,
      },
    );
  }

  return pdfDoc.save();
}

let initialized = false;

/**
 * Programmatically generates all 4 MSME Vault certificate PDFs and 3 sample
 * GeM Tender PDFs strictly in server RAM once per process lifecycle.
 */
export async function ensureSamplePdfsGenerated(): Promise<void> {
  if (initialized) return;

  // Generate 4 Vault PDFs
  vaultPdfStore.set(
    'vault_udyam.pdf',
    await buildVaultCertificatePdf(
      'UDYAM REGISTRATION CERTIFICATE',
      'Ministry of Micro, Small and Medium Enterprises, Government of India',
      [
        ['Udyam Registration Number', VAULT_DATA.udyam],
        ['Name of Enterprise', VAULT_DATA.company_name],
        ['Type of Enterprise', 'Small Enterprise (Manufacturing & Services)'],
        ['Primary NIC 5-Digit Code', `${VAULT_DATA.nic_code} — Manufacture of Electric Motors, Generators & Solar Assemblies`],
        ['Registration Status', 'ACTIVE & VERIFIED'],
        ['Registered Address', VAULT_DATA.registered_address],
      ],
      'This certificate confirms active MSE status under the MSMED Act, 2006 for availing Public Procurement Policy benefits including EMD exemption and purchase preference on GeM and CPPP portals.',
    ),
  );

  vaultPdfStore.set(
    'vault_pan.pdf',
    await buildVaultCertificatePdf(
      'INCOME TAX DEPARTMENT — CORPORATE PAN',
      'Permanent Account Number Verification Record',
      [
        ['Permanent Account Number', VAULT_DATA.pan],
        ['Entity Legal Name', VAULT_DATA.company_name],
        ['Entity Category', 'Private Limited Company'],
        ['Authorized Signatory', VAULT_DATA.authorized_signatory],
        ['Verification Status', 'ACTIVE'],
      ],
      'Corporate PAN verification summary maintained in local MSME Vault RAM for automated bid compilation.',
    ),
  );

  vaultPdfStore.set(
    'vault_gst.pdf',
    await buildVaultCertificatePdf(
      'GOODS AND SERVICES TAX REGISTRATION CERTIFICATE',
      'Form GST REG-06 — Government of India',
      [
        ['GSTIN', VAULT_DATA.gstin],
        ['Legal Name', VAULT_DATA.company_name],
        ['Trade Niche', VAULT_DATA.niche],
        ['State Jurisdiction', 'Maharashtra (State Code 27)'],
        ['Filing Compliance Status', 'ACTIVE & REGULAR'],
        ['Principal Place of Business', VAULT_DATA.registered_address],
      ],
      'GST registration verified active for inter-state and intra-state supply, installation, and commissioning of solar electrical equipment.',
    ),
  );

  vaultPdfStore.set(
    'vault_bis.pdf',
    await buildVaultCertificatePdf(
      'BUREAU OF INDIAN STANDARDS — CERTIFICATE OF CONFORMITY',
      'Product Certification Scheme (CRS / ISI Mark)',
      [
        ['Applicable Indian Standard', `${VAULT_DATA.bis_license} (Crystalline Silicon Terrestrial PV Modules & Luminaires)`],
        ['License Holder', VAULT_DATA.company_name],
        ['Certificate Validity', `Active through ${VAULT_DATA.dsc_valid_till}`],
        ['Quality System', 'ISO 9001:2015 Certified Manufacturing & Testing'],
        ['Past Delivery Proof', `${VAULT_DATA.past_proof_type} Verified on GeM`],
      ],
      'Confirms full conformity to BIS IS-14286 standards for solar LED luminaires, off-grid solar inverters, and solar water pumping systems.',
    ),
  );

  // Generate 3 Realistic Multi-Page GeM Tender PDFs
  for (const tender of SAMPLE_TENDERS) {
    const bytes = await buildSampleTenderPdf(tender);
    tenderPdfStore.set(tender.summary.id, bytes);
  }

  initialized = true;
}

/**
 * Returns the raw PDF bytes for an allowlisted MSME Vault certificate from RAM.
 */
export async function getVaultPdfBytes(filename: string): Promise<Uint8Array | undefined> {
  await ensureSamplePdfsGenerated();
  return vaultPdfStore.get(filename);
}

/**
 * Returns the raw PDF bytes for a sample GeM tender specification from RAM.
 */
export async function getSampleTenderPdfBytes(bidId: string): Promise<Uint8Array | undefined> {
  await ensureSamplePdfsGenerated();
  return tenderPdfStore.get(bidId);
}

/**
 * Generates a formal single-page compliance declaration PDF (Non-Blacklisting
 * Affidavit or MSME EMD Exemption Declaration) stamped with company letterhead in RAM.
 */
export async function generateDeclarationPdf(
  bidId: string,
  tenderTitle: string,
  docType: DeclarationType,
  vault: VaultData = VAULT_DATA,
  generatedAt: Date = new Date(),
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const today = generatedAt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
  const timestamp = formatCompilationTimestamp(generatedAt);

  // Letterhead header
  page.drawRectangle({
    x: 42,
    y: 736,
    width: 511.28,
    height: 68,
    color: KINARI,
    borderColor: BORDER,
    borderWidth: 1,
  });
  page.drawLine({
    start: { x: 42, y: 736 },
    end: { x: 553.28, y: 736 },
    color: MATSU,
    thickness: 2,
  });

  page.drawText(sanitizePdfText(vault.company_name.toUpperCase()), {
    x: 56,
    y: 780,
    size: 13.5,
    font: fontBold,
    color: SUMI,
  });
  page.drawText(sanitizePdfText(vault.registered_address), {
    x: 56,
    y: 762,
    size: 8.5,
    font: fontRegular,
    color: MUTED,
  });
  page.drawText(
    sanitizePdfText(`GSTIN: ${vault.gstin}  |  PAN: ${vault.pan}  |  Udyam: ${vault.udyam}`),
    {
      x: 56,
      y: 746,
      size: 8.5,
      font: fontMono,
      color: MATSU,
    },
  );

  const isAffidavit = docType === 'affidavit';
  const heading = isAffidavit
    ? 'SELF-DECLARATION: NON-BLACKLISTING AFFIDAVIT'
    : 'MSME EARNEST MONEY DEPOSIT (EMD) EXEMPTION DECLARATION';

  page.drawText(`Date: ${today}`, {
    x: 420,
    y: 710,
    size: 9.5,
    font: fontRegular,
    color: MUTED,
  });
  page.drawText(`Ref Bid ID: ${sanitizePdfText(bidId)}`, {
    x: 48,
    y: 710,
    size: 9.5,
    font: fontMono,
    color: SUMI,
  });
  page.drawText(`Generated: ${sanitizePdfText(timestamp)}`, {
    x: 48,
    y: 694,
    size: 8.5,
    font: fontMono,
    color: MUTED,
  });

  page.drawText(heading, {
    x: 48,
    y: 668,
    size: 13,
    font: fontBold,
    color: SUMI,
  });
  page.drawLine({
    start: { x: 48, y: 660 },
    end: { x: 547, y: 660 },
    color: BORDER,
    thickness: 1,
  });

  const paragraphs = isAffidavit
    ? [
        `To, The Tender Inviting Authority (Bid No.: ${bidId}).`,
        `Subject: Non-Blacklisting Undertaking for "${tenderTitle}".`,
        `I, ${vault.authorized_signatory}, on behalf of ${vault.company_name} (PAN: ${vault.pan}, GSTIN: ${vault.gstin}), hereby solemnly affirm and declare that our organization has NOT been blacklisted, debarred, suspended, or banned from participating in government procurement by any Ministry, Department, PSU, Municipal Corporation, or GeM / CPPP authority in India as on ${today}.`,
        'We further affirm that no criminal or vigilance proceedings relating to corrupt, fraudulent, or collusive bidding practices are pending against the company or its directors.',
        'In the event that any part of this declaration is found to be false or misleading at any stage of evaluation or contract execution, the Procuring Authority shall have full liberty to reject our bid or terminate the contract without prejudice.',
      ]
    : [
        `To, The Tender Inviting Authority (Bid No.: ${bidId}).`,
        `Subject: Claim for 100% Earnest Money Deposit (EMD) Exemption under Public Procurement Policy for MSEs for "${tenderTitle}".`,
        `We, ${vault.company_name}, are a registered Micro / Small Enterprise under the MSMED Act, 2006 holding active Udyam Registration Number ${vault.udyam} classified under NIC Code ${vault.nic_code} (${vault.niche}).`,
        'In accordance with the Public Procurement Policy for Micro and Small Enterprises (MSEs) Order and GeM General Terms & Conditions, we hereby request complete exemption from submission of Earnest Money Deposit (EMD) for the referenced bid.',
        'We enclose our verified Udyam Registration Certificate, GSTIN Certificate, Corporate PAN, and BIS Product Certification as supporting enclosures within this bid pack.',
      ];

  let y = 632;
  for (const para of paragraphs) {
    y = drawWrappedParagraph(
      page,
      sanitizePdfText(para),
      48,
      y,
      498,
      fontRegular,
      10.5,
      16.5,
      SUMI,
    );
    y -= 14;
  }

  // Signatory block
  page.drawText('For and on behalf of,', {
    x: 48,
    y: 204,
    size: 9.5,
    font: fontRegular,
    color: MUTED,
  });
  page.drawText(sanitizePdfText(vault.company_name), {
    x: 48,
    y: 186,
    size: 11,
    font: fontBold,
    color: SUMI,
  });
  page.drawLine({
    start: { x: 48, y: 136 },
    end: { x: 240, y: 136 },
    color: SUMI,
    thickness: 0.8,
  });
  page.drawText(sanitizePdfText(vault.authorized_signatory), {
    x: 48,
    y: 120,
    size: 10,
    font: fontBold,
    color: SUMI,
  });
  page.drawText(`Digitally Prepared for Class-3 DSC Signing (Valid till ${vault.dsc_valid_till})`, {
    x: 48,
    y: 104,
    size: 8.5,
    font: fontRegular,
    color: MATSU,
  });

  page.drawText(
    sanitizePdfText(`TenderGuard AI In-Memory Declaration | Bid: ${bidId} | Compiled: ${timestamp}`),
    {
      x: 48,
      y: 52,
      size: 8,
      font: fontMono,
      color: MUTED,
    },
  );

  return pdfDoc.save();
}

/**
 * Compiles a fresh, uncached per-tender Bid Pack PDF in server RAM containing
 * a Cover Page with Table of Contents, optional declarations, and 4 Vault certificates.
 */
export async function generateCompiledBidPack(options: {
  bidId: string;
  tenderTitle: string;
  buyer: string;
  includeAffidavit: boolean;
  includeMsmeExemption: boolean;
  vault?: VaultData;
  generatedAt?: Date;
}): Promise<Uint8Array> {
  await ensureSamplePdfsGenerated();
  const vault = options.vault ?? VAULT_DATA;
  const generatedAt = options.generatedAt ?? new Date();
  const timestamp = formatCompilationTimestamp(generatedAt);

  const mergedPdf = await PDFDocument.create();
  mergedPdf.setTitle(sanitizePdfText(`Bid Pack - ${options.bidId}`));
  mergedPdf.setSubject(sanitizePdfText(options.tenderTitle));
  mergedPdf.setCreator('TenderGuard AI');
  mergedPdf.setCreationDate(generatedAt);
  mergedPdf.setModificationDate(generatedAt);
  const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);
  const fontMono = await mergedPdf.embedFont(StandardFonts.Courier);

  // Page 1: Cover Page + Table of Contents
  const coverPage = mergedPdf.addPage([A4_PAGE_WIDTH, A4_PAGE_HEIGHT]);
  coverPage.drawRectangle({
    x: 36,
    y: 36,
    width: 523.28,
    height: 769.89,
    borderColor: BORDER,
    borderWidth: 1,
  });
  coverPage.drawRectangle({
    x: 36,
    y: 670,
    width: 523.28,
    height: 135.89,
    color: KINARI,
  });
  coverPage.drawLine({
    start: { x: 36, y: 670 },
    end: { x: 559.28, y: 670 },
    color: MATSU,
    thickness: 3,
  });

  coverPage.drawText('TECHNICAL BID SUBMISSION PACK', {
    x: 56,
    y: 762,
    size: 20,
    font: fontBold,
    color: SUMI,
  });
  coverPage.drawText(`Bid Reference: ${sanitizePdfText(options.bidId)}`, {
    x: 56,
    y: 734,
    size: 11.5,
    font: fontMono,
    color: MATSU,
  });
  drawWrappedParagraph(
    coverPage,
    sanitizePdfText(options.tenderTitle),
    56,
    708,
    480,
    fontRegular,
    10.5,
    15,
    SUMI,
  );

  coverPage.drawText('SUBMITTED BY (VERIFIED MSME BIDDER)', {
    x: 56,
    y: 630,
    size: 9,
    font: fontBold,
    color: MUTED,
  });
  coverPage.drawText(sanitizePdfText(vault.company_name), {
    x: 56,
    y: 608,
    size: 13,
    font: fontBold,
    color: SUMI,
  });
  coverPage.drawText(
    sanitizePdfText(
      `GSTIN: ${vault.gstin}  |  PAN: ${vault.pan}  |  Udyam: ${vault.udyam}  |  NIC: ${vault.nic_code}`,
    ),
    {
      x: 56,
      y: 588,
      size: 9,
      font: fontMono,
      color: MUTED,
    },
  );
  coverPage.drawText(`Procuring Buyer: ${sanitizePdfText(options.buyer)}`, {
    x: 56,
    y: 568,
    size: 10,
    font: fontRegular,
    color: SUMI,
  });
  coverPage.drawText(`Compiled Timestamp: ${sanitizePdfText(timestamp)}`, {
    x: 56,
    y: 550,
    size: 9,
    font: fontMono,
    color: MATSU,
  });

  // Table of Contents
  coverPage.drawText('TABLE OF CONTENTS & ENCLOSED DOCUMENTS', {
    x: 56,
    y: 518,
    size: 10.5,
    font: fontBold,
    color: SUMI,
  });
  coverPage.drawLine({
    start: { x: 56, y: 508 },
    end: { x: 539, y: 508 },
    color: BORDER,
    thickness: 1,
  });

  const tocItems: Array<{ label: string; source: string }> = [
    { label: '01. Cover Page & Submission Index', source: 'Auto-Compiled' },
  ];
  let idx = 2;
  const pad = (n: number) => String(n).padStart(2, '0');

  if (options.includeAffidavit) {
    tocItems.push({
      label: `${pad(idx++)}. Non-Blacklisting Affidavit (${options.bidId})`,
      source: 'Auto-Generated',
    });
  }
  if (options.includeMsmeExemption) {
    tocItems.push({
      label: `${pad(idx++)}. MSME EMD Exemption Declaration`,
      source: 'Auto-Generated',
    });
  }
  tocItems.push(
    { label: `${pad(idx++)}. Udyam MSME Registration Certificate (${vault.udyam})`, source: 'MSME Vault' },
    { label: `${pad(idx++)}. Corporate PAN Verification Record (${vault.pan})`, source: 'MSME Vault' },
    { label: `${pad(idx++)}. GST Registration Certificate (${vault.gstin})`, source: 'MSME Vault' },
    { label: `${pad(idx++)}. BIS Product Certification (${vault.bis_license})`, source: 'MSME Vault' },
  );

  let tocY = 482;
  for (const item of tocItems) {
    coverPage.drawText(sanitizePdfText(item.label), {
      x: 56,
      y: tocY,
      size: 10,
      font: fontRegular,
      color: SUMI,
    });
    coverPage.drawText(item.source, {
      x: 448,
      y: tocY,
      size: 9,
      font: fontBold,
      color: MATSU,
    });
    coverPage.drawLine({
      start: { x: 56, y: tocY - 10 },
      end: { x: 539, y: tocY - 10 },
      color: BORDER,
      thickness: 0.5,
    });
    tocY -= 30;
  }

  coverPage.drawText(
    'Compiled locally in RAM by TenderGuard AI — Zero third-party document leakage.',
    {
      x: 56,
      y: 64,
      size: 8.5,
      font: fontRegular,
      color: MUTED,
    },
  );

  const appendPdfBytes = async (bytes: Uint8Array) => {
    const srcDoc = await PDFDocument.load(bytes);
    const copied = await mergedPdf.copyPages(srcDoc, srcDoc.getPageIndices());
    for (const p of copied) {
      mergedPdf.addPage(p);
    }
  };

  if (options.includeAffidavit) {
    const affidavitBytes = await generateDeclarationPdf(
      options.bidId,
      options.tenderTitle,
      'affidavit',
      vault,
      generatedAt,
    );
    await appendPdfBytes(affidavitBytes);
  }

  if (options.includeMsmeExemption) {
    const exemptionBytes = await generateDeclarationPdf(
      options.bidId,
      options.tenderTitle,
      'msme_exemption',
      vault,
      generatedAt,
    );
    await appendPdfBytes(exemptionBytes);
  }

  for (const filename of ORDERED_VAULT_PDF_FILES) {
    const bytes = vaultPdfStore.get(filename);
    if (bytes) {
      await appendPdfBytes(bytes);
    }
  }

  return mergedPdf.save();
}
