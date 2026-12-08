import { Download, Loader2, Upload } from 'lucide-react';

interface BottomActionBarProps {
  activeBidId: string | null;
  includeAffidavit: boolean;
  includeMsmeExemption: boolean;
  isCompiling: boolean;
  onToggleAffidavit: (checked: boolean) => void;
  onToggleMsmeExemption: (checked: boolean) => void;
  onOpenUploadModal: () => void;
  onCompileBidPack: () => void;
}

export function BottomActionBar({
  activeBidId,
  includeAffidavit,
  includeMsmeExemption,
  isCompiling,
  onToggleAffidavit,
  onToggleMsmeExemption,
  onOpenUploadModal,
  onCompileBidPack,
}: BottomActionBarProps) {
  return (
    <footer
      aria-label="Compliance document compilation bar"
      className="fixed bottom-0 inset-x-0 z-30 bg-[#FFFFFF] border-t border-[#D1D1D1] shadow-[0_-4px_16px_rgba(43,43,43,0.05)]"
    >
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 py-2 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2 lg:gap-3">
        {/* Left: Generate Compliance Documents Checkboxes */}
        <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-5 gap-y-1">
          <span className="hidden sm:inline font-display text-xs sm:text-sm font-semibold text-[#2B2B2B] whitespace-nowrap">
            Generate Compliance Documents
          </span>

          <div className="flex items-center gap-x-4">
            <label className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-[#2B2B2B] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeAffidavit}
                onChange={(e) => onToggleAffidavit(e.target.checked)}
                className="w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57]"
              />
              <span className="sm:hidden">Affidavit</span>
              <span className="hidden sm:inline">Non-Blacklisting Affidavit</span>
            </label>

            <label className="inline-flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm text-[#2B2B2B] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={includeMsmeExemption}
                onChange={(e) => onToggleMsmeExemption(e.target.checked)}
                className="w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57]"
              />
              <span>MSME Exemption</span>
            </label>
          </div>
        </div>

        {/* Middle & Right: Upload Tender PDF + Auto-Fix & Compile Bid Pack */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            aria-label="Manually Upload Tender PDF"
            onClick={onOpenUploadModal}
            className="inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-[#2B2B2B] bg-[#F3F0E6] border border-[#D1D1D1] rounded-md hover:border-[#2B2B2B] transition-colors whitespace-nowrap shrink-0"
          >
            <Upload className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#2B2B2B]" aria-hidden="true" />
            <span className="sm:hidden">Upload PDF</span>
            <span className="hidden sm:inline">Manually Upload Tender PDF</span>
          </button>

          <button
            type="button"
            aria-label="Auto-Fix & Compile Bid Pack"
            onClick={onCompileBidPack}
            disabled={isCompiling || !activeBidId}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-55 transition-colors whitespace-nowrap shrink-0"
          >
            {isCompiling ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                <span>Compiling...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
                <span className="sm:hidden">Compile Bid Pack</span>
                <span className="hidden sm:inline">Auto-Fix &amp; Compile Bid Pack</span>
              </>
            )}
          </button>
        </div>
      </div>
    </footer>
  );
}
