import { Info, X } from 'lucide-react';
import { useEffect } from 'react';

interface AboutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Accessible modal presenting TenderGuard AI's mission and the 3 core
 * public-procurement rejection challenges facing Indian MSMEs.
 */
export function AboutModal({ isOpen, onClose }: AboutModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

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
        aria-labelledby="about-modal-title"
        className="relative z-10 w-full max-w-2xl max-h-[90vh] flex flex-col bg-[#FFFFFF] border border-[#D8D2C5] rounded-lg overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#F3F0E6] border-b border-[#D8D2C5] flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <span className="mt-0.5 w-8 h-8 rounded-md bg-[#2B2B2B] text-[#F3F0E6] flex items-center justify-center shrink-0">
              <Info className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="about-modal-title"
                className="font-display text-base sm:text-lg font-bold text-[#2B2B2B] leading-snug"
              >
                About TenderGuard AI — Why We Built This
              </h2>
              <p className="mt-0.5 text-xs sm:text-sm text-[#5C5952]">
                Automating technical compliance for Indian MSMEs bidding on government tenders
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="p-1.5 rounded text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#FFFFFF] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3 Problem Cards */}
        <div className="p-6 overflow-y-auto space-y-4">
          <div className="bg-[#F3F0E6]/60 border border-[#D8D2C5] rounded-md p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#2B2B2B]">
                Technical Rejection
              </h3>
              <span className="font-mono text-sm font-bold text-[#E53A3B] tabular-nums shrink-0">
                ~30% · 20–40% MSMEs
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#2B2B2B]/90">
              ~30% of government bids are eliminated at the technical stage, before price is even
              considered. Industry estimates put the rejection rate for MSMEs at 20–40%, with
              missing or wrong documents being the top cause.
            </p>
          </div>

          <div className="bg-[#F3F0E6]/60 border border-[#D8D2C5] rounded-md p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#2B2B2B]">
                Documentation Dominance
              </h3>
              <span className="font-mono text-sm font-bold text-[#2B2B2B] tabular-nums shrink-0">
                80% of Rejections
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#2B2B2B]/90">
              80% of bid rejections are due to incomplete documentation, not technical merit.
            </p>
          </div>

          <div className="bg-[#F3F0E6]/60 border border-[#D8D2C5] rounded-md p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-sm sm:text-base font-bold text-[#2B2B2B]">
                The Cost of Error
              </h3>
              <span className="font-mono text-sm font-bold text-[#E53A3B] tabular-nums shrink-0">
                1 Error = Auto-Reject
              </span>
            </div>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#2B2B2B]/90">
              A single missing annexure, an expired DSC token, or a mismatched Udyam detail leads
              to automatic rejection.
            </p>
          </div>
        </div>

        {/* Compact Footer Line */}
        <div className="px-6 py-4 bg-[#F3F0E6] border-t border-[#D8D2C5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs leading-relaxed text-[#5C5952]">
            TenderGuard AI audits 100-page tender PDFs, flags compliance gaps with exact page
            citations, and auto-generates missing legal declarations in seconds.
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="px-4 py-1.5 text-xs sm:text-sm font-semibold text-[#F3F0E6] bg-[#2B2B2B] rounded-md hover:bg-[#3B7A57] transition-colors whitespace-nowrap shrink-0 self-end sm:self-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
