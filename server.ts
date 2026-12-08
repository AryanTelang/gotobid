import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import type { DeclarationType, SimulatorParams } from './src/types/tender.ts';
import {
  buildOemEmailDraft,
  buildPreBidQueryLetter,
  evaluateCompliance,
  matchOemContactForTender,
} from './server/complianceEngine.ts';
import {
  DEFAULT_BID_ID,
  DEFAULT_DEADLINE_DAYS,
  DEFAULT_PORT,
  JSON_BODY_LIMIT,
  MAX_DEADLINE_DAYS,
  MAX_PDF_UPLOAD_BYTES,
  MAX_SIMULATED_TURNOVER_CR,
  MIN_SIMULATED_TURNOVER_CR,
} from './server/constants.ts';
import {
  ALLOWED_VAULT_FILENAMES,
  SAMPLE_TENDERS,
  VAULT_DATA,
  getSampleTenderById,
} from './server/data.ts';
import { extractTenderClausesFromPdf } from './server/llmExtractor.ts';
import { logger } from './server/logger.ts';
import {
  addOemContact,
  clearAuditHistory,
  deleteAuditHistoryEntry,
  deleteOemContact,
  getAuditHistory,
  getOemContacts,
  recordAuditHistory,
  validateOemContactInput,
} from './server/memoryStore.ts';
import {
  ensureSamplePdfsGenerated,
  generateCompiledBidPack,
  generateDeclarationPdf,
  getSampleTenderPdfBytes,
  getVaultPdfBytes,
} from './server/pdfService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || DEFAULT_PORT;

// Multer strictly in RAM — never writes user uploads to disk
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_UPLOAD_BYTES,
    files: 1,
  },
});

function parseBooleanFlag(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.toLowerCase() === 'true' || value === '1';
  return false;
}

function parseTurnover(value: unknown): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return VAULT_DATA.turnover_cr;
  return Math.max(
    MIN_SIMULATED_TURNOVER_CR,
    Math.min(MAX_SIMULATED_TURNOVER_CR, Number(num.toFixed(2))),
  );
}

function extractSimulatorParams(body: Record<string, unknown>): SimulatorParams {
  return {
    simulated_turnover: parseTurnover(body.simulated_turnover),
    simulate_missing_bis: parseBooleanFlag(body.simulate_missing_bis),
    simulate_expired_dsc: parseBooleanFlag(body.simulate_expired_dsc),
    simulate_missing_maf: parseBooleanFlag(body.simulate_missing_maf),
    simulate_cc_instead_of_crac: parseBooleanFlag(body.simulate_cc_instead_of_crac),
  };
}

function sanitizeBidId(raw: unknown): string {
  if (typeof raw !== 'string') return DEFAULT_BID_ID;
  const cleaned = raw.trim().replace(/[^A-Za-z0-9/_-]/g, '').slice(0, 64);
  return cleaned || DEFAULT_BID_ID;
}

function sanitizeBidIdForFilename(bidId: string): string {
  const slug = bidId
    .replaceAll('/', '-')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return slug || 'Tender';
}

