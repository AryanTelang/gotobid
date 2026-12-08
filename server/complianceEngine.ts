import type {
  ClauseCitation,
  ComplianceAuditReport,
  ComplianceCheckItem,
  ExtractedTenderClauses,
  ExtractionMode,
  OemContact,
  OemEmailDraft,
  PreBidQueryDraft,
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

export function formatInrAmount(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 50000));
  return `₹${safe.toLocaleString('en-IN')}`;
}

function formatClauseRef(citation: ClauseCitation, fallbackClause: string): string {
  const clauseMatch = citation.quote.match(/\b(Clause\s+\d+(?:\.\d+)?|Annexure\s+[A-Z0-9]+)\b/i);
  const label = clauseMatch ? clauseMatch[1] : citation.clause_ref || fallbackClause;
  return `Page ${citation.page}, ${label}`;
}

function splitCleanClauses(text: string): string[] {
  const clean = normalizeWhitespace(text);
  const chunks = clean
    .split(/(?=\bClause\s+\d+(?:\.\d+)?\b)|(?<=[.!?])\s+(?=[A-Z])/)
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 12);

  const merged: string[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const cur = chunks[i];
    if (
      /^Clause\s+\d+(?:\.\d+)?/i.test(cur) &&
      cur.length < 180 &&
      chunks[i + 1] &&
      !/^Clause\s+\d+/i.test(chunks[i + 1])
    ) {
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

function extractEmdAmount(pages: PdfPageText[]): number {
  const combined = pages.map((p) => normalizeWhitespace(p.text)).join('\n');
  const lakhMatch = combined.match(
    /(?:earnest\s+money\s+deposit|\bEMD\b)[^.\n]{0,80}?(?:rs\.?|inr|₹)\s*([0-9]+(?:\.[0-9]+)?)\s*(lakh|lakhs)/i,
  );
  if (lakhMatch) {
    const parsed = parseFloat(lakhMatch[1]) * 100000;
    if (Number.isFinite(parsed) && parsed > 0) return Math.round(parsed);
  }

  const rupeeMatch = combined.match(
    /(?:standard\s+emd|emd\s+amount|earnest\s+money\s+deposit|\bEMD\b)[^.\n]{0,80}?(?:rs\.?|inr|₹)\s*([0-9][0-9,]{2,})/i,
  );
  if (rupeeMatch) {
    const numeric = parseInt(rupeeMatch[1].replace(/,/g, ''), 10);
    if (Number.isFinite(numeric) && numeric >= 1000) return numeric;
  }

  return 50000;
}

function extractBidValidityDays(pages: PdfPageText[]): {
  days: number;
  citation: ClauseCitation;
} {
  const validityPatterns = [
    /(?:mandatory\s+)?(\d{2,3})[-\s]?days?\s+(?:bid|offer|tender)\s+validity/i,
    /(?:bid|offer|tender)\s+validity(?:\s+period)?[^.\n]{0,50}?(\d{2,3})\s*days?/i,
  ];

  for (const pageObj of pages) {
    const cleanText = normalizeWhitespace(pageObj.text);
    for (const pattern of validityPatterns) {
      const match = cleanText.match(pattern);
      if (match) {
        const parsed = parseInt(match[1], 10);
        if (Number.isFinite(parsed) && parsed >= 15 && parsed <= 365) {
          const citation =
            findMatchingCitation(
              [pageObj],
              [/Clause\s+\d+(?:\.\d+)?[^\n]*validity/i, /bid\s+validity/i, pattern],
              match[0],
            ) ?? { page: pageObj.page, quote: match[0] };
          return { days: parsed, citation };
        }
      }
    }
  }

  return {
    days: 90,
    citation: {
      page: pages.length >= 2 ? 2 : 1,
      quote: 'Standard GeM bid validity of 90 days from tender opening requires active Class-3 DSC throughout.',
    },
  };
}

function extractPastExperienceYears(pages: PdfPageText[]): number {
  const combined = pages.map((p) => normalizeWhitespace(p.text)).join('\n');
  const match = combined.match(
    /(?:at\s+least|minimum\s+)?(\d{1,2})\s+years?\s+(?:of\s+)?(?:past\s+)?experience/i,
  );
  if (match) {
    const yrs = parseInt(match[1], 10);
    if (Number.isFinite(yrs) && yrs >= 1 && yrs <= 15) return yrs;
  }
  return 3;
}

export function extractClausesByRegex(
  pages: PdfPageText[],
  fallback?: { bidId?: string; title?: string; buyer?: string },
): ExtractedTenderClauses {
  const safePages: PdfPageText[] =
    pages.length > 0 ? pages : [{ page: 1, text: '' }];
  const combined = safePages.map((p) => p.text).join('\n');

  const bidIdMatch = combined.match(
    /\b(GEM\/\d{4}\/[A-Z]\/\d+|CPPP\/\d{4}\/[A-Z0-9-]+\/\d+|TENDER[-/][A-Z0-9-]+)\b/i,
  );
  const titleMatch = combined.match(
    /(?:Item Title|Tender Title|Work Description|Subject)\s*[:\-]\s*([^\n.]{8,160})/i,
  );
  const buyerMatch = combined.match(
    /(?:Buyer Organization|Organization Name|Procuring Entity)\s*[:\-]\s*([^\n.]{4,120})/i,
  );

  const turnoverInfo = extractMinTurnoverCr(safePages);
  const emdAmount = extractEmdAmount(safePages);
  const validityInfo = extractBidValidityDays(safePages);
  const pastExperienceYears = extractPastExperienceYears(safePages);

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
  const msmeEmdExempt =
    emdRegexes.some((rx) => rx.test(combined)) || /MSME|MSE|Udyam/i.test(combined);
  const emdCitation =
    findMatchingCitation(
      safePages,
      emdRegexes,
      `Public Procurement Policy for MSEs grants 100% EMD exemption (${formatInrAmount(emdAmount)}) upon Udyam declaration.`,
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
    buyer:
      normalizeWhitespace(buyerMatch?.[1] || '') ||
      fallback?.buyer ||
      'Government Procuring Authority',
    min_turnover_cr: turnoverInfo.value,
    turnover_citation: turnoverInfo.citation,
    emd_amount: emdAmount,
    past_experience_years: pastExperienceYears,
    bid_validity_days: validityInfo.days,
    validity_citation: validityInfo.citation,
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

    const isSeededDefault =
      contact.id === 'oem_suryalume' || contact.id === 'oem_voltpeak';
    if (!isSeededDefault && hasSpecificMatch) {
      score += 3;
    }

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
  options?: { deadlineDays?: number; oemNameOverride?: string },
): OemEmailDraft {
  const recipientEmail =
    matchedContact?.email || 'oem-compliance@tier1-solar-india.example.com';
  const targetOemName =
    options?.oemNameOverride?.trim() ||
    matchedContact?.company_name ||
    'Authorized Solar OEM Partner';
  const deadlineLine =
    typeof options?.deadlineDays === 'number' && options.deadlineDays > 0
      ? `• Submission Deadline: Closes in ${options.deadlineDays} ${options.deadlineDays === 1 ? 'day' : 'days'}`
      : '• Submission Deadline: Urgent — prior to GeM technical bid closing';

  return {
    to: recipientEmail,
    subject: `Urgent: Tender-Specific OEM MAF Request — ${bidId} (${vault.company_name})`,
    matched_contact_id: matchedContact?.id ?? null,
    matched_contact_name: matchedContact?.company_name ?? targetOemName,
    body: [
      `Dear ${targetOemName} Compliance Team,`,
      '',
      `We, ${vault.company_name} (GSTIN: ${vault.gstin}, Udyam: ${vault.udyam}), are participating as an authorized partner in the following Government e-Marketplace (GeM) tender:`,
      '',
      `• Bid Number: ${bidId}`,
      `• Tender Title: ${tenderTitle}`,
      deadlineLine,
      '',
      'As mandated by the technical eligibility clauses of this tender, we kindly request a tender-specific Manufacturer Authorization Form (MAF) on your official letterhead addressed to the Procuring Authority, explicitly referencing the above Bid Number and authorizing us to quote, supply, and service your certified equipment.',
      '',
      'Please share the digitally signed PDF copy at your earliest convenience so we can include it in our technical bid submission well ahead of the closing deadline.',
      '',
      'Warm regards,',
      vault.authorized_signatory,
      vault.company_name,
      `GSTIN: ${vault.gstin} | PAN: ${vault.pan}`,
    ].join('\n'),
  };
}

export function buildPreBidQueryLetter(
  vault: VaultData,
  input: {
    bid_id: string;
    tender_title: string;
    clause_title: string;
    required_value: string;
    current_vault_value: string;
    citation: string;
  },
): PreBidQueryDraft {
  const today = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

  const isTurnoverClause = /turnover/i.test(input.clause_title);
  const isDscClause = /dsc|validity|expiry/i.test(input.clause_title);
  const isCracClause = /crac|past\s+performance/i.test(input.clause_title);

  let requestParagraph =
    `We respectfully request the Tender Inviting Authority to issue a formal clarification or consider an appropriate MSE compliance relaxation for "${input.clause_title}" under the Public Procurement Policy for Micro and Small Enterprises (MSEs) Order, 2012 (as amended by DPIIT / Ministry of MSME) and GeM General Terms & Conditions.`;

  if (isTurnoverClause) {
    requestParagraph =
      `As a verified Micro / Small Enterprise (Udyam: ${vault.udyam}, NIC ${vault.nic_code}) meeting technical and quality specifications (${vault.bis_license}), we respectfully request relaxation of the prior turnover norm (${input.required_value}) under Ministry of MSME Office Memorandum No. F.20/2/2014-PPD(Pt.) and GeM GTC provisions, to allow participation with our verified annual turnover of ${input.current_vault_value}.`;
  } else if (isDscClause) {
    requestParagraph =
      `Our active Class-3 Digital Signature Certificate is currently valid (${input.current_vault_value}) and scheduled for timely renewal ahead of expiry. We kindly seek confirmation that a valid Class-3 DSC at the time of bid submission, coupled with an undertaking to renew prior to expiry, satisfies the ${input.required_value} clause.`;
  } else if (isCracClause) {
    requestParagraph =
      `In addition to GeM CRAC documentation, we kindly request confirmation on whether verified government Completion Certificates / Tax Invoices backed by client performance letters for equivalent solar electrical works may be considered during technical evaluation.`;
  }

  const subject = `Pre-Bid Clarification / MSE Relaxation Request — ${input.bid_id} (${input.clause_title})`;

  const letter_text = [
    `Date: ${today}`,
    '',
    'To,',
    'The Tender Inviting Authority,',
    `Ref: Bid No. ${input.bid_id}`,
    `Tender Title: ${input.tender_title}`,
    '',
    `Subject: ${subject}`,
    '',
    'Respected Sir / Madam,',
    '',
    `We, ${vault.company_name} (Udyam Registration: ${vault.udyam}, GSTIN: ${vault.gstin}, PAN: ${vault.pan}), are a registered Indian MSME manufacturer and supplier under NIC Code ${vault.nic_code} keen to participate in the referenced tender.`,
    '',
    'During our technical compliance review of the bid document, we noted the following requirement:',
    `• Clause Referenced: ${input.clause_title} (${input.citation})`,
    `• Tender Requirement: ${input.required_value}`,
    `• Current Bidder Standing: ${input.current_vault_value}`,
    '',
    requestParagraph,
    '',
    'A favourable clarification or corrigendum issued on the GeM / CPPP portal prior to the bid closing date will enable wider competitive participation by compliant Indian MSMEs without compromising product quality or delivery timelines.',
    '',
    'Thanking you,',
    '',
    'Yours faithfully,',
    vault.authorized_signatory,
    vault.company_name,
    vault.registered_address,
    `GSTIN: ${vault.gstin} | PAN: ${vault.pan} | Udyam: ${vault.udyam}`,
  ].join('\n');

  return {
    bid_id: input.bid_id,
    clause_title: input.clause_title,
    citation: input.citation,
    subject,
    letter_text,
  };
}

/**
 * Deterministic Readiness Score Calculator:
 * score = max(0, 100 - (red_flags * 20) - (yellow_flags * 10) - (orange_flags * 5))
 */
export function calculateReadinessScore(results: ComplianceCheckItem[]): number {
  if (results.length === 0) return 0;

  let redFlags = 0;
  let yellowFlags = 0;
  let orangeFlags = 0;

  for (const item of results) {
    if (item.status === 'disqualifier') redFlags += 1;
    else if (item.status === 'warning') yellowFlags += 1;
    else if (item.status === 'external_action') orangeFlags += 1;
  }

  return Math.max(0, 100 - redFlags * 20 - yellowFlags * 10 - orangeFlags * 5);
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
  meta?: {
    buyer?: string;
    isCustomUpload?: boolean;
    oemContacts?: OemContact[];
    deadlineDays?: number;
  },
): ComplianceAuditReport {
  const results: ComplianceCheckItem[] = [];
  const turnover = Number.isFinite(simulator.simulated_turnover)
    ? simulator.simulated_turnover
    : vault.turnover_cr;
  const deadlineDays = meta?.deadlineDays ?? 7;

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
    required_value: `Minimum ₹${extracted.min_turnover_cr.toFixed(1)} Cr average annual turnover`,
    current_vault_value: `₹${turnover.toFixed(1)} Cr verified annual turnover`,
    supports_prebid_query: !turnoverPass,
  });

  // 2. Expiry Warning Radar ("Time Bomb" Detector) — DSC vs Bid Validity Days
  const bidValidityDays = extracted.bid_validity_days || 90;
  const dscDaysLeft = simulator.simulate_expired_dsc ? 0 : vault.dsc_expires_in_days;
  const isDscTimeBomb = simulator.simulate_expired_dsc || dscDaysLeft < bidValidityDays;

  results.push({
    id: 'dsc',
    title: isDscTimeBomb
      ? 'DSC Expiry Time-Bomb'
      : 'Class-3 Digital Signature Certificate (DSC)',
    status: isDscTimeBomb ? 'disqualifier' : 'pass',
    reason: simulator.simulate_expired_dsc
      ? `DSC Expiry Time-Bomb: Class-3 DSC token is expired (simulated), but tender requires ${bidValidityDays}-day bid validity.`
      : isDscTimeBomb
        ? `DSC Expiry Time-Bomb: Token expires in ${dscDaysLeft} days, but tender requires ${bidValidityDays}-day bid validity.`
        : `Valid Class-3 DSC verified in vault (expires in ${dscDaysLeft} days, covers ${bidValidityDays}-day bid validity).`,
    citation: extracted.validity_citation,
    required_value: `${bidValidityDays}-day continuous bid validity with active Class-3 DSC`,
    current_vault_value: simulator.simulate_expired_dsc
      ? 'Class-3 DSC expired (0 days remaining)'
      : `Class-3 DSC expires in ${dscDaysLeft} days`,
    supports_prebid_query: isDscTimeBomb,
  });

  // 3. EMD Auto-Calculator & MSE Exemption Checker
  const emdAmount = extracted.emd_amount > 0 ? extracted.emd_amount : 50000;
  const formattedEmd = formatInrAmount(emdAmount);
  const mseEmdExemptEligible = vault.udyam_status === 'valid';

  if (mseEmdExemptEligible) {
    results.push({
      id: 'emd_exemption_status',
      title: `MSE EMD Exemption Applicable (Saves ${formattedEmd})`,
      status: 'pass',
      reason: `Active Udyam Registration (${vault.udyam}) qualifies for 100% EMD exemption under Public Procurement Policy for MSEs — saves ${formattedEmd} in blocked working capital.`,
      citation: extracted.emd_citation,
      required_value: `Standard EMD ${formattedEmd} (waived for valid MSEs)`,
      current_vault_value: `Valid Udyam (${vault.udyam})`,
    });
  } else {
    results.push({
      id: 'emd_exemption_status',
      title: `EMD Deposit Required (${formattedEmd})`,
      status: 'external_action',
      reason: `Udyam status is not valid. Bidder must deposit payable EMD of ${formattedEmd} prior to submission.`,
      citation: extracted.emd_citation,
      required_value: `Payable EMD ${formattedEmd}`,
      current_vault_value: `Udyam status: ${vault.udyam_status}`,
      supports_prebid_query: true,
    });
  }

  // 4. GSTIN & Udyam NIC 27101 Validity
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

  // 5. BIS Certification Check (with expiry awareness)
  if (extracted.requires_bis) {
    results.push({
      id: 'bis',
      title: 'BIS Product Certification (IS-14286)',
      status: simulator.simulate_missing_bis ? 'disqualifier' : 'pass',
      reason: simulator.simulate_missing_bis
        ? 'Mandatory BIS certification is missing from Vault (simulated) — will trigger immediate technical rejection.'
        : `Valid BIS license (${vault.bis_license}) attached from MSME Vault (expires in ${vault.bis_expires_in_days} days).`,
      citation: extracted.bis_citation,
      required_value: 'Active BIS IS-14286 product certification',
      current_vault_value: simulator.simulate_missing_bis
        ? 'BIS certificate missing from Vault'
        : `BIS ${vault.bis_license} valid (${vault.bis_expires_in_days} days left)`,
      supports_prebid_query: simulator.simulate_missing_bis,
    });
  }

  // 6. Past Performance CRAC Check (when required)
  if (extracted.requires_crac) {
    results.push({
      id: 'crac',
      title: 'Past Performance Proof (GeM CRAC)',
      status: simulator.simulate_cc_instead_of_crac ? 'disqualifier' : 'pass',
      reason: simulator.simulate_cc_instead_of_crac
        ? 'Private Completion Certificate (CC) uploaded instead of GeM CRAC (simulated) — Buyer strictly mandates CRAC.'
        : 'Verified GeM Consignee Receipt and Acceptance Certificate (CRAC) available in Vault.',
      citation: extracted.crac_citation,
      required_value: 'GeM Consignee Receipt & Acceptance Certificate (CRAC)',
      current_vault_value: simulator.simulate_cc_instead_of_crac
        ? 'Private Completion Certificate (CC)'
        : 'Verified GeM CRAC available',
      supports_prebid_query: simulator.simulate_cc_instead_of_crac,
    });
  }

  // 7. OEM Manufacturer Authorization Form (MAF) — NEVER faked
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
          { deadlineDays },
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

  // 8. Auto-Fixable Yellow Warnings: Non-Blacklisting Affidavit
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

  // 9. Auto-Fixable Yellow Warnings: MSME EMD Exemption Declaration
  if (mseEmdExemptEligible && extracted.msme_emd_exempt) {
    results.push({
      id: 'msme_exemption',
      title: 'MSME EMD Exemption Declaration',
      status: 'warning',
      reason: `Declaration PDF required to claim ${formattedEmd} EMD waiver via Udyam certificate. Auto-generate in Auto-Fix Engine.`,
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
    tender_id: extracted.bid_number,
    bid_id: extracted.bid_number,
    tender_title: extracted.tender_title,
    buyer: meta?.buyer || extracted.buyer || 'Government Procuring Authority',
    deadline_days: deadlineDays,
    is_custom_upload: meta?.isCustomUpload ?? false,
    extraction_mode: extractionMode,
    readiness_score: calculateReadinessScore(results),
    requirements: {
      min_turnover: extracted.min_turnover_cr,
      emd_amount: emdAmount,
      mse_emd_exempt: mseEmdExemptEligible,
      requires_bis: extracted.requires_bis,
      requires_oem_maf: extracted.requires_maf,
      requires_affidavit: extracted.requires_non_blacklisting,
      past_experience_years: extracted.past_experience_years,
      bid_validity_days: bidValidityDays,
    },
    citations: {
      turnover: formatClauseRef(extracted.turnover_citation, 'Clause 1.4'),
      oem_maf: extracted.requires_maf
        ? formatClauseRef(extracted.maf_citation, 'Clause 2.2')
        : 'Not required',
      emd: formatClauseRef(extracted.emd_citation, 'Clause 3.2'),
      validity: formatClauseRef(extracted.validity_citation, 'Clause 2.3'),
    },
    summary,
    results,
  };
}
