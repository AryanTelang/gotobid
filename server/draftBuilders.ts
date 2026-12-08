import type {
  OemContact,
  OemEmailDraft,
  PreBidQueryDraft,
  VaultData,
} from '../src/types/tender.ts';
import { FALLBACK_OEM_EMAIL } from './constants.ts';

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

/**
 * Matches the most relevant saved OEM contact from the MSME Vault directory
 * against a tender title and technical requirement context using keyword scoring.
 */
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

/**
 * Builds a tender-specific OEM Manufacturer Authorization Form (MAF) request email
 * strictly in RAM using local MSME Vault credentials and matched OEM contact details.
 */
export function buildOemEmailDraft(
  vault: VaultData,
  bidId: string,
  tenderTitle: string,
  matchedContact?: OemContact | null,
  options?: { deadlineDays?: number; oemNameOverride?: string },
): OemEmailDraft {
  const recipientEmail = matchedContact?.email || FALLBACK_OEM_EMAIL;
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

/**
 * Drafts a formal Pre-Bid Meeting clarification and MSE relaxation letter locally
 * in RAM without sending any private MSME Vault fields to external LLM services.
 */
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
