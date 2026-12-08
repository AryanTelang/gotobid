import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import {
  computeProjectedReadinessScore,
  evaluateCompliance,
  extractClausesByRegex,
  matchOemContactForTender,
} from './complianceEngine';
import { SAMPLE_TENDERS, VAULT_DATA } from './data';
import { parsePdfPagesInRam } from './llmExtractor';
import {
  addOemContact,
  clearAuditHistory,
  deleteAuditHistoryEntry,
  deleteOemContact,
  getAuditHistory,
  getOemContacts,
  recordAuditHistory,
  resetMemoryStoresForTests,
  validateOemContactInput,
} from './memoryStore';
import {
  ensureSamplePdfsGenerated,
  generateCompiledBidPack,
  generateDeclarationPdf,
  getSampleTenderPdfBytes,
  getVaultPdfBytes,
} from './pdfService';

const DEFAULT_SIMULATOR = {
  simulated_turnover: 3.5,
  simulate_missing_bis: false,
  simulate_expired_dsc: false,
  simulate_missing_maf: false,
  simulate_cc_instead_of_crac: false,
};

test('generates all 4 vault PDFs and 3 multi-page tender PDFs in RAM', async () => {
  await ensureSamplePdfsGenerated();

  for (const doc of VAULT_DATA.documents) {
    const bytes = await getVaultPdfBytes(doc.filename);
    assert.ok(bytes && bytes.length > 500, `Vault PDF missing: ${doc.filename}`);
    const parsed = await PDFDocument.load(bytes);
    assert.equal(parsed.getPageCount(), 1);
  }

  for (const tender of SAMPLE_TENDERS) {
    const bytes = await getSampleTenderPdfBytes(tender.summary.id);
    assert.ok(bytes && bytes.length > 1000, `Tender PDF missing: ${tender.summary.id}`);
    const pages = await parsePdfPagesInRam(bytes);
    assert.equal(pages.length, 3, `Expected 3 pages for ${tender.summary.id}`);
  }
});

test('regex extractor parses Indian Railways 5482910 clauses and triggers turnover disqualifier at 3.5 Cr', async () => {
  await ensureSamplePdfsGenerated();
  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5482910');
  assert.ok(pdfBytes);

  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);

  assert.equal(extracted.bid_number, 'GEM/2026/B/5482910');
  assert.equal(extracted.min_turnover_cr, 5.0);
  assert.equal(extracted.requires_bis, true);
  assert.equal(extracted.requires_maf, true);
  assert.equal(extracted.requires_non_blacklisting, true);
  assert.equal(extracted.msme_emd_exempt, true);
  assert.equal(extracted.turnover_citation.page, 1);
  assert.equal(extracted.maf_citation.page, 2);

  const reportAtDefault = evaluateCompliance(
    extracted,
    VAULT_DATA,
    DEFAULT_SIMULATOR,
    'offline_fallback',
  );
  assert.equal(reportAtDefault.summary.disqualifiers, 1);
  assert.equal(reportAtDefault.summary.warnings, 2);
  assert.ok(reportAtDefault.readiness_score <= 48);

  const reportAt6Cr = evaluateCompliance(
    extracted,
    VAULT_DATA,
    { ...DEFAULT_SIMULATOR, simulated_turnover: 6.0 },
    'offline_fallback',
  );
  assert.equal(reportAt6Cr.summary.disqualifiers, 0);
  assert.ok(reportAt6Cr.readiness_score > reportAtDefault.readiness_score);

  const boosted = computeProjectedReadinessScore(reportAt6Cr, true, true);
  assert.equal(boosted, 100);
});

test('simulating missing MAF produces external_action with pre-filled OEM email draft (never faked)', async () => {
  await ensureSamplePdfsGenerated();
  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5482910');
  assert.ok(pdfBytes);

  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);

  const report = evaluateCompliance(
    extracted,
    VAULT_DATA,
    { ...DEFAULT_SIMULATOR, simulated_turnover: 5.5, simulate_missing_maf: true },
    'offline_fallback',
  );

  assert.equal(report.summary.external_actions, 1);
  const mafRule = report.results.find((r) => r.id === 'maf');
  assert.ok(mafRule);
  assert.equal(mafRule.status, 'external_action');
  assert.ok(mafRule.oem_email_draft?.body.includes(VAULT_DATA.company_name));
  assert.ok(mafRule.oem_email_draft?.body.includes(VAULT_DATA.gstin));
  assert.ok(mafRule.oem_email_draft?.body.includes('GEM/2026/B/5482910'));
});

test('NTPC 5491024 enforces CRAC and flags CC simulation as disqualifier', async () => {
  await ensureSamplePdfsGenerated();
  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5491024');
  assert.ok(pdfBytes);

  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);
  assert.equal(extracted.min_turnover_cr, 3.0);
  assert.equal(extracted.requires_crac, true);

  const passReport = evaluateCompliance(
    extracted,
    VAULT_DATA,
    DEFAULT_SIMULATOR,
    'offline_fallback',
  );
  assert.equal(passReport.summary.disqualifiers, 0);

  const failReport = evaluateCompliance(
    extracted,
    VAULT_DATA,
    {
      ...DEFAULT_SIMULATOR,
      simulate_cc_instead_of_crac: true,
      simulate_expired_dsc: true,
      simulate_missing_bis: true,
    },
    'offline_fallback',
  );
  assert.equal(failReport.summary.disqualifiers, 3);
});

