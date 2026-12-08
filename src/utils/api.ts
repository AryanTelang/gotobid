import type {
  AuditHistoryEntry,
  BidSummary,
  ComplianceAuditReport,
  ComplianceCheckItem,
  DeclarationType,
  OemContact,
  SimulatorParams,
  VaultData,
} from '../types/tender';

export async function fetchVaultData(): Promise<VaultData> {
  const res = await fetch('/api/vault');
  if (!res.ok) {
    throw new Error('Could not load MSME Vault profile.');
  }
  return (await res.json()) as VaultData;
}

export async function fetchMatchedBids(): Promise<BidSummary[]> {
  const res = await fetch('/api/bids');
  if (!res.ok) {
    throw new Error('Could not load matched GeM tenders.');
  }
  const data = (await res.json()) as { bids: BidSummary[] };
  return data.bids;
}

export async function analyzeTenderBid(
  bidId: string,
  simulator: SimulatorParams,
): Promise<ComplianceAuditReport> {
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bid_id: bidId,
      ...simulator,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to run compliance audit.');
  }
  return (await res.json()) as ComplianceAuditReport;
}

export async function analyzeUploadedTenderPdf(
  file: File,
  simulator: SimulatorParams,
): Promise<ComplianceAuditReport> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('simulated_turnover', String(simulator.simulated_turnover));
  formData.append('simulate_missing_bis', String(simulator.simulate_missing_bis));
  formData.append('simulate_expired_dsc', String(simulator.simulate_expired_dsc));
  formData.append('simulate_missing_maf', String(simulator.simulate_missing_maf));
  formData.append(
    'simulate_cc_instead_of_crac',
    String(simulator.simulate_cc_instead_of_crac),
  );

  const res = await fetch('/api/analyze-upload', {
    method: 'POST',
    body: formData,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to analyze uploaded Tender PDF.');
  }
  return (await res.json()) as ComplianceAuditReport;
}

export async function fetchDeclarationPreviewBlob(
  bidId: string,
  tenderTitle: string,
  docType: DeclarationType,
): Promise<Blob> {
  const res = await fetch('/api/preview-declaration', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      bid_id: bidId,
      tender_title: tenderTitle,
      doc_type: docType,
    }),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not generate declaration preview.');
  }
  return await res.blob();
}

export async function fetchVaultDocumentBlob(filename: string): Promise<Blob> {
  const res = await fetch(`/api/documents/${encodeURIComponent(filename)}`);
  if (!res.ok) {
    throw new Error(`Could not open ${filename}.`);
  }
  return await res.blob();
}

export async function compileBidPackBlob(params: {
  bid_id: string;
  tender_title: string;
  buyer: string;
  include_affidavit: boolean;
  include_msme_exemption: boolean;
}): Promise<Blob> {
  const res = await fetch('/api/generate-bid-pack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to compile Submission_Bid_Pack.pdf.');
  }
  return await res.blob();
}

export async function fetchAuditHistory(): Promise<AuditHistoryEntry[]> {
  const res = await fetch('/api/audit-history');
  if (!res.ok) {
    throw new Error('Could not load audit history.');
  }
  const data = (await res.json()) as { history: AuditHistoryEntry[] };
  return data.history;
}

export async function deleteAuditHistoryItem(historyId: string): Promise<AuditHistoryEntry[]> {
  const res = await fetch(`/api/audit-history/${encodeURIComponent(historyId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Could not remove history entry.');
  }
  const data = (await res.json()) as { history: AuditHistoryEntry[] };
  return data.history;
}

export async function clearAuditHistoryApi(): Promise<AuditHistoryEntry[]> {
  const res = await fetch('/api/audit-history', { method: 'DELETE' });
  if (!res.ok) {
    throw new Error('Could not clear audit history.');
  }
  const data = (await res.json()) as { history: AuditHistoryEntry[] };
  return data.history;
}

export async function fetchOemContacts(): Promise<OemContact[]> {
  const res = await fetch('/api/oem-contacts');
  if (!res.ok) {
    throw new Error('Could not load OEM contacts.');
  }
  const data = (await res.json()) as { contacts: OemContact[] };
  return data.contacts;
}

export async function saveOemContact(input: {
  company_name: string;
  email: string;
  specialty: string;
}): Promise<{ contact: OemContact; contacts: OemContact[] }> {
  const res = await fetch('/api/oem-contacts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not save OEM contact.');
  }
  return (await res.json()) as { contact: OemContact; contacts: OemContact[] };
}

export async function removeOemContact(contactId: string): Promise<OemContact[]> {
  const res = await fetch(`/api/oem-contacts/${encodeURIComponent(contactId)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not remove OEM contact.');
  }
  const data = (await res.json()) as { contacts: OemContact[] };
  return data.contacts;
}

export function calculateClientProjectedScore(
  report: ComplianceAuditReport,
  includeAffidavit: boolean,
  includeMsmeExemption: boolean,
): number {
  const projected: ComplianceCheckItem[] = report.results.map((item) => {
    if (item.status === 'warning') {
      if (item.fix_id === 'affidavit' && includeAffidavit) {
        return { ...item, status: 'pass' };
      }
      if (item.fix_id === 'msme_exemption' && includeMsmeExemption) {
        return { ...item, status: 'pass' };
      }
    }
    return item;
  });

  if (projected.length === 0) return 0;
  let passed = 0;
  let warnings = 0;
  let external = 0;
  let disqualifiers = 0;
  for (const r of projected) {
    if (r.status === 'pass') passed += 1;
    else if (r.status === 'warning') warnings += 1;
    else if (r.status === 'external_action') external += 1;
    else if (r.status === 'disqualifier') disqualifiers += 1;
  }

  const raw = Math.round(((passed + warnings * 0.35 + external * 0.25) / projected.length) * 100);
  if (disqualifiers > 0) {
    return Math.min(raw, Math.max(18, 48 - (disqualifiers - 1) * 14));
  }
  return Math.max(0, Math.min(100, raw));
}
