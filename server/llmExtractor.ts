import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import crypto from 'node:crypto';
import { extractText } from 'unpdf';
import type { ExtractedTenderClauses, ExtractionMode } from '../src/types/tender.ts';
import { extractClausesByRegex, type PdfPageText } from './complianceEngine.ts';
import { LLM_TIMEOUT_MS } from './constants.ts';

// Cache extracted public tender clauses in RAM by PDF content hash so simulator
// toggles and turnover slider adjustments re-evaluate deterministically in <10ms.
const extractionCache = new Map<
  string,
  { extracted: ExtractedTenderClauses; mode: ExtractionMode }
>();

/**
 * Parses a tender PDF byte buffer into 1-indexed page text records strictly in RAM.
 */
export async function parsePdfPagesInRam(pdfBytes: Uint8Array): Promise<PdfPageText[]> {
  // unpdf accepts Uint8Array strictly in RAM — never touches filesystem
  const { text } = await extractText(new Uint8Array(pdfBytes), {
    mergePages: false,
  });

  if (Array.isArray(text)) {
    return text.map((pageContent, idx) => ({
      page: idx + 1,
      text: String(pageContent ?? ''),
    }));
  }

  return [{ page: 1, text: String(text ?? '') }];
}

function buildPublicTenderPrompt(pages: PdfPageText[]): string {
  // ZERO-LEAKAGE PRIVACY: Only public government Tender PDF text is ever included.
  // Private MSME VAULT_DATA (PAN, GSTIN, Udyam, Turnover) is NEVER sent to any LLM.
  const serializedPages = pages
    .map((p) => `[PAGE ${p.page}]\n${p.text.slice(0, 4500)}`)
    .join('\n\n');

  return [
    'You are an Indian Government Tender (GeM / CPPP) compliance clause extractor.',
    'Extract structured eligibility requirements strictly from the provided PUBLIC government tender PDF pages.',
    'For every citation, provide the exact 1-indexed page number and a verbatim short quote from that page.',
    'Return valid JSON matching the requested schema.',
    '',
    'PUBLIC TENDER DOCUMENT PAGES:',
    serializedPages,
  ].join('\n');
}

function mergeWithFallback(
  partial: Partial<ExtractedTenderClauses>,
  fallback: ExtractedTenderClauses,
): ExtractedTenderClauses {
  const validCitation = (c: unknown, fb: { page: number; quote: string }) => {
    if (
      c &&
      typeof c === 'object' &&
      typeof (c as { page?: unknown }).page === 'number' &&
      typeof (c as { quote?: unknown }).quote === 'string' &&
      (c as { quote: string }).quote.trim().length > 0
    ) {
      return {
        page: Math.max(1, Math.round((c as { page: number }).page)),
        quote: (c as { quote: string }).quote.trim().slice(0, 320),
      };
    }
    return fb;
  };

  return {
    bid_number:
      typeof partial.bid_number === 'string' && partial.bid_number.trim()
        ? partial.bid_number.trim()
        : fallback.bid_number,
    tender_title:
      typeof partial.tender_title === 'string' && partial.tender_title.trim()
        ? partial.tender_title.trim()
        : fallback.tender_title,
    buyer:
      typeof partial.buyer === 'string' && partial.buyer.trim()
        ? partial.buyer.trim()
        : fallback.buyer,
    min_turnover_cr:
      typeof partial.min_turnover_cr === 'number' && Number.isFinite(partial.min_turnover_cr)
        ? partial.min_turnover_cr
        : fallback.min_turnover_cr,
    turnover_citation: validCitation(partial.turnover_citation, fallback.turnover_citation),
    emd_amount:
      typeof partial.emd_amount === 'number' &&
      Number.isFinite(partial.emd_amount) &&
      partial.emd_amount > 0
        ? Math.round(partial.emd_amount)
        : fallback.emd_amount,
    past_experience_years:
      typeof partial.past_experience_years === 'number' &&
      Number.isFinite(partial.past_experience_years) &&
      partial.past_experience_years > 0
        ? Math.round(partial.past_experience_years)
        : fallback.past_experience_years,
    bid_validity_days:
      typeof partial.bid_validity_days === 'number' &&
      Number.isFinite(partial.bid_validity_days) &&
      partial.bid_validity_days >= 15
        ? Math.round(partial.bid_validity_days)
        : fallback.bid_validity_days,
    validity_citation: validCitation(partial.validity_citation, fallback.validity_citation),
    requires_bis:
      typeof partial.requires_bis === 'boolean' ? partial.requires_bis : fallback.requires_bis,
    bis_citation: validCitation(partial.bis_citation, fallback.bis_citation),
    requires_maf:
      typeof partial.requires_maf === 'boolean' ? partial.requires_maf : fallback.requires_maf,
    maf_citation: validCitation(partial.maf_citation, fallback.maf_citation),
    requires_crac:
      typeof partial.requires_crac === 'boolean' ? partial.requires_crac : fallback.requires_crac,
    crac_citation: validCitation(partial.crac_citation, fallback.crac_citation),
    requires_non_blacklisting:
      typeof partial.requires_non_blacklisting === 'boolean'
        ? partial.requires_non_blacklisting
        : fallback.requires_non_blacklisting,
    non_blacklisting_citation: validCitation(
      partial.non_blacklisting_citation,
      fallback.non_blacklisting_citation,
    ),
    msme_emd_exempt:
      typeof partial.msme_emd_exempt === 'boolean'
        ? partial.msme_emd_exempt
        : fallback.msme_emd_exempt,
    emd_citation: validCitation(partial.emd_citation, fallback.emd_citation),
  };
}

