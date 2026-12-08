import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import {
  buildOemEmailDraft,
  buildPreBidQueryLetter,
  calculateReadinessScore,
  computeProjectedReadinessScore,
  evaluateCompliance,
  extractClausesByRegex,
  matchOemContactForTender,
} from './complianceEngine.ts';
import { SAMPLE_TENDERS, VAULT_DATA } from './data.ts';
import { parsePdfPagesInRam } from './llmExtractor.ts';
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
} from './memoryStore.ts';
import {
  ensureSamplePdfsGenerated,
  generateCompiledBidPack,
  generateDeclarationPdf,
  getSampleTenderPdfBytes,
  getVaultPdfBytes,
} from './pdfService.ts';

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

test('Indian Railways 5482910 triggers Turnover disqualifier, DSC Expiry Time-Bomb (60d vs 90d), EMD savings, and exact score formula', async () => {
  await ensureSamplePdfsGenerated();
  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5482910');
  assert.ok(pdfBytes);

  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);

  assert.equal(extracted.bid_number, 'GEM/2026/B/5482910');
  assert.equal(extracted.min_turnover_cr, 5.0);
  assert.equal(extracted.emd_amount, 50000);
  assert.equal(extracted.bid_validity_days, 90);
  assert.equal(extracted.past_experience_years, 3);
  assert.equal(extracted.requires_bis, true);
  assert.equal(extracted.requires_maf, true);
  assert.equal(extracted.requires_non_blacklisting, true);
  assert.equal(extracted.msme_emd_exempt, true);

  const reportAtDefault = evaluateCompliance(
    extracted,
    VAULT_DATA,
    DEFAULT_SIMULATOR,
    'offline_fallback',
    { buyer: 'Indian Railways', deadlineDays: 6 },
  );

  // 2 red disqualifiers (Turnover + DSC Time-Bomb 60 < 90) + 2 yellow warnings (Affidavit + MSME Declaration)
  // Exact formula: 100 - (2 * 20) - (2 * 10) = 40
  assert.equal(reportAtDefault.summary.disqualifiers, 2);
  assert.equal(reportAtDefault.summary.warnings, 2);
  assert.equal(reportAtDefault.readiness_score, 40);
  assert.equal(reportAtDefault.tender_id, 'GEM/2026/B/5482910');
  assert.equal(reportAtDefault.requirements.emd_amount, 50000);
  assert.equal(reportAtDefault.requirements.mse_emd_exempt, true);
  assert.equal(reportAtDefault.requirements.bid_validity_days, 90);

  const dscCard = reportAtDefault.results.find((r) => r.id === 'dsc');
  assert.equal(dscCard?.status, 'disqualifier');
  assert.ok(dscCard?.reason.includes('60 days'));
  assert.ok(dscCard?.reason.includes('90-day bid validity'));

  const emdCard = reportAtDefault.results.find((r) => r.id === 'emd_exemption_status');
  assert.equal(emdCard?.status, 'pass');
  assert.ok(emdCard?.title.includes('MSE EMD Exemption Applicable (Saves ₹50,000)'));

  // Raising turnover to 6.0 Cr removes Turnover disqualifier -> 1 red + 2 yellow => 100 - 20 - 20 = 60
  const reportAt6Cr = evaluateCompliance(
    extracted,
    VAULT_DATA,
    { ...DEFAULT_SIMULATOR, simulated_turnover: 6.0 },
    'offline_fallback',
  );
  assert.equal(reportAt6Cr.summary.disqualifiers, 1);
  assert.equal(reportAt6Cr.readiness_score, 60);

  // Auto-fixing both warnings lifts 60 -> 80
  assert.equal(computeProjectedReadinessScore(reportAt6Cr, true, true), 80);
});

test('NTPC 5491024 passes 60-day validity & turnover at 3.5 Cr, saves ₹1,25,000 EMD, and reacts to simulator flags', async () => {
  await ensureSamplePdfsGenerated();
  const pdfBytes = await getSampleTenderPdfBytes('GEM/2026/B/5491024');
  assert.ok(pdfBytes);

  const pages = await parsePdfPagesInRam(pdfBytes);
  const extracted = extractClausesByRegex(pages);
  assert.equal(extracted.min_turnover_cr, 3.0);
  assert.equal(extracted.emd_amount, 125000);
  assert.equal(extracted.bid_validity_days, 60);
  assert.equal(extracted.requires_crac, true);

  // 0 disqualifiers, 2 yellow warnings -> 100 - 20 = 80
  const passReport = evaluateCompliance(
    extracted,
    VAULT_DATA,
    DEFAULT_SIMULATOR,
    'offline_fallback',
  );
  assert.equal(passReport.summary.disqualifiers, 0);
  assert.equal(passReport.readiness_score, 80);
  assert.equal(computeProjectedReadinessScore(passReport, true, true), 100);

  // Simulating 3 disqualifiers + 2 warnings -> 100 - 60 - 20 = 20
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
  assert.equal(failReport.readiness_score, 20);
});

test('simulating missing MAF produces external_action (-5 score) with deadline-aware OEM email draft', async () => {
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
    { deadlineDays: 6 },
  );

  // 1 red (DSC time-bomb) + 2 yellow + 1 orange => 100 - 20 - 20 - 5 = 55
  assert.equal(report.summary.external_actions, 1);
  assert.equal(report.readiness_score, 55);
  assert.equal(calculateReadinessScore(report.results), 55);

  const mafRule = report.results.find((r) => r.id === 'maf');
  assert.ok(mafRule);
  assert.equal(mafRule.status, 'external_action');
  assert.ok(mafRule.oem_email_draft?.body.includes('Closes in 6 days'));
  assert.ok(mafRule.oem_email_draft?.body.includes(VAULT_DATA.company_name));
  assert.ok(mafRule.oem_email_draft?.body.includes('GEM/2026/B/5482910'));
});

