import { Building2, FileText, Info, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OemContact, SimulatorParams, VaultData } from '../types/tender';
import { SimulatorControls } from './SimulatorControls';

interface SidebarVaultProps {
  isOpen: boolean;
  vault: VaultData | null;
  simulator: SimulatorParams;
  oemContacts: OemContact[];
  onClose: () => void;
  onOpenAbout: () => void;
  onChangeSimulator: (next: SimulatorParams) => void;
  onResetSimulator: () => void;
  onInspectVaultDoc: (filename: string, label: string) => void;
  onSaveOemContact: (input: {
    company_name: string;
    email: string;
    specialty: string;
  }) => Promise<void>;
  onDeleteOemContact: (contactId: string) => Promise<void>;
}

/**
 * Right-side MSME Vault drawer displaying verified RAM-only company credentials,
 * live Judges Mode simulator controls, OEM Contacts directory, Vault PDFs, and About trigger.
 */
export function SidebarVault({
  isOpen,
  vault,
  simulator,
  oemContacts,
  onClose,
  onOpenAbout,
  onChangeSimulator,
  onResetSimulator,
  onInspectVaultDoc,
  onSaveOemContact,
  onDeleteOemContact,
}: SidebarVaultProps) {
  const [oemName, setOemName] = useState('');
  const [oemEmail, setOemEmail] = useState('');
  const [oemSpecialty, setOemSpecialty] = useState('');
  const [oemError, setOemError] = useState<string | null>(null);
  const [isSavingOem, setIsSavingOem] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleOemSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = oemName.trim();
    const trimmedEmail = oemEmail.trim();
    const trimmedSpecialty = oemSpecialty.trim();

    if (trimmedName.length < 2) {
      setOemError('Enter an OEM company name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmedEmail)) {
      setOemError('Enter a valid OEM contact email address.');
      return;
    }

    setOemError(null);
    setIsSavingOem(true);
    try {
      await onSaveOemContact({
        company_name: trimmedName,
        email: trimmedEmail,
        specialty: trimmedSpecialty,
      });
      setOemName('');
      setOemEmail('');
      setOemSpecialty('');
    } catch (err) {
      setOemError(err instanceof Error ? err.message : 'Failed to save OEM contact.');
    } finally {
      setIsSavingOem(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="presentation">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#2B2B2B]/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-drawer-title"
        className="relative z-10 w-full max-w-md bg-[#F3F0E6] border-l border-[#D1D1D1] h-full flex flex-col shadow-2xl"
      >
        {/* Drawer Header */}
        <div className="bg-[#FFFFFF] px-6 py-4 border-b border-[#D1D1D1] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-[#3B7A57] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <h2
                id="vault-drawer-title"
                className="font-display text-base font-bold text-[#2B2B2B]"
              >
                MSME Vault
              </h2>
              <p className="text-xs text-[#3B7A57] font-medium">
                Zero-Storage RAM Mode · Private Data Never Sent to LLM
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close MSME Vault drawer"
            className="p-2 rounded-md text-[#5C5952] hover:text-[#2B2B2B] hover:bg-[#F3F0E6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Drawer Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Verified Company Identity */}
          <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
            <h3 className="font-display text-sm font-bold text-[#2B2B2B]">
              {vault?.company_name ?? 'Suryodaya Solar & Electricals Pvt. Ltd.'}
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5952]">
              {vault?.niche ?? 'Industrial Electrical & Solar Supplier'}
            </p>

            <dl className="mt-4 pt-3 border-t border-[#E5E1D6] grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
              <div>
                <dt className="text-[#5C5952]">GSTIN</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#2B2B2B] break-all">
                  {vault?.gstin ?? '27AABCS1429B1Z5'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C5952]">Corporate PAN</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#2B2B2B]">
                  {vault?.pan ?? 'AABCS1429B'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C5952]">Udyam Registration</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#2B2B2B] break-all">
                  {vault?.udyam ?? 'UDYAM-MH-26-0048291'}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C5952]">NIC Code · Udyam Status</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#3B7A57]">
                  {vault?.nic_code ?? '27101'} · {(vault?.udyam_status ?? 'valid').toUpperCase()}
                </dd>
              </div>
              <div>
                <dt className="text-[#5C5952]">DSC Expiry Radar</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#E53A3B] tabular-nums">
                  Expires in {vault?.dsc_expires_in_days ?? 60} days
                </dd>
              </div>
              <div>
                <dt className="text-[#5C5952]">BIS Validity</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#3B7A57] tabular-nums">
                  {vault?.bis_license ?? 'IS-14286'} · {vault?.bis_expires_in_days ?? 180}d left
                </dd>
              </div>
            </dl>
          </div>

          <SimulatorControls
            simulator={simulator}
            defaultTurnoverCr={vault?.turnover_cr ?? 3.5}
            onChangeSimulator={onChangeSimulator}
            onResetSimulator={onResetSimulator}
          />

          {/* OEM Contacts Directory & Form */}
          <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#3B7A57]" aria-hidden="true" />
                <h3 className="font-display text-sm font-semibold text-[#2B2B2B]">
                  OEM Contacts
                </h3>
              </div>
              <span className="font-mono text-xs text-[#5C5952] tabular-nums">
                {oemContacts.length} saved
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5C5952]">
              Saved OEMs are auto-matched to tender specs when drafting MAF request emails.
            </p>

            {/* Add OEM Contact Form */}
            <form onSubmit={handleOemSubmit} noValidate className="mt-3 space-y-2.5">
              <div>
                <label
                  htmlFor="oem-company-name"
                  className="block text-xs font-medium text-[#2B2B2B]"
                >
                  OEM Company Name
                </label>
                <input
                  id="oem-company-name"
                  type="text"
                  value={oemName}
                  onChange={(e) => setOemName(e.target.value)}
                  placeholder="e.g. Helios Streetlight India"
                  className="mt-1 w-full px-3 py-1.5 text-xs text-[#2B2B2B] bg-[#F3F0E6]/50 border border-[#D1D1D1] rounded focus:border-[#3B7A57] focus:bg-[#FFFFFF]"
                />
              </div>

              <div>
                <label
                  htmlFor="oem-contact-email"
                  className="block text-xs font-medium text-[#2B2B2B]"
                >
                  OEM Email Address
                </label>
                <input
                  id="oem-contact-email"
                  type="email"
                  value={oemEmail}
                  onChange={(e) => setOemEmail(e.target.value)}
                  placeholder="e.g. maf@helios-led.in"
                  className="mt-1 w-full px-3 py-1.5 text-xs font-mono text-[#2B2B2B] bg-[#F3F0E6]/50 border border-[#D1D1D1] rounded focus:border-[#3B7A57] focus:bg-[#FFFFFF]"
                />
              </div>

              <div>
                <label
                  htmlFor="oem-specialty"
                  className="block text-xs font-medium text-[#2B2B2B]"
                >
                  Product Keywords (for auto-matching)
                </label>
                <input
                  id="oem-specialty"
                  type="text"
                  value={oemSpecialty}
                  onChange={(e) => setOemSpecialty(e.target.value)}
                  placeholder="e.g. 120W Solar LED Streetlights, Inverters"
                  className="mt-1 w-full px-3 py-1.5 text-xs text-[#2B2B2B] bg-[#F3F0E6]/50 border border-[#D1D1D1] rounded focus:border-[#3B7A57] focus:bg-[#FFFFFF]"
                />
              </div>

              {oemError && (
                <p role="alert" className="text-xs font-medium text-[#E53A3B]">
                  {oemError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSavingOem}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isSavingOem ? 'Saving Contact...' : 'Save OEM Contact'}</span>
              </button>
            </form>

            {/* Saved OEM Contacts List */}
            {oemContacts.length > 0 && (
              <ul className="mt-4 pt-3 border-t border-[#E5E1D6] divide-y divide-[#E5E1D6]">
                {oemContacts.map((contact) => (
                  <li
                    key={contact.id}
                    className="py-2.5 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#2B2B2B] truncate">
                        {contact.company_name}
                      </div>
                      <div className="font-mono text-[11px] text-[#3B7A57] truncate">
                        {contact.email}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#5C5952] truncate">
                        {contact.specialty}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${contact.company_name}`}
                      onClick={() => onDeleteOemContact(contact.id)}
                      className="p-1.5 rounded text-[#5C5952] hover:text-[#E53A3B] hover:bg-[#F3F0E6] transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Vault Certificates in RAM */}
          <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
            <h3 className="font-display text-sm font-semibold text-[#2B2B2B]">
              Pre-Loaded Vault PDFs (RAM)
            </h3>
            <p className="mt-0.5 text-xs text-[#5C5952]">
              Automatically merged into Submission_Bid_Pack.pdf on compilation.
            </p>
            <ul className="mt-3 divide-y divide-[#E5E1D6]">
              {(vault?.documents ?? []).map((doc) => (
                <li key={doc.filename} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#2B2B2B] truncate">
                      {doc.label}
                    </div>
                    <div className="font-mono text-[11px] text-[#5C5952] truncate">
                      {doc.reference}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Inspect ${doc.label} PDF`}
                    onClick={() => onInspectVaultDoc(doc.filename, doc.label)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#2B2B2B] bg-[#F3F0E6] border border-[#D1D1D1] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Inspect PDF</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Sticky Bottom-Left Footer: Subtle "About" Trigger */}
        <div className="bg-[#F3F0E6] border-t border-[#D8D2C5] px-6 py-3 flex items-center justify-start">
          <button
            type="button"
            aria-label="Open About TenderGuard AI modal"
            onClick={() => {
              onClose();
              onOpenAbout();
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D8D2C5] rounded-md hover:border-[#2B2B2B] hover:bg-[#F3F0E6] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <Info className="w-4 h-4 text-[#2B2B2B]" aria-hidden="true" />
            <span>About</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
