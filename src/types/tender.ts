export type ComplianceStatus = 'pass' | 'warning' | 'external_action' | 'disqualifier';

export type DeclarationType = 'affidavit' | 'msme_exemption';

export type ExtractionMode = 'live_ai' | 'offline_fallback';

export type NavView = 'radar' | 'audits' | 'about';

export interface VaultDocumentInfo {
  filename: string;
  label: string;
  reference: string;
  status: string;
}

export interface VaultData {
  company_name: string;
  niche: string;
  gstin: string;
  pan: string;
  udyam: string;
  udyam_status: 'valid' | 'expired';
  nic_code: string;
  turnover_cr: number;
  dsc_valid_till: string;
  dsc_expires_in_days: number;
  bis_expires_in_days: number;
  past_proof_type: 'CRAC' | 'CC';
  bis_license: string;
  authorized_signatory: string;
  registered_address: string;
  documents: VaultDocumentInfo[];
}

export interface BidSummary {
  id: string;
  pdf_filename: string;
  title: string;
  buyer: string;
  department: string;
  value: string;
  value_cr: number;
  min_turnover_cr: number;
  emd_amount: number;
  bid_validity_days: number;
  closes_in_days: number;
  closing_date: string;
  match_percentage: number;
  emd_label: string;
  msme_reserved: boolean;
  tags: string[];
}

export interface SimulatorParams {
  simulated_turnover: number;
  simulate_missing_bis: boolean;
  simulate_expired_dsc: boolean;
  simulate_missing_maf: boolean;
  simulate_cc_instead_of_crac: boolean;
}

export interface ClauseCitation {
  page: number;
  quote: string;
  clause_ref?: string;
}

export interface ExtractedTenderClauses {
  bid_number: string;
  tender_title: string;
  buyer?: string;
  min_turnover_cr: number;
  turnover_citation: ClauseCitation;
  emd_amount: number;
  past_experience_years: number;
  bid_validity_days: number;
  validity_citation: ClauseCitation;
  requires_bis: boolean;
  bis_citation: ClauseCitation;
  requires_maf: boolean;
  maf_citation: ClauseCitation;
  requires_crac: boolean;
  crac_citation: ClauseCitation;
  requires_non_blacklisting: boolean;
  non_blacklisting_citation: ClauseCitation;
  msme_emd_exempt: boolean;
  emd_citation: ClauseCitation;
}

export interface TenderRequirementsSummary {
  min_turnover: number;
  emd_amount: number;
  mse_emd_exempt: boolean;
  requires_bis: boolean;
  requires_oem_maf: boolean;
  requires_affidavit: boolean;
  past_experience_years: number;
  bid_validity_days: number;
}

export interface TenderCitationsMap {
  turnover: string;
  oem_maf: string;
  emd: string;
  validity: string;
}

export interface OemContact {
  id: string;
  company_name: string;
  email: string;
  specialty: string;
}

export interface OemEmailDraft {
  to: string;
  subject: string;
  body: string;
  matched_contact_id?: string | null;
  matched_contact_name?: string | null;
}

export interface PreBidQueryDraft {
  bid_id: string;
  clause_title: string;
  citation: string;
  subject: string;
  letter_text: string;
}

export interface ComplianceCheckItem {
  id: string;
  title: string;
  status: ComplianceStatus;
  reason: string;
  citation: ClauseCitation;
  fix_id?: DeclarationType;
  oem_email_draft?: OemEmailDraft;
  required_value?: string;
  current_vault_value?: string;
  supports_prebid_query?: boolean;
}

export interface ComplianceSummaryCounts {
  passed: number;
  warnings: number;
  external_actions: number;
  disqualifiers: number;
}

export interface ComplianceAuditReport {
  tender_id: string;
  bid_id: string;
  tender_title: string;
  buyer: string;
  deadline_days: number;
  is_custom_upload?: boolean;
  extraction_mode: ExtractionMode;
  readiness_score: number;
  requirements: TenderRequirementsSummary;
  citations: TenderCitationsMap;
  summary: ComplianceSummaryCounts;
  results: ComplianceCheckItem[];
}

export interface AuditHistoryEntry {
  history_id: string;
  audited_at: string;
  simulator: SimulatorParams;
  report: ComplianceAuditReport;
}
