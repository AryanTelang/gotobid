import assert from 'node:assert/strict';
import test from 'node:test';
import { PDFDocument } from 'pdf-lib';
import { VAULT_DATA } from './data.ts';
import { generateCompiledBidPack } from './pdfService.ts';

test('generateCompiledBidPack returns valid non-empty PDF bytes starting with %PDF', async () => {
  const bytes = await generateCompiledBidPack({
    bidId: 'GEM/2026/B/5482910',
    tenderTitle: 'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
    buyer: 'Indian Railways',
    includeAffidavit: true,
    includeMsmeExemption: true,
    vault: VAULT_DATA,
    generatedAt: new Date('2026-12-08T01:00:00Z'),
  });

  assert.ok(bytes instanceof Uint8Array, 'Expected Uint8Array PDF output');
  assert.ok(bytes.length > 2000, 'Expected non-empty compiled Bid Pack PDF');

  const header = Buffer.from(bytes.subarray(0, 4)).toString('ascii');
  assert.equal(header, '%PDF', 'Compiled PDF must begin with the %PDF magic header');
});

test('toggling includeAffidavit and includeMsmeExemption changes PDF page count and byte output', async () => {
  const fixedDate = new Date('2026-12-08T01:05:00Z');
  const baseOptions = {
    bidId: 'GEM/2026/B/5491024',
    tenderTitle: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
    buyer: 'NTPC Limited',
    vault: VAULT_DATA,
    generatedAt: fixedDate,
  };

  const bothDeclarations = await generateCompiledBidPack({
    ...baseOptions,
    includeAffidavit: true,
    includeMsmeExemption: true,
  });

  const affidavitOnly = await generateCompiledBidPack({
    ...baseOptions,
    includeAffidavit: true,
    includeMsmeExemption: false,
  });

  const exemptionOnly = await generateCompiledBidPack({
    ...baseOptions,
    includeAffidavit: false,
    includeMsmeExemption: true,
  });

  const neitherDeclaration = await generateCompiledBidPack({
    ...baseOptions,
    includeAffidavit: false,
    includeMsmeExemption: false,
  });

  const bothPages = (await PDFDocument.load(bothDeclarations)).getPageCount();
  const affidavitOnlyPages = (await PDFDocument.load(affidavitOnly)).getPageCount();
  const exemptionOnlyPages = (await PDFDocument.load(exemptionOnly)).getPageCount();
  const neitherPages = (await PDFDocument.load(neitherDeclaration)).getPageCount();

  assert.equal(bothPages, 7, 'Cover + 2 declarations + 4 Vault PDFs should total 7 pages');
  assert.equal(affidavitOnlyPages, 6, 'Cover + affidavit + 4 Vault PDFs should total 6 pages');
  assert.equal(exemptionOnlyPages, 6, 'Cover + MSME exemption + 4 Vault PDFs should total 6 pages');
  assert.equal(neitherPages, 5, 'Cover + 4 Vault PDFs should total 5 pages');

  assert.notEqual(
    Buffer.from(bothDeclarations).compare(Buffer.from(neitherDeclaration)),
    0,
    'Byte output must differ when declarations are toggled off',
  );
  assert.notEqual(
    Buffer.from(affidavitOnly).compare(Buffer.from(exemptionOnly)),
    0,
    'Byte output must differ between affidavit-only and MSME-exemption-only packs',
  );
});
