# TenderGuard AI

Automated Government Tender Compliance Auditor & Bid-Pack Assembler for Indian MSMEs bidding on GeM and CPPP tenders.

## Problem
Indian Micro, Small & Medium Enterprises (MSMEs) lose high-value GeM/CPPP government contracts to preventable technical disqualifications—missing BIS standards, unnoticed turnover thresholds, unsubmitted affidavits, or confusing Completion Certificates (CC) with GeM CRAC requirements.

## Hackathon Vertical
**Industries | Build Smarter Ecosystems**

## Solution
TenderGuard AI matches active GeM solar and electrical tenders against an MSME's local compliance profile, runs page-cited clause audits with traffic-light verdicts (Pass, Auto-Fixable Warning, External Action, Hard Disqualifier), drafts OEM Manufacturer Authorization Form (MAF) request emails without fabricating third-party documents, and compiles a ready-to-submit `Submission_Bid_Pack.pdf` merging Cover Page, Table of Contents, auto-generated declarations, and verified Vault PDFs.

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
