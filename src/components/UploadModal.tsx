import { FileUp, Loader2, Shield, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

interface UploadModalProps {
  isOpen: boolean;
  isUploading: boolean;
  onClose: () => void;
  onSubmitFile: (file: File) => Promise<void>;
}

/**
 * Accessible drag-and-drop modal for auditing custom government Tender PDFs
 * strictly in server RAM without writing user uploads to disk.
 */
export function UploadModal({
  isOpen,
  isUploading,
  onClose,
  onSubmitFile,
}: UploadModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setSelectedFile(null);
      setValidationError(null);
      setIsDragging(false);
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isUploading) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isUploading, onClose]);

  if (!isOpen) return null;

  const acceptFile = (file: File | null | undefined) => {
    setValidationError(null);
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setSelectedFile(null);
      setValidationError('Only PDF tender documents (.pdf) are supported.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setSelectedFile(null);
      setValidationError('File exceeds the 10 MB RAM processing limit.');
      return;
    }
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setValidationError('Please select a Tender PDF file before running the audit.');
      return;
    }
    setValidationError(null);
    try {
      await onSubmitFile(selectedFile);
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to analyze uploaded PDF.',
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="presentation">
      <div
        className="fixed inset-0 bg-[#2B2B2B]/50 backdrop-blur-[1px]"
        onClick={() => !isUploading && onClose()}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-modal-title"
        className="relative z-10 w-full max-w-lg bg-[#FFFFFF] border border-[#D1D1D1] rounded-md overflow-hidden shadow-2xl"
      >
        <div className="px-6 py-4 bg-[#F3F0E6] border-b border-[#D1D1D1] flex items-center justify-between gap-4">
          <div>
            <h2 id="upload-modal-title" className="font-display text-base font-bold text-[#2B2B2B]">
              Manually Upload Tender PDF
            </h2>
            <p className="text-xs text-[#5C5952]">
              Parsed strictly in server RAM — zero files written to disk.
            </p>
          </div>
          <button
            type="button"
            disabled={isUploading}
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1.5 rounded text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              acceptFile(e.dataTransfer.files?.[0]);
            }}
            className={`border-2 border-dashed rounded-md p-6 text-center transition-colors ${
              isDragging
                ? 'border-[#3B7A57] bg-[#3B7A57]/5'
                : 'border-[#D1D1D1] bg-[#F3F0E6]/50'
            }`}
          >
            <FileUp className="w-8 h-8 mx-auto text-[#3B7A57]" aria-hidden="true" />
            <p className="mt-2.5 text-sm font-medium text-[#2B2B2B]">
              {selectedFile ? selectedFile.name : 'Drop a GeM / CPPP Tender PDF here'}
            </p>
            <p className="mt-1 text-xs text-[#5C5952]">
              {selectedFile
                ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready for in-RAM audit`
                : 'PDF up to 10 MB · Public tender clauses only'}
            </p>

            <input
              ref={inputRef}
              id="tender-pdf-input"
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => acceptFile(e.target.files?.[0])}
              className="sr-only"
            />
            <button
              type="button"
              aria-label="Browse computer for a Tender PDF file"
              onClick={() => inputRef.current?.click()}
              className="mt-4 px-4 py-1.5 text-xs font-semibold text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded hover:border-[#3B7A57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            >
              {selectedFile ? 'Choose Different PDF' : 'Browse PDF File'}
            </button>
          </div>

          {validationError && (
            <p role="alert" className="text-xs font-medium text-[#E53A3B]">
              {validationError}
            </p>
          )}

          <div className="flex items-start gap-2.5 p-3 rounded bg-[#F3F0E6] border border-[#E5E1D6] text-xs text-[#5C5952]">
            <Shield className="w-4 h-4 text-[#3B7A57] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Zero-Leakage Privacy: Only the public Tender PDF text is extracted. Your private MSME
              PAN, GSTIN, Udyam, and turnover stay 100% local in server RAM.
            </span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              aria-label="Cancel PDF upload"
              disabled={isUploading}
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md hover:border-[#2B2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            >
              Cancel
            </button>
            <button
              type="submit"
              aria-label="Audit uploaded Tender PDF in RAM"
              disabled={isUploading}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Auditing PDF...</span>
                </>
              ) : (
                <span>Audit Uploaded PDF</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