test('builds local Pre-Bid Query clarification letter and OEM email draft without leaking PII', () => {
  const preBid = buildPreBidQueryLetter(VAULT_DATA, {
    bid_id: 'GEM/2026/B/5482910',
    tender_title: 'Supply of 120W Solar LED Streetlights',
    clause_title: 'Minimum Annual Turnover',
    required_value: 'Minimum ₹5.0 Cr average annual turnover',
    current_vault_value: '₹3.5 Cr verified annual turnover',
    citation: 'Page 1, Clause 1.4',
  });

  assert.ok(preBid.subject.includes('GEM/2026/B/5482910'));
  assert.ok(preBid.letter_text.includes('Tender Inviting Authority'));
  assert.ok(preBid.letter_text.includes('Page 1, Clause 1.4'));
  assert.ok(preBid.letter_text.includes(VAULT_DATA.gstin));
  assert.ok(preBid.letter_text.includes(VAULT_DATA.pan));

  const oemEmail = buildOemEmailDraft(
    VAULT_DATA,
    'GEM/2026/B/5482910',
    'Supply of 120W Solar LED Streetlights',
    null,
    { deadlineDays: 4, oemNameOverride: 'Helios LED Systems' },
  );
  assert.ok(oemEmail.subject.includes('GEM/2026/B/5482910'));
  assert.ok(oemEmail.body.includes('Helios LED Systems Compliance Team'));
  assert.ok(oemEmail.body.includes('Closes in 4 days'));
});

test('generates declaration previews and compiles unique per-tender dynamic Bid Packs in RAM', async () => {
  const t1 = new Date('2026-12-07T10:15:30Z');
  const t2 = new Date('2026-12-07T10:16:45Z');

  const affidavitBytes = await generateDeclarationPdf(
    'GEM/2026/B/5491024',
    'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    'affidavit',
    VAULT_DATA,
    t1,
  );
  assert.equal((await PDFDocument.load(affidavitBytes)).getPageCount(), 1);

  const fullPack = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5491024',
    tenderTitle: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    buyer: 'NTPC Limited',
    includeAffidavit: true,
    includeMsmeExemption: true,
    vault: VAULT_DATA,
    generatedAt: t1,
  });
  assert.equal((await PDFDocument.load(fullPack)).getPageCount(), 7);
  const fullText = (await parsePdfPagesInRam(fullPack)).map((p) => p.text).join('\n');
  assert.ok(fullText.includes('GEM/2026/B/5491024'));
  assert.ok(fullText.includes('NON-BLACKLISTING AFFIDAVIT'));
  assert.ok(fullText.includes('MSME EARNEST MONEY DEPOSIT (EMD) EXEMPTION DECLARATION'));
  assert.ok(fullText.includes('Compiled Timestamp:'));

  const affidavitOnlyPack = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5482910',
    tenderTitle: 'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
    buyer: 'Indian Railways',
    includeAffidavit: true,
    includeMsmeExemption: false,
    vault: VAULT_DATA,
    generatedAt: t2,
  });
  assert.equal((await PDFDocument.load(affidavitOnlyPack)).getPageCount(), 6);

  const minimalPack = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5491024',
    tenderTitle: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    buyer: 'NTPC Limited',
    includeAffidavit: false,
    includeMsmeExemption: false,
    vault: VAULT_DATA,
    generatedAt: t2,
  });
  assert.equal((await PDFDocument.load(minimalPack)).getPageCount(), 5);
});

test('matches OEM contacts based on tender requirements and manages in-memory history/contacts', async () => {
  resetMemoryStoresForTests();
  await ensureSamplePdfsGenerated();

  const contacts = getOemContacts();
  const ledMatch = matchOemContactForTender(
    'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
    'BIS IS-14286 LED luminaires',
    contacts,
  );
  assert.equal(ledMatch?.company_name, 'SuryaLume LED Systems Pvt. Ltd.');

  const added = addOemContact({
    company_name: 'Helios Streetlight India',
    email: 'maf@helios-led.in',
    specialty: '120W Solar LED Streetlights & BIS Luminaires',
  });
  const upgradedMatch = matchOemContactForTender(
    'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
    'BIS IS-14286',
    getOemContacts(),
  );
  assert.equal(upgradedMatch?.id, added.id);

  assert.equal(validateOemContactInput({ company_name: 'Acme', email: 'bad' }).ok, false);
  assert.equal(deleteOemContact(added.id), true);

  const sampleReport = {
    tender_id: 'GEM/2026/B/5482910',
    bid_id: 'GEM/2026/B/5482910',
    tender_title: 'Solar LED Streetlights',
    buyer: 'Indian Railways',
    deadline_days: 6,
    extraction_mode: 'offline_fallback' as const,
    readiness_score: 40,
    requirements: {
      min_turnover: 5.0,
      emd_amount: 50000,
      mse_emd_exempt: true,
      requires_bis: true,
      requires_oem_maf: true,
      requires_affidavit: true,
      past_experience_years: 3,
      bid_validity_days: 90,
    },
    citations: {
      turnover: 'Page 1, Clause 1.4',
      oem_maf: 'Page 2, Clause 2.2',
      emd: 'Page 3, Clause 3.2',
      validity: 'Page 2, Clause 2.3',
    },
    summary: { passed: 4, warnings: 2, external_actions: 0, disqualifiers: 2 },
    results: [],
  };

  const entry = recordAuditHistory(sampleReport, DEFAULT_SIMULATOR);
  assert.equal(getAuditHistory().length, 1);
  assert.equal(deleteAuditHistoryEntry(entry.history_id), true);
  clearAuditHistory();
  assert.equal(getAuditHistory().length, 0);
});