async function extractWithGemini(
  apiKey: string,
  pages: PdfPageText[],
): Promise<Partial<ExtractedTenderClauses>> {
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const citationSchema = {
    type: Type.OBJECT,
    properties: {
      page: { type: Type.INTEGER },
      quote: { type: Type.STRING },
    },
    required: ['page', 'quote'],
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: buildPublicTenderPrompt(pages),
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bid_number: { type: Type.STRING },
            tender_title: { type: Type.STRING },
            buyer: { type: Type.STRING },
            min_turnover_cr: { type: Type.NUMBER },
            turnover_citation: citationSchema,
            emd_amount: { type: Type.INTEGER },
            past_experience_years: { type: Type.INTEGER },
            bid_validity_days: { type: Type.INTEGER },
            validity_citation: citationSchema,
            requires_bis: { type: Type.BOOLEAN },
            bis_citation: citationSchema,
            requires_maf: { type: Type.BOOLEAN },
            maf_citation: citationSchema,
            requires_crac: { type: Type.BOOLEAN },
            crac_citation: citationSchema,
            requires_non_blacklisting: { type: Type.BOOLEAN },
            non_blacklisting_citation: citationSchema,
            msme_emd_exempt: { type: Type.BOOLEAN },
            emd_citation: citationSchema,
          },
          required: [
            'bid_number',
            'min_turnover_cr',
            'turnover_citation',
            'requires_bis',
            'bis_citation',
            'requires_maf',
            'maf_citation',
            'requires_crac',
            'crac_citation',
            'requires_non_blacklisting',
            'non_blacklisting_citation',
            'msme_emd_exempt',
            'emd_citation',
          ],
        },
        abortSignal: controller.signal,
      },
    });

    const rawText = (response.text ?? '').trim();
    return JSON.parse(rawText) as Partial<ExtractedTenderClauses>;
  } finally {
    clearTimeout(timer);
  }
}

async function extractWithOpenAiCompatible(
  apiKey: string,
  baseUrl: string,
  model: string,
  pages: PdfPageText[],
): Promise<Partial<ExtractedTenderClauses>> {
  const endpoint = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Extract Indian GeM/CPPP tender compliance clauses into JSON with keys: bid_number, tender_title, buyer, min_turnover_cr, turnover_citation{page,quote}, requires_bis, bis_citation{page,quote}, requires_maf, maf_citation{page,quote}, requires_crac, crac_citation{page,quote}, requires_non_blacklisting, non_blacklisting_citation{page,quote}, msme_emd_exempt, emd_citation{page,quote}.',
        },
        {
          role: 'user',
          content: buildPublicTenderPrompt(pages),
        },
      ],
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Upstream OpenAI-compatible provider returned ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = payload.choices?.[0]?.message?.content?.trim() ?? '';
  return JSON.parse(content) as Partial<ExtractedTenderClauses>;
}

/**
 * Extracts structured compliance clauses from a public government Tender PDF in RAM,
 * using the configured LLM provider with automatic offline regex fallback.
 */
export async function extractTenderClausesFromPdf(
  pdfBytes: Uint8Array,
  fallbackMeta?: { bidId?: string; title?: string; buyer?: string },
): Promise<{ extracted: ExtractedTenderClauses; mode: ExtractionMode }> {
  const hash = crypto.createHash('sha256').update(pdfBytes).digest('hex');
  const cached = extractionCache.get(hash);
  if (cached) {
    return cached;
  }

  const pages = await parsePdfPagesInRam(pdfBytes);
  const regexFallback = extractClausesByRegex(pages, fallbackMeta);

  const provider = (process.env.LLM_PROVIDER || 'gemini').toLowerCase().trim();
  const openaiKey = (process.env.LLM_API_KEY || '').trim();
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const isPlaceholder = (k: string) =>
    !k || k === 'MY_GEMINI_API_KEY' || k.startsWith('YOUR_');

  try {
    if (provider === 'openai_compatible' && !isPlaceholder(openaiKey)) {
      const baseUrl =
        process.env.LLM_BASE_URL?.trim() || 'https://api.z.ai/api/paas/v4/';
      const model = process.env.LLM_MODEL?.trim() || 'glm-4.7-flash';
      const parsed = await extractWithOpenAiCompatible(
        openaiKey,
        baseUrl,
        model,
        pages,
      );
      const result: { extracted: ExtractedTenderClauses; mode: ExtractionMode } = {
        extracted: mergeWithFallback(parsed, regexFallback),
        mode: 'live_ai',
      };
      extractionCache.set(hash, result);
      return result;
    }

    const activeGeminiKey = !isPlaceholder(geminiKey)
      ? geminiKey
      : !isPlaceholder(openaiKey) && provider === 'gemini'
        ? openaiKey
        : '';

    if (activeGeminiKey) {
      const parsed = await extractWithGemini(activeGeminiKey, pages);
      const result: { extracted: ExtractedTenderClauses; mode: ExtractionMode } = {
        extracted: mergeWithFallback(parsed, regexFallback),
        mode: 'live_ai',
      };
      extractionCache.set(hash, result);
      return result;
    }
  } catch {
    // Zero-Crash Offline Regex Fallback Mode
    const fallbackResult: { extracted: ExtractedTenderClauses; mode: ExtractionMode } = {
      extracted: regexFallback,
      mode: 'offline_fallback',
    };
    extractionCache.set(hash, fallbackResult);
    return fallbackResult;
  }

  const offlineResult: { extracted: ExtractedTenderClauses; mode: ExtractionMode } = {
    extracted: regexFallback,
    mode: 'offline_fallback',
  };
  extractionCache.set(hash, offlineResult);
  return offlineResult;
}
