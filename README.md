# TenderGuard AI

Automated Government Tender Compliance Auditor & Bid-Pack Assembler for Indian MSMEs bidding on GeM and CPPP tenders.

## Problem — The ₹20,000 Crore Paperwork Trap
Every day, over **20,000 government tenders** are released across GeM and CPPP portals. Yet **65% of Indian MSME bids** are rejected before technical evaluation—not because of weak products, but due to fatal compliance errors buried in 100-page PDFs (missing BIS standards, unnoticed turnover thresholds, unsubmitted affidavits, or confusing Completion Certificates with GeM CRAC requirements).

## Hackathon Vertical
**Industries | Build Smarter Ecosystems**

## Solution
TenderGuard AI is an industrial tender compliance and bid-pack engine for Indian MSMEs. It matches active GeM tenders against an MSME's local compliance vault, runs page-cited clause audits with traffic-light verdicts (Pass, Auto-Fixable Warning, External Action, Hard Disqualifier), auto-generates missing legal affidavits and MSME EMD exemption declarations in **under 3 seconds**, drafts auto-matched OEM Manufacturer Authorization Form (MAF) request emails without fabricating third-party letters, and streams a unique, per-tender `Bid_Pack_<bid_id>.pdf` compiled strictly in memory.

## Privacy & Architecture
- **Zero-Leakage Document Privacy:** Only extracted text from public government Tender PDFs is sent to the server-side AI extractor (`@google/genai` or configured OpenAI-compatible endpoint).
- **Zero-Storage RAM Mode:** Private MSME Vault data (PAN, GSTIN, Udyam, Turnover, Vault PDFs) remains strictly in server RAM and is never sent to any LLM or persisted to a database.
- **Zero-Crash Offline Fallback:** Runs deterministically via page-locked regex extraction whenever no LLM API key is configured.
- **RAM-Only PDF Uploads:** Custom uploaded Tender PDFs are parsed in memory (`multer.memoryStorage()` + `unpdf`) without writing user uploads to disk.

## Tech Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express, `pdf-lib` (in-RAM PDF generation & merging), `unpdf` (page-locked PDF text extraction), `@google/genai` (server-side AI extraction)

## Assumptions
- Pre-loaded MSME Vault represents *Suryodaya Solar & Electricals Pvt. Ltd.* (NIC `27101`, GSTIN `27AABCS1429B1Z5`, PAN `AABCS1429B`, Udyam `UDYAM-MH-26-0048291`, default turnover ₹3.5 Cr).
- Judges Mode simulator controls allow live testing of turnover thresholds, missing BIS certification, expired DSC, missing OEM MAF, and CC-vs-CRAC edge cases.

## Local Development & Testing
```bash
# Install dependencies
npm install

# Run the full-stack development server (Express + Vite on port 3000)
npm run dev

# Run the automated backend compliance & PDF test suite
npm test

# Build the production bundle
npm run build
```