test('generates declaration previews and compiles merged multi-page Submission_Bid_Pack.pdf', async () => {
  const affidavitBytes = await generateDeclarationPdf(
    'GEM/2026/B/5491024',
    'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    'affidavit',
    VAULT_DATA,
  );
  const affidavitDoc = await PDFDocument.load(affidavitBytes);
  assert.equal(affidavitDoc.getPageCount(), 1);

  const fullPack = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5491024',
    tenderTitle: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    buyer: 'NTPC Limited',
    includeAffidavit: true,
    includeMsmeExemption: true,
    vault: VAULT_DATA,
  });
  const fullPackDoc = await PDFDocument.load(fullPack);
  // 1 Cover + 2 Declarations + 4 Vault PDFs = 7 pages
  assert.equal(fullPackDoc.getPageCount(), 7);

  const minimalPack = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5491024',
    tenderTitle: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    buyer: 'NTPC Limited',
    includeAffidavit: false,
    includeMsmeExemption: false,
    vault: VAULT_DATA,
  });
  const minimalPackDoc = await PDFDocument.load(minimalPack);
  // 1 Cover + 4 Vault PDFs = 5 pages
  assert.equal(minimalPackDoc.getPageCount(), 5);
});

test('matches OEM contacts based on tender requirements and injects contact into MAF email draft', async () => {
  resetMemoryStoresForTests();
  await ensureSamplePdfsGenerated();

  const contacts = getOemContacts();
  const ledMatch = matchOemContactForTender(
    'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
    'BIS IS-14286 LED luminaires',
    contacts,
  );
  assert.equal(ledMatch?.company_name, 'SuryaLume LED Systems Pvt. Ltd.');

  const inverterMatch = matchOemContactForTender(
    'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    '50kW solar inverter',
    contacts,
  );
  assert.equal(inverterMatch?.company_name, 'VoltPeak Solar Power Systems Ltd.');

  // Adding a specialized LED OEM contact takes precedence on matching LED tenders
  const added = addOemContact({
    company_name: 'Helios Streetlight India',
    email: 'maf@helios-led.in',
    specialty: '120W Solar LED Streetlights & BIS Luminaires',
  });

  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5482910');
  assert.ok(pdfBytes);
  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);

  const report = evaluateCompliance(
    extracted,
    VAULT_DATA,
    { ...DEFAULT_SIMULATOR, simulate_missing_maf: true },
    'offline_fallback',
    { oemContacts: getOemContacts() },
  );

  const mafRule = report.results.find((r) => r.id === 'maf');
  assert.equal(mafRule?.oem_email_draft?.to, 'maf@helios-led.in');
  assert.equal(mafRule?.oem_email_draft?.matched_contact_name, added.company_name);
  assert.ok(mafRule?.oem_email_draft?.body.includes('Helios Streetlight India'));
});

test('in-memory audit history records, removes, clears and validates OEM contacts', async () => {
  resetMemoryStoresForTests();

  const badEmail = validateOemContactInput({
    company_name: 'Acme Solar',
    email: 'not-an-email',
  });
  assert.equal(badEmail.ok, false);

  const badName = validateOemContactInput({
    company_name: 'A',
    email: 'valid@example.com',
  });
  assert.equal(badName.ok, false);

  const valid = validateOemContactInput({
    company_name: 'Lumina Solar Corp',
    email: 'Bids@LuminaSolar.in',
    specialty: 'Solar LED Streetlights',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.email, 'bids@luminasolar.in');
    const saved = addOemContact(valid.data);
    assert.equal(deleteOemContact(saved.id), true);
  }

  const entry1 = recordAuditHistory(
    {
      bid_id: 'GEM/2026/B/5482910',
      tender_title: 'Solar LED Streetlights',
      buyer: 'Indian Railways',
      extraction_mode: 'offline_fallback',
      readiness_score: 48,
      summary: { passed: 4, warnings: 2, external_actions: 0, disqualifiers: 1 },
      results: [],
    },
    DEFAULT_SIMULATOR,
  );
  const entry2 = recordAuditHistory(
    {
      bid_id: 'GEM/2026/B/5491024',
      tender_title: 'Off-Grid Solar Inverter',
      buyer: 'NTPC Limited',
      extraction_mode: 'live_ai',
      readiness_score: 81,
      summary: { passed: 5, warnings: 2, external_actions: 0, disqualifiers: 0 },
      results: [],
    },
    DEFAULT_SIMULATOR,
  );

  assert.equal(getAuditHistory().length, 2);
  assert.equal(getAuditHistory()[0].history_id, entry2.history_id);

  assert.equal(deleteAuditHistoryEntry(entry1.history_id), true);
  assert.equal(getAuditHistory().length, 1);

  clearAuditHistory();
  assert.equal(getAuditHistory().length, 0);
});
