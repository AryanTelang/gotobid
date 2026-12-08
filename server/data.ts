import type { BidSummary, VaultData } from '../src/types/tender.ts';

/** Structured blueprint used to render a multi-page sample GeM tender PDF in server RAM. */
export interface SampleTenderDefinition {
  summary: BidSummary;
  pages: {
    page: number;
    heading: string;
    paragraphs: string[];
  }[];
}

/**
 * Pre-loaded private MSME Vault profile kept strictly in server RAM.
 * Never persisted to a database and never transmitted to external LLM APIs.
 */
export const VAULT_DATA: VaultData = {
  company_name: 'Suryodaya Solar & Electricals Pvt. Ltd.',
  niche: 'Industrial Electrical & Solar Supplier',
  gstin: '27AABCS1429B1Z5',
  pan: 'AABCS1429B',
  udyam: 'UDYAM-MH-26-0048291',
  udyam_status: 'valid',
  nic_code: '27101',
  turnover_cr: 3.5,
  dsc_valid_till: '2027-02-05',
  dsc_expires_in_days: 60,
  bis_expires_in_days: 180,
  past_proof_type: 'CRAC',
  bis_license: 'IS-14286',
  authorized_signatory: 'Rajeshwar Deshmukh, Managing Director',
  registered_address: 'Plot C-14, MIDC Bhosari Industrial Estate, Pune, Maharashtra 411026',
  documents: [
    {
      filename: 'vault_udyam.pdf',
      label: 'Udyam MSME Registration',
      reference: 'UDYAM-MH-26-0048291 (NIC 27101 · Valid)',
      status: 'Active',
    },
    {
      filename: 'vault_pan.pdf',
      label: 'Corporate PAN Card',
      reference: 'AABCS1429B',
      status: 'Verified',
    },
    {
      filename: 'vault_gst.pdf',
      label: 'GST Registration Certificate',
      reference: '27AABCS1429B1Z5',
      status: 'Active',
    },
    {
      filename: 'vault_bis.pdf',
      label: 'BIS Product Certification',
      reference: 'IS-14286 (Expires in 180 days)',
      status: 'Valid',
    },
  ],
};

/** Allowlist of pre-loaded MSME Vault PDF filenames permitted for `/api/documents/:filename`. */
export const ALLOWED_VAULT_FILENAMES = new Set<string>(
  VAULT_DATA.documents.map((doc) => doc.filename),
);

