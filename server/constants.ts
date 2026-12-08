/**
 * Centralized server-side configuration constants, compliance scoring weights,
 * and PDF geometry defaults for TenderGuard AI.
 */

/** Default HTTP port when the `PORT` environment variable is unset. */
export const DEFAULT_PORT = 3000;

/** Maximum allowed PDF upload size processed in server RAM (10 MB). */
export const MAX_PDF_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Maximum JSON payload size accepted by Express routes. */
export const JSON_BODY_LIMIT = '1mb';

/** Fallback GeM bid identifier used when sanitizing empty input. */
export const DEFAULT_BID_ID = 'GEM/2026/B/5482910';

/** Minimum clamped turnover (in INR Crores) accepted by the simulator. */
export const MIN_SIMULATED_TURNOVER_CR = 0.5;

/** Maximum clamped turnover (in INR Crores) accepted by the simulator. */
export const MAX_SIMULATED_TURNOVER_CR = 100;

/** Baseline MSME turnover threshold (INR Crores) when none is found in a PDF. */
export const DEFAULT_MIN_TURNOVER_CR = 1.5;

/** Default Earnest Money Deposit (INR) when none is parsed from a PDF. */
export const DEFAULT_EMD_AMOUNT_INR = 50_000;

/** Standard GeM bid validity period (days) when unspecified in a tender PDF. */
export const DEFAULT_BID_VALIDITY_DAYS = 90;

/** Default prior experience requirement (years) when unspecified. */
export const DEFAULT_PAST_EXPERIENCE_YEARS = 3;

/** Default days remaining before bid submission deadline. */
export const DEFAULT_DEADLINE_DAYS = 7;

/** Maximum upper bound for user-provided deadline days. */
export const MAX_DEADLINE_DAYS = 365;

/** Starting readiness score before penalties are deducted. */
export const SCORE_BASE = 100;

/** Readiness score deduction per Red hard disqualifier. */
export const SCORE_PENALTY_DISQUALIFIER = 20;

/** Readiness score deduction per Yellow auto-fixable warning. */
export const SCORE_PENALTY_WARNING = 10;

/** Readiness score deduction per Orange external action item. */
export const SCORE_PENALTY_EXTERNAL_ACTION = 5;

/** Maximum character length for verbatim PDF clause citation snippets. */
export const MAX_CITATION_QUOTE_LENGTH = 260;

/** Timeout in milliseconds for outbound LLM extraction requests. */
export const LLM_TIMEOUT_MS = 15_000;

/** ISO A4 page width in PDF points. */
export const A4_PAGE_WIDTH = 595.28;

/** ISO A4 page height in PDF points. */
export const A4_PAGE_HEIGHT = 841.89;

/** Canonical merge order for MSME Vault certificate enclosures in compiled Bid Packs. */
export const ORDERED_VAULT_PDF_FILES = [
  'vault_udyam.pdf',
  'vault_pan.pdf',
  'vault_gst.pdf',
  'vault_bis.pdf',
] as const;

/** Default recipient address when no Vault OEM contact matches a tender. */
export const FALLBACK_OEM_EMAIL = 'oem-compliance@tier1-solar-india.example.com';
