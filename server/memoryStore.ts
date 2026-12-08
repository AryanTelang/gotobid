import type {
  AuditHistoryEntry,
  ComplianceAuditReport,
  OemContact,
  SimulatorParams,
} from '../src/types/tender.ts';

const MAX_HISTORY_ENTRIES = 50;
const MAX_OEM_CONTACTS = 50;

const INITIAL_OEM_CONTACTS: OemContact[] = [
  {
    id: 'oem_suryalume',
    company_name: 'SuryaLume LED Systems Pvt. Ltd.',
    email: 'maf-desk@suryalume-india.example.com',
    specialty: 'Solar LED Streetlights, Luminaires & PV Modules (IS-14286)',
  },
  {
    id: 'oem_voltpeak',
    company_name: 'VoltPeak Solar Power Systems Ltd.',
    email: 'compliance@voltpeak-solar.example.com',
    specialty: 'Off-Grid Solar Inverters, Controllers & Water Pumping Systems',
  },
];

let sequenceCounter = 1;
let auditHistory: AuditHistoryEntry[] = [];
let oemContacts: OemContact[] = INITIAL_OEM_CONTACTS.map((c) => ({ ...c }));

/**
 * Records an audit report snapshot in server RAM, deduplicating rapid identical
 * re-submissions within a 2-second window and capping stored entries.
 */
export function recordAuditHistory(
  report: ComplianceAuditReport,
  simulator: SimulatorParams,
): AuditHistoryEntry {
  const now = Date.now();
  const latest = auditHistory[0];

  // Avoid duplicate entries from identical rapid mount/re-fetch calls within 2 seconds
  if (
    latest &&
    latest.report.bid_id === report.bid_id &&
    latest.report.readiness_score === report.readiness_score &&
    JSON.stringify(latest.simulator) === JSON.stringify(simulator) &&
    now - Date.parse(latest.audited_at) < 2000
  ) {
    latest.report = report;
    return latest;
  }

  const entry: AuditHistoryEntry = {
    history_id: `audit_${now}_${sequenceCounter++}`,
    audited_at: new Date(now).toISOString(),
    simulator: { ...simulator },
    report,
  };

  auditHistory = [entry, ...auditHistory].slice(0, MAX_HISTORY_ENTRIES);
  return entry;
}

/** Returns all in-memory compliance audit snapshots ordered newest-first. */
export function getAuditHistory(): AuditHistoryEntry[] {
  return auditHistory;
}

/** Removes a single audit history snapshot by ID and returns whether a record was deleted. */
export function deleteAuditHistoryEntry(historyId: string): boolean {
  const before = auditHistory.length;
  auditHistory = auditHistory.filter((item) => item.history_id !== historyId);
  return auditHistory.length < before;
}

/** Clears all compliance audit snapshots stored in server RAM. */
export function clearAuditHistory(): void {
  auditHistory = [];
}

/** Returns all saved OEM partner contacts stored in server RAM. */
export function getOemContacts(): OemContact[] {
  return oemContacts;
}

/**
 * Validates and normalizes user-submitted OEM contact fields (company name,
 * email address, and product keywords) prior to storing them in RAM.
 */
export function validateOemContactInput(raw: {
  company_name?: unknown;
  email?: unknown;
  specialty?: unknown;
}): { ok: true; data: { company_name: string; email: string; specialty: string } } | { ok: false; error: string } {
  const companyName = typeof raw.company_name === 'string' ? raw.company_name.trim() : '';
  const email = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
  const specialty =
    typeof raw.specialty === 'string' && raw.specialty.trim()
      ? raw.specialty.trim().slice(0, 140)
      : 'General Solar & Electrical Equipment';

  if (companyName.length < 2 || companyName.length > 100) {
    return {
      ok: false,
      error: 'OEM company name must be between 2 and 100 characters.',
    };
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!email || email.length > 120 || !emailRegex.test(email)) {
    return {
      ok: false,
      error: 'Please enter a valid OEM email address.',
    };
  }

  return {
    ok: true,
    data: {
      company_name: companyName,
      email,
      specialty,
    },
  };
}

/** Prepends a validated OEM contact to the in-memory Vault directory. */
export function addOemContact(input: {
  company_name: string;
  email: string;
  specialty: string;
}): OemContact {
  const created: OemContact = {
    id: `oem_${Date.now()}_${sequenceCounter++}`,
    company_name: input.company_name,
    email: input.email,
    specialty: input.specialty,
  };
  // Prepend newest so recently added OEM contacts take priority on matching ties
  oemContacts = [created, ...oemContacts].slice(0, MAX_OEM_CONTACTS);
  return created;
}

/** Deletes an OEM contact from server RAM by ID and returns whether it existed. */
export function deleteOemContact(contactId: string): boolean {
  const before = oemContacts.length;
  oemContacts = oemContacts.filter((c) => c.id !== contactId);
  return oemContacts.length < before;
}

/** Resets both in-memory audit history and OEM contacts to deterministic initial fixtures for tests. */
export function resetMemoryStoresForTests(): void {
  auditHistory = [];
  oemContacts = INITIAL_OEM_CONTACTS.map((c) => ({ ...c }));
  sequenceCounter = 1;
}