/** Curated GeM tender definitions matched to NIC 27101 solar and electrical procurement. */
export const SAMPLE_TENDERS: SampleTenderDefinition[] = [
  {
    summary: {
      id: 'GEM/2026/B/5482910',
      pdf_filename: 'tender_5482910.pdf',
      title: 'Supply, Installation & Commissioning of 120W Solar LED Streetlights',
      buyer: 'Indian Railways',
      department: 'Central Railway Electrical Division',
      value: '₹1.80 Cr',
      value_cr: 1.8,
      min_turnover_cr: 5.0,
      emd_amount: 50000,
      bid_validity_days: 90,
      closes_in_days: 6,
      closing_date: '13 Dec 2026',
      match_percentage: 88,
      emd_label: 'Exempt (Saves ₹50,000)',
      msme_reserved: false,
      tags: ['120W Solar LED', 'BIS IS-14286', '90-Day Validity', 'OEM MAF Required'],
    },
    pages: [
      {
        page: 1,
        heading: 'GOVERNMENT E-MARKETPLACE (GeM) BID DOCUMENT — GEM/2026/B/5482910',
        paragraphs: [
          'Bid Number: GEM/2026/B/5482910 | Dated: 01-12-2026 | Bid Closing: 6 Days Remaining.',
          'Buyer Organization: Indian Railways — Central Railway Electrical Division.',
          'Item Title: Supply, Installation & Commissioning of 120W Solar LED Streetlights (Quantity: 450 Nos).',
          'Estimated Bid Value: Rs. 1.80 Crore (INR 1,80,00,000 inclusive of GST and 5-year CMC).',
          'Clause 1.4 Minimum Average Annual Turnover: The minimum average annual financial turnover of the bidder during the last three financial years ending 31st March shall be Rs. 5.0 Crore. Bidders must also possess at least 3 years of past experience in similar solar streetlight works.',
        ],
      },
      {
        page: 2,
        heading: 'SECTION II — TECHNICAL ELIGIBILITY, VALIDITY & PRODUCT STANDARDS',
        paragraphs: [
          'Clause 2.1 BIS Certification Requirement: Offered 120W Solar LED Streetlights and PV modules must carry valid BIS certification conforming to IS-14286 / IS-10322 standards. Bidders failing to upload an active BIS license certificate shall be summarily disqualified.',
          'Clause 2.2 Manufacturer Authorization Form (MAF): Bidders participating as authorized resellers or system integrators must submit a tender-specific OEM Manufacturer Authorization Form (MAF) on the OEM letterhead referencing Bid Number GEM/2026/B/5482910.',
          'Clause 2.3 Digital Signature & Bid Validity Period: All bid documents must be signed with a Class-3 Digital Signature Certificate (DSC) valid across the mandatory 90-day bid validity period from tender opening. Active GSTIN and Udyam registration under NIC code 27101 are mandatory.',
        ],
      },
      {
        page: 3,
        heading: 'SECTION III — DECLARATIONS, AFFIDAVITS & MSME PREFERENCE',
        paragraphs: [
          'Clause 3.1 Non-Blacklisting Affidavit: Bidder must upload a duly signed Non-Blacklisting Affidavit on company letterhead declaring that the firm has not been blacklisted, debarred, or suspended by any Central or State Government ministry or PSU.',
          'Clause 3.2 Earnest Money Deposit (EMD) & MSME Exemption: Standard EMD amount is Rs. 50,000. However, MSE bidders holding a valid Udyam Registration Certificate are granted 100% MSME EMD Exemption upon submission of the MSME EMD Exemption Declaration.',
        ],
      },
    ],
  },
  {
    summary: {
      id: 'GEM/2026/B/5491024',
      pdf_filename: 'tender_5491024.pdf',
      title: 'Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW)',
      buyer: 'NTPC Limited',
      department: 'Renewable Generation & Auxiliary Procurement',
      value: '₹3.20 Cr',
      value_cr: 3.2,
      min_turnover_cr: 3.0,
      emd_amount: 125000,
      bid_validity_days: 60,
      closes_in_days: 12,
      closing_date: '19 Dec 2026',
      match_percentage: 94,
      emd_label: 'Exempt (Saves ₹1,25,000)',
      msme_reserved: false,
      tags: ['50kW Off-Grid Inverter', 'CRAC Mandatory', '60-Day Validity', 'BIS Certified'],
    },
    pages: [
      {
        page: 1,
        heading: 'GOVERNMENT E-MARKETPLACE (GeM) BID DOCUMENT — GEM/2026/B/5491024',
        paragraphs: [
          'Bid Number: GEM/2026/B/5491024 | Dated: 04-12-2026 | Bid Closing: 12 Days Remaining.',
          'Buyer Organization: NTPC Limited — Renewable Generation & Auxiliary Procurement.',
          'Item Title: Design, Supply & Commissioning of Off-Grid Solar Inverter Systems (50kW).',
          'Estimated Bid Value: Rs. 3.20 Crore (INR 3,20,00,000 inclusive of installation and testing).',
          'Clause 1.5 Minimum Average Annual Turnover: Bidder must demonstrate a minimum average annual turnover of Rs. 3.0 Crore over the preceding three financial years and at least 3 years of past experience in off-grid inverter installations.',
        ],
      },
      {
        page: 2,
        heading: 'SECTION II — PAST PERFORMANCE PROOF, VALIDITY & BIS COMPLIANCE',
        paragraphs: [
          'Clause 2.1 BIS Product Compliance: Solar inverter assemblies and PV array components must possess active BIS certification (IS-14286 / IEC 61683 equivalent) valid on the date of bid opening.',
          'Clause 2.4 Past Performance Proof (CRAC Mandatory): Bidders must submit GeM Consignee Receipt and Acceptance Certificate (CRAC) for similar solar electrical contracts. Private Completion Certificates (CC) without CRAC verification will not be accepted and will result in technical disqualification.',
          'Clause 2.5 Statutory Eligibility & Bid Validity: Valid Class-3 DSC covering the mandatory 60-day bid validity period, active GST registration, and Udyam NIC 27101 compliance are mandatory.',
        ],
      },
      {
        page: 3,
        heading: 'SECTION III — MANDATORY UNDERTAKINGS & MSME EXEMPTION',
        paragraphs: [
          'Clause 3.1 Non-Blacklisting Affidavit: Submission of a formal Non-Blacklisting Affidavit confirming clean compliance standing with all government procurement portals is mandatory.',
          'Clause 3.2 MSME EMD Exemption: Standard EMD amount is Rs. 1,25,000. Registered Micro and Small Enterprises (Udyam) are eligible for complete MSME EMD Exemption upon enclosing the formal MSME EMD Exemption Declaration.',
        ],
      },
    ],
  },
  {
    summary: {
      id: 'GEM/2026/B/5478901',
      pdf_filename: 'tender_5478901.pdf',
      title: 'Procurement, Testing & Maintenance of Solar-Powered Water Pumping Systems',
      buyer: 'MCGM (Brihanmumbai Municipal Corp.)',
      department: 'Hydraulic Engineering & Green Energy Cell',
      value: '₹1.15 Cr',
      value_cr: 1.15,
      min_turnover_cr: 1.0,
      emd_amount: 50000,
      bid_validity_days: 45,
      closes_in_days: 2,
      closing_date: '09 Dec 2026',
      match_percentage: 97,
      emd_label: 'Exempt (Saves ₹50,000)',
      msme_reserved: true,
      tags: ['MSME Reserved', 'Solar Water Pumping', '45-Day Validity', 'Urgent Close'],
    },
    pages: [
      {
        page: 1,
        heading: 'GOVERNMENT E-MARKETPLACE (GeM) BID DOCUMENT — GEM/2026/B/5478901',
        paragraphs: [
          'Bid Number: GEM/2026/B/5478901 | Dated: 25-11-2026 | Bid Closing: 2 Days Remaining (Urgent).',
          'Buyer Organization: Municipal Corporation of Greater Mumbai (MCGM).',
          'Item Title: Procurement, Testing & Maintenance of Solar-Powered Water Pumping Systems (MSME Reserved).',
          'Estimated Bid Value: Rs. 1.15 Crore (INR 1,15,00,000).',
          'Clause 1.3 Minimum Average Annual Turnover: This procurement is MSME Reserved. Minimum average annual turnover required is Rs. 1.0 Crore across the last three financial years with minimum 2 years of past experience.',
        ],
      },
      {
        page: 2,
        heading: 'SECTION II — QUALITY CERTIFICATION & STATUTORY COMPLIANCE',
        paragraphs: [
          'Clause 2.1 BIS / ISO Standards: Solar pumping arrays and controllers must hold valid BIS certification (IS-14286) along with ISO 9001 quality management assurance.',
          'Clause 2.2 Udyam, GST & Bid Validity: Only active Udyam-registered MSE suppliers under NIC 27101 with valid GSTIN and Class-3 DSC covering the mandatory 45-day bid validity period are eligible to bid.',
        ],
      },
      {
        page: 3,
        heading: 'SECTION III — AFFIDAVIT & EMD EXEMPTION',
        paragraphs: [
          'Clause 3.1 Non-Blacklisting Affidavit: Bidder shall attach an executed Non-Blacklisting Affidavit stating zero debarment history across GeM, CPPP, or municipal corporations.',
          'Clause 3.2 MSME EMD Exemption: Standard EMD amount is Rs. 50,000. Under Public Procurement Policy for MSEs, eligible bidders qualify for 100% MSME EMD Exemption by submitting the MSME EMD Exemption Declaration.',
        ],
      },
    ],
  },
];

/**
 * Looks up a pre-configured sample GeM tender definition by its Bid ID.
 */
export function getSampleTenderById(bidId: string): SampleTenderDefinition | undefined {
  return SAMPLE_TENDERS.find((tender) => tender.summary.id === bidId);
}
