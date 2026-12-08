import type {
  AuditHistoryEntry,
  BidSummary,
  ComplianceAuditReport,
  ComplianceCheckItem,
  DeclarationType,
  OemContact,
  OemEmailDraft,
  PreBidQueryDraft,
  SimulatorParams,
  VaultData,
} from '../types/tender';

/** Fetches the pre-loaded MSME Vault company profile from `/api/vault`. */
export async function fetchVaultData(): Promise<VaultData> {
  const res = await fetch('/api/vault');
  if (!res.ok) {
    throw new Error('Could not load MSME Vault profile.');
  }
  return (await res.json()) as VaultData;
}

/** Fetches matched GeM solar and electrical tenders from `/api/bids`. */
export async function fetchMatchedBids(): Promise<BidSummary[]> {
  const res = await fetch('/api/bids');
  if (!res.ok) {
    throw new Error('Could not load matched GeM tenders.');
  }
  const data = (await res.json()) as { bids: BidSummary[] };
  return data.bids;
}

/** Runs a compliance audit for a sample GeM bid using active simulator parameters. */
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

/** Uploads a custom Tender PDF to `/api/analyze-upload` for strictly in-RAM compliance auditing. */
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

/** Requests a single-page compliance declaration PDF preview blob from `/api/preview-declaration`. */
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

/** Fetches an allowlisted MSME Vault certificate PDF blob from `/api/documents/:filename`. */
export async function fetchVaultDocumentBlob(filename: string): Promise<Blob> {
  const res = await fetch(`/api/documents/${encodeURIComponent(filename)}`);
  if (!res.ok) {
    throw new Error(`Could not open ${filename}.`);
  }
  return await res.blob();
}

/** Compiles and fetches an uncached per-tender Bid Pack PDF blob from `/api/generate-bid-pack`. */
export async function compileBidPackBlob(params: {
  bid_id: string;
  tender_title: string;
  buyer: string;
  include_affidavit: boolean;
  include_msme_exemption: boolean;
}): Promise<{ blob: Blob; filename: string }> {
  const res = await fetch('/api/generate-bid-pack', {
    method: 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to compile Bid Pack PDF.');
  }
  const bytes = await res.arrayBuffer();
  const freshBlob = new Blob([bytes], { type: 'application/pdf' });
  const fallbackName = `Bid_Pack_${params.bid_id.replaceAll('/', '-')}.pdf`;
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="([^"]+)"/i);
  const filename = match?.[1] || fallbackName;
  return { blob: freshBlob, filename };
}

/** Fetches the current session's in-memory audit history entries from `/api/audit-history`. */
export async function fetchAuditHistory(): Promise<AuditHistoryEntry[]> {
  const res = await fetch('/api/audit-history');
  if (!res.ok) {
    throw new Error('Could not load audit history.');
  }
  const data = (await res.json()) as { history: AuditHistoryEntry[] };
  return data.history;
}

/** Deletes a single audit history snapshot by ID and returns the remaining list. */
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

/** Clears all session audit history entries in server RAM. */
export async function clearAuditHistoryApi(): Promise<AuditHistoryEntry[]> {
  const res = await fetch('/api/audit-history', { method: 'DELETE' });
  if (!res.ok) {
    throw new Error('Could not clear audit history.');
  }
  const data = (await res.json()) as { history: AuditHistoryEntry[] };
  return data.history;
}

/** Fetches all saved Vault OEM partner contacts from `/api/oem-contacts`. */
export async function fetchOemContacts(): Promise<OemContact[]> {
  const res = await fetch('/api/oem-contacts');
  if (!res.ok) {
    throw new Error('Could not load OEM contacts.');
  }
  const data = (await res.json()) as { contacts: OemContact[] };
  return data.contacts;
}

/** Saves a new OEM partner contact to server RAM and returns the updated directory. */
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

/** Removes a saved OEM partner contact by ID and returns the remaining directory. */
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

/** Requests a locally generated Pre-Bid Meeting clarification letter from `/api/generate-prebid-query`. */
export async function generatePreBidQueryApi(input: {
  bid_id: string;
  tender_title: string;
  clause_title: string;
  required_value: string;
  current_vault_value: string;
  citation: string;
}): Promise<PreBidQueryDraft> {
  const res = await fetch('/api/generate-prebid-query', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not generate Pre-Bid clarification letter.');
  }
  return (await res.json()) as PreBidQueryDraft;
}

/** Requests a matched OEM Manufacturer Authorization Form (MAF) email draft from `/api/generate-oem-email`. */
export async function generateOemEmailApi(input: {
  bid_id: string;
  tender_title: string;
  deadline_days: number;
  oem_name?: string;
}): Promise<OemEmailDraft> {
  const res = await fetch('/api/generate-oem-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Could not draft OEM request email.');
  }
  const data = (await res.json()) as {
    subject: string;
    email_body: string;
    to?: string;
    matched_contact_id?: string | null;
    matched_contact_name?: string | null;
  };
  return {
    to: data.to || 'oem-compliance@tier1-solar-india.example.com',
    subject: data.subject,
    body: data.email_body,
    matched_contact_id: data.matched_contact_id ?? null,
    matched_contact_name: data.matched_contact_name ?? null,
  };
}

/**
 * Mirrors the server readiness score formula client-side to preview the projected
 * score gain when Auto-Fix compliance declarations are toggled on.
 */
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
  let redFlags = 0;
  let yellowFlags = 0;
  let orangeFlags = 0;
  for (const r of projected) {
    if (r.status === 'disqualifier') redFlags += 1;
    else if (r.status === 'warning') yellowFlags += 1;
    else if (r.status === 'external_action') orangeFlags += 1;
  }

  return Math.max(0, 100 - redFlags * 20 - yellowFlags * 10 - orangeFlags * 5);
}