function isPdfBuffer(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Bootstraps the Express application, pre-generates sample Vault and Tender PDFs
 * in server RAM, registers all compliance API routes, and mounts static/Vite middleware.
 */
export async function createApp() {
  await ensureSamplePdfsGenerated();

  const app = express();
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  // CORS enabled as specified for public hackathon REST API endpoints
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition');
    if (_req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  /** GET /health — Lightweight Cloud Run container liveness/readiness probe. */
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  /** GET /api/health — API-namespaced readiness probe. */
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok' });
  });

  /** GET /api/vault — Returns pre-loaded MSME Vault metadata strictly from server RAM. */
  app.get('/api/vault', (_req: Request, res: Response) => {
    res.json(VAULT_DATA);
  });

  /** GET /api/bids — Returns matched Solar/LED GeM tenders for the Live Bid Radar. */
  app.get('/api/bids', (_req: Request, res: Response) => {
    res.json({
      bids: SAMPLE_TENDERS.map((t) => t.summary),
    });
  });

  /** GET /api/documents/:filename — Streams an allowlisted MSME Vault PDF from RAM. */
  app.get('/api/documents/:filename', async (req: Request, res: Response) => {
    const filename = String(req.params.filename || '').trim();
    if (!ALLOWED_VAULT_FILENAMES.has(filename)) {
      res.status(404).json({ error: 'Requested vault document not found.' });
      return;
    }

    const pdfBytes = await getVaultPdfBytes(filename);
    if (!pdfBytes) {
      res.status(404).json({ error: 'Vault PDF unavailable.' });
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(Buffer.from(pdfBytes));
  });

  /** POST /api/analyze — Extracts public tender clauses and runs deterministic RAM compliance checks. */
  app.post('/api/analyze', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const bidId = sanitizeBidId(body.bid_id);
      const sampleTender = getSampleTenderById(bidId);
      if (!sampleTender) {
        res.status(404).json({ error: `Unknown tender bid ID: ${bidId}` });
        return;
      }

      const simulator = extractSimulatorParams(body);
      const pdfBytes = await getSampleTenderPdfBytes(sampleTender.summary.id);
      if (!pdfBytes) {
        res.status(500).json({ error: 'Sample tender PDF could not be loaded.' });
        return;
      }

      const { extracted, mode } = await extractTenderClausesFromPdf(pdfBytes, {
        bidId: sampleTender.summary.id,
        title: sampleTender.summary.title,
        buyer: sampleTender.summary.buyer,
      });

      const report = evaluateCompliance(extracted, VAULT_DATA, simulator, mode, {
        buyer: sampleTender.summary.buyer,
        isCustomUpload: false,
        oemContacts: getOemContacts(),
        deadlineDays: sampleTender.summary.closes_in_days,
      });

      const historyEntry = recordAuditHistory(report, simulator);

      res.json({
        ...report,
        history_id: historyEntry.history_id,
        audited_at: historyEntry.audited_at,
      });
    } catch (error) {
      logger.error('Analyze endpoint error', error);
      res.status(500).json({ error: 'Failed to analyze tender compliance.' });
    }
  });

  /** POST /api/analyze-upload — Validates and audits a user-uploaded Tender PDF strictly in RAM. */
  app.post(
    '/api/analyze-upload',
    upload.single('file'),
    async (req: Request, res: Response) => {
      try {
        const uploadedFile = req.file;
        if (!uploadedFile || !uploadedFile.buffer) {
          res.status(400).json({ error: 'Please select a valid Tender PDF file to upload.' });
          return;
        }

        const isPdfMime =
          uploadedFile.mimetype === 'application/pdf' ||
          uploadedFile.originalname.toLowerCase().endsWith('.pdf');
        if (!isPdfMime || !isPdfBuffer(uploadedFile.buffer)) {
          res.status(400).json({
            error: 'Invalid file format. Please upload a genuine PDF document (.pdf).',
          });
          return;
        }

        const simulator = extractSimulatorParams(
          (req.body ?? {}) as Record<string, unknown>,
        );
        const cleanFileTitle = uploadedFile.originalname
          .replace(/\.pdf$/i, '')
          .replace(/[_-]+/g, ' ')
          .trim()
          .slice(0, 120);

        const { extracted, mode } = await extractTenderClausesFromPdf(
          new Uint8Array(uploadedFile.buffer),
          {
            bidId: `UPLOAD/${new Date().getFullYear()}/${Math.floor(100000 + Math.random() * 900000)}`,
            title: cleanFileTitle || 'Custom Uploaded Tender Specification',
            buyer: 'Custom Tender Authority',
          },
        );

        const report = evaluateCompliance(extracted, VAULT_DATA, simulator, mode, {
          buyer: extracted.buyer || 'Custom Tender Authority',
          isCustomUpload: true,
          oemContacts: getOemContacts(),
        });

        const historyEntry = recordAuditHistory(report, simulator);

        res.json({
          ...report,
          history_id: historyEntry.history_id,
          audited_at: historyEntry.audited_at,
        });
      } catch (error) {
        logger.error('Analyze upload error', error);
        res.status(422).json({
          error: 'Could not extract readable text from the uploaded PDF. Ensure it is not password-protected.',
        });
      }
    },
  );

  /** POST /api/preview-declaration — Streams a single-page legal declaration PDF from RAM. */
  app.post('/api/preview-declaration', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const bidId = sanitizeBidId(body.bid_id);
      const docType = body.doc_type as DeclarationType;
      if (docType !== 'affidavit' && docType !== 'msme_exemption') {
        res.status(400).json({
          error: 'Invalid doc_type. Expected "affidavit" or "msme_exemption".',
        });
        return;
      }

      const sampleTender = getSampleTenderById(bidId);
      const tenderTitle =
        typeof body.tender_title === 'string' && body.tender_title.trim()
          ? body.tender_title.trim().slice(0, 180)
          : sampleTender?.summary.title || 'Government e-Marketplace Tender Submission';

      const pdfBytes = await generateDeclarationPdf(
        bidId,
        tenderTitle,
        docType,
        VAULT_DATA,
      );

      const safeFilename =
        docType === 'affidavit'
          ? 'Non_Blacklisting_Affidavit.pdf'
          : 'MSME_EMD_Exemption_Declaration.pdf';

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(Buffer.from(pdfBytes));
    } catch (error) {
      logger.error('Preview declaration error', error);
      res.status(500).json({ error: 'Failed to generate declaration preview.' });
    }
  });

  /** POST /api/generate-bid-pack — Compiles and streams an uncached per-tender Bid Pack PDF from RAM. */
  app.post('/api/generate-bid-pack', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const bidId = sanitizeBidId(body.bid_id);
      const includeAffidavit = parseBooleanFlag(body.include_affidavit);
      const includeMsmeExemption = parseBooleanFlag(body.include_msme_exemption);

      const sampleTender = getSampleTenderById(bidId);
      const tenderTitle =
        typeof body.tender_title === 'string' && body.tender_title.trim()
          ? body.tender_title.trim().slice(0, 180)
          : sampleTender?.summary.title || 'Government e-Marketplace Tender Submission';
      const buyer =
        typeof body.buyer === 'string' && body.buyer.trim()
          ? body.buyer.trim().slice(0, 120)
          : sampleTender?.summary.buyer || 'Government Procuring Authority';

      const compiledPdf = await generateCompiledBidPack({
        bidId,
        tenderTitle,
        buyer,
        includeAffidavit,
        includeMsmeExemption,
        vault: VAULT_DATA,
        generatedAt: new Date(),
      });

      const safeBidSlug = sanitizeBidIdForFilename(bidId);
      const dynamicFilename = `Bid_Pack_${safeBidSlug}.pdf`;
      const pdfBuffer = Buffer.from(compiledPdf);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${dynamicFilename}"`,
      );
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Content-Length', String(pdfBuffer.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');

      Readable.from([pdfBuffer]).pipe(res);
    } catch (error) {
      logger.error('Generate bid pack error', error);
      res.status(500).json({ error: 'Failed to compile Bid Pack PDF.' });
    }
  });

  /** POST /api/generate-prebid-query — Drafts a formal Pre-Bid clarification letter strictly in RAM. */
  app.post('/api/generate-prebid-query', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bidId = sanitizeBidId(body.bid_id);
    const sampleTender = getSampleTenderById(bidId);

    const tenderTitle =
      typeof body.tender_title === 'string' && body.tender_title.trim()
        ? body.tender_title.trim().slice(0, 200)
        : sampleTender?.summary.title || 'Government e-Marketplace Tender Submission';
    const clauseTitle =
      typeof body.clause_title === 'string' && body.clause_title.trim()
        ? body.clause_title.trim().slice(0, 140)
        : 'Technical Eligibility Requirement';
    const requiredValue =
      typeof body.required_value === 'string' && body.required_value.trim()
        ? body.required_value.trim().slice(0, 200)
        : 'As specified in tender clause';
    const currentVaultValue =
      typeof body.current_vault_value === 'string' && body.current_vault_value.trim()
        ? body.current_vault_value.trim().slice(0, 200)
        : `Verified MSME standing (${VAULT_DATA.company_name})`;
    const citation =
      typeof body.citation === 'string' && body.citation.trim()
        ? body.citation.trim().slice(0, 220)
        : 'Tender Eligibility Section';

    const draft = buildPreBidQueryLetter(VAULT_DATA, {
      bid_id: bidId,
      tender_title: tenderTitle,
      clause_title: clauseTitle,
      required_value: requiredValue,
      current_vault_value: currentVaultValue,
      citation,
    });

    res.json({
      subject: draft.subject,
      letter_text: draft.letter_text,
      bid_id: draft.bid_id,
      clause_title: draft.clause_title,
      citation: draft.citation,
    });
  });

  /** POST /api/generate-oem-email — Auto-drafts a matched OEM MAF request email in RAM. */
  app.post('/api/generate-oem-email', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const bidId = sanitizeBidId(body.bid_id);
    const sampleTender = getSampleTenderById(bidId);

    const tenderTitle =
      typeof body.tender_title === 'string' && body.tender_title.trim()
        ? body.tender_title.trim().slice(0, 200)
        : sampleTender?.summary.title || 'Government e-Marketplace Solar Tender';
    const rawDeadline = Number(body.deadline_days);
    const deadlineDays =
      Number.isFinite(rawDeadline) && rawDeadline > 0
        ? Math.min(MAX_DEADLINE_DAYS, Math.round(rawDeadline))
        : sampleTender?.summary.closes_in_days ?? DEFAULT_DEADLINE_DAYS;

    const contacts = getOemContacts();
    const matched = matchOemContactForTender(tenderTitle, tenderTitle, contacts);
    const oemNameOverride =
      typeof body.oem_name === 'string' && body.oem_name.trim()
        ? body.oem_name.trim().slice(0, 120)
        : undefined;

    const draft = buildOemEmailDraft(VAULT_DATA, bidId, tenderTitle, matched, {
      deadlineDays,
      oemNameOverride,
    });

    res.json({
      subject: draft.subject,
      email_body: draft.body,
      to: draft.to,
      matched_contact_id: draft.matched_contact_id ?? null,
      matched_contact_name: draft.matched_contact_name ?? null,
    });
  });

  /** GET /api/audit-history — Lists in-memory compliance audit snapshots for the current session. */
  app.get('/api/audit-history', (_req: Request, res: Response) => {
    res.json({ history: getAuditHistory() });
  });

  /** DELETE /api/audit-history/:id — Removes a single audit snapshot from server RAM. */
  app.delete('/api/audit-history/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const removed = deleteAuditHistoryEntry(id);
    if (!removed) {
      res.status(404).json({ error: 'Audit history entry not found.' });
      return;
    }
    res.json({ history: getAuditHistory() });
  });

  /** DELETE /api/audit-history — Clears all in-memory audit snapshots for the current session. */
  app.delete('/api/audit-history', (_req: Request, res: Response) => {
    clearAuditHistory();
    res.json({ history: [] });
  });

  /** GET /api/oem-contacts — Lists saved OEM partner contacts stored in server RAM. */
  app.get('/api/oem-contacts', (_req: Request, res: Response) => {
    res.json({ contacts: getOemContacts() });
  });

  /** POST /api/oem-contacts — Validates and appends a new OEM contact to server RAM. */
  app.post('/api/oem-contacts', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const validation = validateOemContactInput({
      company_name: body.company_name,
      email: body.email,
      specialty: body.specialty,
    });
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const created = addOemContact(validation.data);
    res.status(201).json({
      contact: created,
      contacts: getOemContacts(),
    });
  });

  /** DELETE /api/oem-contacts/:id — Removes an OEM contact from server RAM. */
  app.delete('/api/oem-contacts/:id', (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const removed = deleteOemContact(id);
    if (!removed) {
      res.status(404).json({ error: 'OEM contact not found.' });
      return;
    }
    res.json({ contacts: getOemContacts() });
  });

  // Multer & API error handler
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({
        error:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'PDF file exceeds the 10 MB RAM processing limit.'
            : 'Invalid file upload request.',
      });
      return;
    }
    if (req.path.startsWith('/api')) {
      res.status(500).json({ error: 'Unexpected server error.' });
      return;
    }
    next(err);
  });

  // Serve built dist/ in production (or whenever dist/index.html exists outside explicit dev mode)
  const distDir = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distDir, 'index.html');
  const hasBuiltDist = fs.existsSync(distIndex);
  const useViteDevMiddleware =
    process.env.NODE_ENV === 'development' ||
    (process.env.NODE_ENV !== 'production' && !hasBuiltDist);

  if (useViteDevMiddleware) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasBuiltDist) {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(distIndex);
    });
  }

  return app;
}

function resolveRealPath(targetPath: string): string {
  try {
    return fs.realpathSync(targetPath);
  } catch {
    return path.resolve(targetPath);
  }
}

// Start server when run directly
const isDirectExecution =
  Boolean(process.argv[1]) &&
  resolveRealPath(process.argv[1]) === resolveRealPath(__filename);

if (isDirectExecution) {
  createApp()
    .then((app) => {
      app.listen(PORT, '0.0.0.0', () => {
        logger.info(`TenderGuard AI server listening on http://0.0.0.0:${PORT}`);
      });
    })
    .catch((err) => {
      logger.error('Failed to start TenderGuard AI server', err);
      process.exit(1);
    });
}
