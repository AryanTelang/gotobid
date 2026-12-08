import { Check, Copy, Mail, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OemContact, OemEmailDraft } from '../types/tender';

interface OemEmailModalProps {
  draft: OemEmailDraft | null;
  oemContacts: OemContact[];
  onClose: () => void;
}

/**
 * Accessible modal displaying an auto-matched OEM Manufacturer Authorization Form (MAF)
 * request email with recipient switcher and one-click clipboard copy.
 */
export function OemEmailModal({ draft, oemContacts, onClose }: OemEmailModalProps) {
  const [copied, setCopied] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string>('');

  useEffect(() => {
    setCopied(false);
    setSelectedContactId(draft?.matched_contact_id ?? '');
    if (!draft) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [draft, onClose]);

  if (!draft) return null;

  const selectedContact = oemContacts.find((c) => c.id === selectedContactId) ?? null;
  const activeEmail = selectedContact ? selectedContact.email : draft.to;
  const activeBody = selectedContact
    ? draft.body.replace(/^Dear [^\n]+,/, `Dear ${selectedContact.company_name} Compliance Team,`)
    : draft.body;

  const fullText = `To: ${activeEmail}\nSubject: ${draft.subject}\n\n${activeBody}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy via textarea
      const area = document.createElement('textarea');
      area.value = fullText;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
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
        aria-labelledby="oem-email-title"
        className="relative z-10 w-full max-w-2xl bg-[#FFFFFF] border border-[#D1D1D1] rounded-md overflow-hidden shadow-2xl"
      >
        {/* Header */}
        <div className="px-6 py-4 bg-[#F3F0E6] border-b border-[#D1D1D1] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Mail className="w-5 h-5 text-[#B54708] shrink-0" aria-hidden="true" />
            <div>
              <h2 id="oem-email-title" className="font-display text-base font-bold text-[#2B2B2B]">
                Draft OEM MAF Request Email
              </h2>
              <p className="text-xs text-[#5C5952]">
                TenderGuard never fabricates third-party OEM letters — dispatch this verified request.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close OEM email modal"
            className="p-1.5 rounded text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Email Fields */}
        <div className="p-6 space-y-4 text-sm">
          {oemContacts.length > 0 && (
            <div className="grid grid-cols-[72px_1fr] gap-2 items-center border-b border-[#E5E1D6] pb-3">
              <label htmlFor="oem-recipient-select" className="text-xs font-semibold text-[#5C5952]">
                Vault OEM
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  id="oem-recipient-select"
                  value={selectedContactId}
                  onChange={(e) => setSelectedContactId(e.target.value)}
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs text-[#2B2B2B] bg-[#F3F0E6]/60 border border-[#D1D1D1] rounded focus:border-[#3B7A57] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
                >
                  {oemContacts.map((contact) => (
                    <option key={contact.id} value={contact.id}>
                      {contact.company_name} ({contact.email})
                    </option>
                  ))}
                </select>
                {draft.matched_contact_id && selectedContactId === draft.matched_contact_id && (
                  <span className="text-[11px] font-semibold text-[#3B7A57] whitespace-nowrap">
                    Auto-matched to tender
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-[72px_1fr] gap-2 items-baseline border-b border-[#E5E1D6] pb-2.5">
            <span className="text-xs font-semibold text-[#5C5952]">To</span>
            <span data-testid="oem-email-to" className="font-mono text-xs text-[#2B2B2B]">
              {activeEmail}
            </span>
          </div>
          <div className="grid grid-cols-[72px_1fr] gap-2 items-baseline border-b border-[#E5E1D6] pb-2.5">
            <span className="text-xs font-semibold text-[#5C5952]">Subject</span>
            <span className="font-medium text-xs sm:text-sm text-[#2B2B2B]">{draft.subject}</span>
          </div>

          <div>
            <label htmlFor="oem-email-body" className="sr-only">
              OEM Email Body
            </label>
            <textarea
              id="oem-email-body"
              readOnly
              rows={11}
              value={activeBody}
              className="w-full p-3.5 text-xs sm:text-sm leading-relaxed text-[#2B2B2B] bg-[#F3F0E6]/60 border border-[#D1D1D1] rounded-md font-sans resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-[#F3F0E6] border-t border-[#D1D1D1] flex items-center justify-end gap-3">
          <button
            type="button"
            aria-label="Close OEM email modal"
            onClick={onClose}
            className="px-4 py-2 text-xs sm:text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md hover:border-[#2B2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            Close
          </button>
          <button
            type="button"
            aria-label="Copy OEM request email draft to clipboard"
            onClick={handleCopy}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Copied to Clipboard</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Email Draft</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
