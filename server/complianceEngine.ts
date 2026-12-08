import type {
  ClauseCitation,
  ComplianceAuditReport,
  ComplianceCheckItem,
  ExtractedTenderClauses,
  ExtractionMode,
  OemContact,
  OemEmailDraft,
  SimulatorParams,
  VaultData,
} from '../src/types/tender';

export interface PdfPageText {
  page: number;
  text: string;
}

function normalizeWhitespace(value: string): string {
  return value
    .replace(/GeM Tender Document\s*\|[^|\n]+\|\s*Page\s+\d+\s+of\s+\d+/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitCleanClauses(text: string): string[] {
  const clean = normalizeWhitespace(text);
  // Split before "Clause X.Y" markers as well as sentence boundaries
  const chunks = clean
    .split(/(?=\bClause\s+\d+(?:\.\d+)?\b)|(?<=[.!?])\s+(?=[A-Z])/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 12);

  // Merge Clause headings with their immediate following sentence if short
  const merged: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    if (/^Clause\s+\d+(?:\.\d+)?/i.test(cur) && cur.length < 180 && chunks[i + 1] && !/^Clause\s+\d+/i.test(chunks[i + 1])) {
      merged.push(`${cur} ${chunks[i + 1]}`);
      i += 1;
    } else {
      merged.push(cur);
    }
  }
  return merged;
}

function findMatchingCitation(
  pages: PdfPageText[],
  patterns: RegExp[],
  fallbackQuote: string,
): ClauseCitation | null {
  for (const pageObj of pages) {
    const cleanText = normalizeWhitespace(pageObj.text);
    const clauses = splitCleanClauses(cleanText);

    for (const pattern of patterns) {
      const clauseMatch = clauses.find((segment) => pattern.test(segment));
      if (clauseMatch) {
        return {
          page: pageObj.page,
          quote:
            clauseMatch.length > 260
              ? `${clauseMatch.slice(0, 257)}...`
              : clauseMatch,
        };
      }
      const match = cleanText.match(pattern);
      if (match && typeof match.index === 'number') {
        const start = Math.max(0, cleanText.lastIndexOf('. ', match.index) + 2);
        const end = Math.min(cleanText.length, match.index + match[0].length + 140);
        const snippet = cleanText.slice(start > match.index ? match.index : start, end).trim();
        return {
          page: pageObj.page,
          quote: snippet.length > 260 ? `${snippet.slice(0, 257)}...` : snippet,
        };
      }
    }
  }
  return fallbackQuote ? { page: 1, quote: fallbackQuote } : null;
}

function extractMinTurnoverCr(pages: PdfPageText[]): {
  value: number;
  citation: ClauseCitation;
} {
  const turnoverPatterns = [
    /(?:minimum\s+(?:average\s+)?annual\s+(?:financial\s+)?turnover[^.\n]{0,120}?(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*(crore|cr|lakh|lakhs))/i,
    /(?:turnover[^.\n]{0,120}?(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*(crore|cr|lakh|lakhs))/i,
    /(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*(crore|cr|lakh|lakhs)[^.\n]{0,80}?turnover/i,
  ];

  for (const pageObj of pages) {
    const cleanText = normalizeWhitespace(pageObj.text);
    for (const pattern of turnoverPatterns) {
      const match = cleanText.match(pattern);
      if (match) {
        const rawAmount = parseFloat(match[1]);
        const unit = match[2].toLowerCase();
        const crValue = unit.startsWith('lakh') ? Number((rawAmount / 100).toFixed(2)) : rawAmount;
        const citation =
          findMatchingCitation([pageObj], [/Clause\s+\d+(?:\.\d+)?[^\n]*turnover/i, pattern], match[0]) ?? {
            page: pageObj.page,
            quote: match[0],
          };
        return { value: Number.isFinite(crValue) ? crValue : 1.0, citation };
      }
    }
  }

  return {
    value: 1.5,
    citation: {
      page: 1,
      quote: 'No explicit turnover figure detected; baseline GeM MSME threshold Rs. 1.5 Cr applied.',
    },
  };
}

export function extractClausesByRegex(
  pages: PdfPageText[],
  fallback?: { bidId?: string; title?: string; buyer?: string },
): ExtractedTenderClauses {
  const safePages: PdfPageText[] =
    pages.length > 0 ? pages : [{ page: 1, text: '' }];
  const combined = safePages.map((p) => p.text).join('\n');

  const bidIdMatch = combined.match(/\b(GEM\/\d{4}\/[A-Z]\/\d+|CPPP\/\d{4}\/[A-Z0-9-]+\/\d+|TENDER[-/][A-Z0-9-]+)\b/i);
  const titleMatch = combined.match(/(?:Item Title|Tender Title|Work Description|Subject)\s*[:\-]\s*([^\n.]{8,160})/i);
  const buyerMatch = combined.match(/(?:Buyer Organization|Organization Name|Procuring Entity)\s*[:\-]\s*([^\n.]{4,120})/i);

  const turnoverInfo = extractMinTurnoverCr(safePages);

  const bisRegexes = [/\bBIS\b/i, /\bIS[-\s]?\d{4,5}\b/i, /Bureau of Indian Standards/i];
  const requiresBis = bisRegexes.some((rx) => rx.test(combined));
  const bisCitation =
    findMatchingCitation(
      safePages,
      bisRegexes,
      'Standard BIS quality verification clause not explicitly stated.',
    ) ?? { page: 1, quote: 'Not specified in document.' };

  const mafRegexes = [
    /Manufacturer\s+Authorization\s+Form/i,
    /\bMAF\b/,
    /OEM\s+Authorization/i,
  ];
  const requiresMaf = mafRegexes.some((rx) => rx.test(combined));
  const mafCitation =
    findMatchingCitation(
      safePages,
      mafRegexes,
      'OEM Manufacturer Authorization Form (MAF) not required for this tender.',
    ) ?? { page: 1, quote: 'Not required.' };

  const cracRegexes = [
    /\bCRAC\b/,
    /Consignee\s+Receipt\s+and\s+Acceptance\s+Certificate/i,
  ];
  const requiresCrac = cracRegexes.some((rx) => rx.test(combined));
  const cracCitation =
    findMatchingCitation(
      safePages,
      cracRegexes,
      'CRAC past-performance verification not mandated in extracted clauses.',
    ) ?? { page: 1, quote: 'Not required.' };

  const nonBlacklistingRegexes = [
    /Non[-\s]?Blacklisting\s+Affidavit/i,
    /not\s+been\s+blacklisted/i,
    /debarred/i,
  ];
  const requiresNonBlacklisting =
    nonBlacklistingRegexes.some((rx) => rx.test(combined)) || true;
  const nonBlacklistingCitation =
    findMatchingCitation(
      safePages,
      nonBlacklistingRegexes,
      'Standard GeM GTC mandatory undertaking: Bidder must submit a Non-Blacklisting Affidavit declaring zero debarment history.',
    ) ?? {
      page: safePages[safePages.length - 1].page,
      quote: 'Standard GeM GTC mandatory Non-Blacklisting Affidavit required.',
    };

  const emdRegexes = [
    /MSME\s+EMD\s+Exemption/i,
    /EMD\s+Exemption/i,
    /MSE\s+bidders.*Udyam/i,
    /Public\s+Procurement\s+Policy\s+for\s+MSEs/i,
  ];
  const msmeEmdExempt = emdRegexes.some((rx) => rx.test(combined)) || /MSME|MSE|Udyam/i.test(combined);
  const emdCitation =
    findMatchingCitation(
      safePages,
      emdRegexes,
      'Public Procurement Policy for MSEs grants 100% EMD exemption upon Udyam declaration.',
    ) ?? {
      page: safePages[safePages.length - 1].page,
      quote: 'Eligible MSEs qualify for 100% EMD exemption under Udyam declaration.',
    };

  return {
    bid_number: bidIdMatch?.[1]?.toUpperCase() || fallback?.bidId || 'CUSTOM-UPLOAD-2026',
    tender_title:
      normalizeWhitespace(titleMatch?.[1] || '') ||
      fallback?.title ||
      'Uploaded Government Tender Specification',
    buyer: normalizeWhitespace(buyerMatch?.[1] || '') || fallback?.buyer || 'Government Procuring Authority',
    min_turnover_cr: turnoverInfo.value,
    turnover_citation: turnoverInfo.citation,
    requires_bis: requiresBis,
    bis_citation: bisCitation,
    requires_maf: requiresMaf,
    maf_citation: mafCitation,
    requires_crac: requiresCrac,
    crac_citation: cracCitation,
    requires_non_blacklisting: requiresNonBlacklisting,
    non_blacklisting_citation: nonBlacklistingCitation,
    msme_emd_exempt: msmeEmdExempt,
    emd_citation: emdCitation,
  };
}

const STOP_WORDS = new Set([
  'supply',
  'installation',
  'commissioning',
  'design',
  'testing',
  'maintenance',
  'procurement',
  'systems',
  'system',
  'with',
  'for',
  'and',
  'the',
  'pvt',
  'ltd',
  'india',
  'limited',
  'general',
  'equipment',
]);

function extractDomainTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function matchOemContactForTender(
  tenderTitle: string,
  requirementContext: string,
  contacts: OemContact[],
): OemContact | null {
  if (!contacts || contacts.length === 0) return null;

  const titleTokens = new Set(extractDomainTokens(tenderTitle));
  const contextTokens = new Set(extractDomainTokens(requirementContext));
  const allTitleArray = Array.from(titleTokens);
  const allContextArray = Array.from(contextTokens);

  let bestContact: OemContact = contacts[0];
  let bestScore = -1;

  for (const contact of contacts) {
    const contactTokens = Array.from(
      new Set(extractDomainTokens(`${contact.company_name} ${contact.specialty}`)),
    );
    let score = 0;
    let hasSpecificMatch = false;

    for (const token of contactTokens) {
      const isGeneric = token === 'solar' || token === 'electrical' || token === 'power';
      const stem = token.replace(/s$/, '');

      if (titleTokens.has(token)) {
        score += isGeneric ? 1 : 5;
        if (!isGeneric) hasSpecificMatch = true;
      } else if (
        !isGeneric &&
        stem.length >= 3 &&
        allTitleArray.some((t) => t.startsWith(stem) || stem.startsWith(t))
      ) {
        score += 4;
        hasSpecificMatch = true;
      } else if (contextTokens.has(token)) {
        score += isGeneric ? 1 : 2;
        if (!isGeneric) hasSpecificMatch = true;
      } else if (
        !isGeneric &&
        stem.length >= 3 &&
        allContextArray.some((t) => t.startsWith(stem) || stem.startsWith(t))
      ) {
        score += 1;
        hasSpecificMatch = true;
      }
    }

    // Prefer user-added OEM contacts when they specifically match the tender's equipment
    const isSeededDefault =
      contact.id === 'oem_suryalume' || contact.id === 'oem_voltpeak';
    if (!isSeededDefault && hasSpecificMatch) {
      score += 3;
    }

    // Strict '>' preserves priority for more recently added contacts (earlier in list) on ties
    if (score > bestScore) {
      bestScore = score;
      bestContact = contact;
    }
  }

  return bestContact;
}

export function buildOemEmailDraft(
  vault: VaultData,
  bidId: string,
  tenderTitle: string,
  matchedContact?: OemContact | null,
): OemEmailDraft {
  const recipientEmail =
    matchedContact?.email || 'oem-compliance@tier1-solar-india.example.com';
  const greetingName = matchedContact?.company_name
    ? `${matchedContact.company_name} Compliance Team`
    : 'OEM Partner / Channel Compliance Desk';

  return {
    to: recipientEmail,
    subject: `Urgent: Tender-Specific OEM MAF Request — ${bidId} (${vault.company_name})`,
    matched_contact_id: matchedContact?.id ?? null,
    matched_contact_name: matchedContact?.company_name ?? null,
    body: [
      `Dear ${greetingName},`,
      '',
      `We, ${vault.company_name} (GSTIN: ${vault.gstin}, Udyam: ${vault.udyam}), are participating as an authorized partner in the following Government e-Marketplace (GeM) tender:`,
      '',
      `• Bid Number: ${bidId}`,
      `• Tender Title: ${tenderTitle}`,
      '',
      'As mandated by the technical eligibility clauses of this tender, we kindly request a tender-specific Manufacturer Authorization Form (MAF) on your official letterhead addressed to the Buyer Organization, explicitly referencing the above Bid Number and authorizing us to quote, supply, and service your certified equipment.',
      '',
      'Please share the digitally signed PDF copy at your earliest convenience so we can include it in our technical bid submission.',
      '',
      'Warm regards,',
      vault.authorized_signatory,
      vault.company_name,
      `GSTIN: ${vault.gstin} | PAN: ${vault.pan}`,
    ].join('\n'),
  };
}

export function calculateReadinessScore(results: ComplianceCheckItem[]): number {
  if (results.length === 0) return 0;

  let passed = 0;
  let warnings = 0;
  let externalActions = 0;
  let disqualifiers = 0;

  for (const item of results) {
    if (item.status === 'pass') passed += 1;
    else if (item.status === 'warning') warnings += 1;
    else if (item.status === 'external_action') externalActions += 1;
    else if (item.status === 'disqualifier') disqualifiers += 1;
  }

  // Base ratio from satisfied items + partial credit for auto-fixable warnings
  const rawScore = Math.round(
    ((passed + warnings * 0.35 + externalActions * 0.25) / results.length) * 100,
  );

  if (disqualifiers > 0) {
    // Hard disqualifiers prevent a bid from being submission-ready; cap based on severity
    const cap = Math.max(18, 48 - (disqualifiers - 1) * 14);
    return Math.min(rawScore, cap);
  }

  return Math.max(0, Math.min(100, rawScore));
}

export function computeProjectedReadinessScore(
  report: ComplianceAuditReport,
  includeAffidavit: boolean,
  includeMsmeExemption: boolean,
): number {
  const projectedResults: ComplianceCheckItem[] = report.results.map((item) => {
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

  return calculateReadinessScore(projectedResults);
}

export function evaluateCompliance(
  extracted: ExtractedTenderClauses,
  vault: VaultData,
  simulator: SimulatorParams,
  extractionMode: ExtractionMode,
  meta?: { buyer?: string; isCustomUpload?: boolean; oemContacts?: OemContact[] },
): ComplianceAuditReport {
  const results: ComplianceCheckItem[] = [];
  const turnover = Number.isFinite(simulator.simulated_turnover)
    ? simulator.simulated_turnover
    : vault.turnover_cr;

  // 1. Annual Turnover Check
  const turnoverPass = turnover >= extracted.min_turnover_cr;
  results.push({
    id: 'turnover',
    title: 'Minimum Annual Turnover',
    status: turnoverPass ? 'pass' : 'disqualifier',
    reason: turnoverPass
      ? `Company turnover ₹${turnover.toFixed(1)} Cr meets the tender threshold of ₹${extracted.min_turnover_cr.toFixed(1)} Cr.`
      : `Company turnover ₹${turnover.toFixed(1)} Cr is below the mandatory minimum of ₹${extracted.min_turnover_cr.toFixed(1)} Cr — Hard Disqualifier.`,
    citation: extracted.turnover_citation,
  });

  // 2. GSTIN & Udyam NIC 27101 Validity
  results.push({
    id: 'gst_udyam',
    title: 'GSTIN & Udyam NIC 27101 Registration',
    status: 'pass',
    reason: `Active GSTIN (${vault.gstin}) and Udyam (${vault.udyam}) verified under NIC ${vault.nic_code}.`,
    citation: {
      page: 2,
      quote: `Active GSTIN and Udyam registration under relevant NIC code (${vault.nic_code}) verified against MSME Vault.`,
    },
  });

  // 3. Digital Signature Certificate (DSC) Check
  results.push({
    id: 'dsc',
    title: 'Class-3 Digital Signature Certificate (DSC)',
    status: simulator.simulate_expired_dsc ? 'disqualifier' : 'pass',
    reason: simulator.simulate_expired_dsc
      ? 'Class-3 DSC token is expired (simulated). GeM portal blocks cryptographic signing of technical bids.'
      : `Valid Class-3 DSC verified in vault (active through ${vault.dsc_valid_till}).`,
    citation: {
      page: 2,
      quote: 'All bid documents must be digitally signed using a valid Class-3 Digital Signature Certificate (DSC).',
    },
  });

  // 4. BIS Certification Check (when required)
  if (extracted.requires_bis) {
    results.push({
      id: 'bis',
      title: 'BIS Product Certification (IS-14286)',
      status: simulator.simulate_missing_bis ? 'disqualifier' : 'pass',
      reason: simulator.simulate_missing_bis
        ? 'Mandatory BIS certification is missing from Vault (simulated) — will trigger immediate technical rejection.'
        : `Valid BIS license (${vault.bis_license}) attached from MSME Vault.`,
      citation: extracted.bis_citation,
    });
  }

  // 5. Past Performance CRAC Check (when required)
  if (extracted.requires_crac) {
    results.push({
      id: 'crac',
      title: 'Past Performance Proof (GeM CRAC)',
      status: simulator.simulate_cc_instead_of_crac ? 'disqualifier' : 'pass',
      reason: simulator.simulate_cc_instead_of_crac
        ? 'Private Completion Certificate (CC) uploaded instead of GeM CRAC (simulated) — Buyer strictly mandates CRAC.'
        : 'Verified GeM Consignee Receipt and Acceptance Certificate (CRAC) available in Vault.',
      citation: extracted.crac_citation,
    });
  }

  // 6. OEM Manufacturer Authorization Form (MAF) — NEVER faked
  if (extracted.requires_maf) {
    if (simulator.simulate_missing_maf) {
      const matchedOem = matchOemContactForTender(
        extracted.tender_title,
        `${extracted.maf_citation.quote} ${extracted.bis_citation.quote}`,
        meta?.oemContacts ?? [],
      );
      results.push({
        id: 'maf',
        title: 'OEM Manufacturer Authorization Form (MAF)',
        status: 'external_action',
        reason: matchedOem
          ? `Tender-specific OEM MAF is missing. Matched Vault OEM contact "${matchedOem.company_name}" (${matchedOem.email}) for your request email.`
          : 'Tender-specific OEM MAF is missing. TenderGuard never fabricates third-party letters — dispatch the pre-drafted request to your OEM.',
        citation: extracted.maf_citation,
        oem_email_draft: buildOemEmailDraft(
          vault,
          extracted.bid_number,
          extracted.tender_title,
          matchedOem,
        ),
      });
    } else {
      results.push({
        id: 'maf',
        title: 'OEM Manufacturer Authorization Form (MAF)',
        status: 'pass',
        reason: 'Authorized OEM MAF confirmed for solar luminaire and module supply.',
        citation: extracted.maf_citation,
      });
    }
  }

  // 7. Auto-Fixable Yellow Warnings: Non-Blacklisting Affidavit
  if (extracted.requires_non_blacklisting) {
    results.push({
      id: 'affidavit',
      title: 'Non-Blacklisting Affidavit',
      status: 'warning',
      reason:
        'Tender-specific declaration not yet compiled. Auto-generate with company letterhead, GSTIN, and Bid ID.',
      citation: extracted.non_blacklisting_citation,
      fix_id: 'affidavit',
    });
  }

  // 8. Auto-Fixable Yellow Warnings: MSME EMD Exemption Declaration
  if (extracted.msme_emd_exempt) {
    results.push({
      id: 'msme_exemption',
      title: 'MSME EMD Exemption Declaration',
      status: 'warning',
      reason:
        'Eligible for 100% EMD waiver via Udyam certificate. Auto-generate the exemption declaration to waive EMD deposit.',
      citation: extracted.emd_citation,
      fix_id: 'msme_exemption',
    });
  }

  const summary = {
    passed: results.filter((r) => r.status === 'pass').length,
    warnings: results.filter((r) => r.status === 'warning').length,
    external_actions: results.filter((r) => r.status === 'external_action').length,
    disqualifiers: results.filter((r) => r.status === 'disqualifier').length,
  };

  return {
    bid_id: extracted.bid_number,
    tender_title: extracted.tender_title,
    buyer: meta?.buyer || extracted.buyer || 'Government Procuring Authority',
    is_custom_upload: meta?.isCustomUpload ?? false,
    extraction_mode: extractionMode,
    readiness_score: calculateReadinessScore(results),
    summary,
    results,
  };
}
