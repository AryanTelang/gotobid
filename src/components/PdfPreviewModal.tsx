import { Download, FileText, X } from 'lucide-react';
import { useEffect } from 'react';

interface PdfPreviewModalProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  blobUrl: string | null;
  filename: string;
  isLoading: boolean;
  onClose: () => void;
}

/**
 * Accessible modal for previewing in-RAM generated legal declarations and
 * MSME Vault PDF certificates with direct download support.
 */
export function PdfPreviewModal({
  isOpen,
  title,
  subtitle,
  blobUrl,
  filename,
  isLoading,
  onClose,
}: PdfPreviewModalProps) {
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
        aria-labelledby="pdf-preview-title"
        className="relative z-10 w-full max-w-4xl h-[85vh] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#D1D1D1] bg-[#F3F0E6] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-[#3B7A57] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="pdf-preview-title"
                className="font-display text-sm sm:text-base font-bold text-[#2B2B2B] truncate"
              >
                {title}
              </h2>
              <p className="text-xs text-[#5C5952] truncate">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {blobUrl && (
              <a
                href={blobUrl}
                download={filename}
                aria-label={`Download ${title} PDF`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3B7A57] rounded hover:bg-[#2E6145] transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download PDF</span>
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close PDF preview"
              className="p-1.5 rounded text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#FFFFFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Embedded PDF Viewer */}
        <div className="flex-1 bg-[#E5E1D6] relative">
          {isLoading ? (
            <div className="h-full flex items-center justify-center text-sm text-[#5C5952]">
              Rendering PDF document in memory...
            </div>
          ) : blobUrl ? (
            <iframe
              src={blobUrl}
              title={title}
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-[#E53A3B]">
              Unable to preview document.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
