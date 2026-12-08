import { Check, Copy, Scale, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PreBidQueryDraft } from '../types/tender';

interface PreBidQueryModalProps {
  draft: PreBidQueryDraft | null;
  isLoading: boolean;
  onClose: () => void;
}

/**
 * Accessible modal displaying a locally generated Pre-Bid Meeting clarification
 * and MSE relaxation letter with citation metadata and clipboard copy support.
 */
export function PreBidQueryModal({ draft, isLoading, onClose }: PreBidQueryModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!draft && !isLoading) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [draft, isLoading, onClose]);

  if (!draft && !isLoading) return null;

  const fullCopyText = draft ? `Subject: ${draft.subject}\n\n${draft.letter_text}` : '';

  const handleCopy = async () => {
    if (!fullCopyText) return;
    try {
      await navigator.clipboard.writeText(fullCopyText);
    } catch {
      const area = document.createElement('textarea');
      area.value = fullCopyText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <div
        className="fixed inset-0 bg-[#2B2B2B]/50 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="prebid-query-title"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FFFFFF] border border-[#D8D2C5] rounded-lg overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#F3F0E6] border-b border-[#D8D2C5] flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5 min-w-0">
            <Scale className="w-5 h-5 text-[#2B2B2B] mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="prebid-query-title"
                className="font-display text-base font-bold text-[#2B2B2B]"
              >
                Pre-Bid Meeting Clarification Letter
              </h2>
              <p className="text-xs text-[#5C5952]">
                Generated locally in RAM with MSME Vault credentials — zero PII sent to external LLMs.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Pre-Bid Query modal"
            className="p-1.5 rounded text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm">
          {isLoading || !draft ? (
            <div className="space-y-3 py-8">
              <div className="h-4 w-2/3 bg-[#E5E1D6] rounded animate-pulse" />
              <div className="h-44 w-full bg-[#F3F0E6] rounded animate-pulse" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-[76px_1fr] gap-2 items-baseline border-b border-[#E5E1D6] pb-2.5">
                <span className="text-xs font-semibold text-[#5C5952]">Citation</span>
                <span className="font-mono text-xs text-[#2B2B2B]">
                  {draft.bid_id} · {draft.citation}
                </span>
              </div>
              <div className="grid grid-cols-[76px_1fr] gap-2 items-baseline border-b border-[#E5E1D6] pb-2.5">
                <span className="text-xs font-semibold text-[#5C5952]">Subject</span>
                <span className="font-medium text-xs sm:text-sm text-[#2B2B2B]">
                  {draft.subject}
                </span>
              </div>

              <div>
                <label htmlFor="prebid-letter-body" className="sr-only">
                  Pre-Bid Clarification Letter Text
                </label>
                <textarea
                  id="prebid-letter-body"
                  readOnly
                  rows={13}
                  value={draft.letter_text}
                  className="w-full p-3.5 text-xs sm:text-sm leading-relaxed text-[#2B2B2B] bg-[#F3F0E6]/60 border border-[#D8D2C5] rounded-md font-sans resize-none"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#F3F0E6] border-t border-[#D8D2C5] flex items-center justify-end gap-3">
          <button
            type="button"
            aria-label="Close Pre-Bid Query modal"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D8D2C5] rounded-md hover:border-[#2B2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            Close
          </button>
          <button
            type="button"
            aria-label="Copy Pre-Bid clarification letter to clipboard"
            onClick={handleCopy}
            disabled={!draft}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Letter Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Letter</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
