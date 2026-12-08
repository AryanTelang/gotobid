import { Building2, FileText, Info, Plus, RotateCcw, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { OemContact, SimulatorParams, VaultData } from '../types/tender';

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

interface SimulatorToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}

function SimulatorToggleRow({
  id,
  label,
  description,
  checked,
  onToggle,
}: SimulatorToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-[#E5E1D6] last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[#2B2B2B] cursor-pointer">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-[#5C5952]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onToggle(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 ${
          checked ? 'bg-[#E53A3B]' : 'bg-[#D1D1D1]'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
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

  const isModified =
    simulator.simulated_turnover !== (vault?.turnover_cr ?? 3.5) ||
    simulator.simulate_missing_bis ||
    simulator.simulate_expired_dsc ||
    simulator.simulate_missing_maf ||
    simulator.simulate_cc_instead_of_crac;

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

          {/* Annual Turnover Slider */}
          <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor="turnover-slider"
                className="font-display text-sm font-semibold text-[#2B2B2B]"
              >
                Annual Turnover (₹ Crores)
              </label>
              <span className="font-mono text-base font-bold text-[#3B7A57] tabular-nums">
                ₹{simulator.simulated_turnover.toFixed(1)} Cr
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5C5952]">
              Adjust to test turnover eligibility thresholds live against the active tender.
            </p>
            <input
              id="turnover-slider"
              type="range"
              aria-label="Simulated Annual Turnover in INR Crores"
              min={0.5}
              max={10.0}
              step={0.5}
              value={simulator.simulated_turnover}
              onChange={(e) =>
                onChangeSimulator({
                  ...simulator,
                  simulated_turnover: parseFloat(e.target.value),
                })
              }
              className="vault-slider w-full mt-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            />
            <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#5C5952] tabular-nums">
              <span>₹0.5 Cr</span>
              <span>Default ₹3.5 Cr</span>
              <span>₹10.0 Cr</span>
            </div>
          </div>

          {/* Simulator Controls (Judges Mode) */}
          <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E1D6]">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#2B2B2B]">
                  Simulator Controls (Judges Mode)
                </h3>
                <p className="text-xs text-[#5C5952]">
                  Toggle edge-case failures to re-evaluate the active scorecard live.
                </p>
              </div>
              {isModified && (
                <button
                  type="button"
                  aria-label="Reset simulator controls to default MSME Vault values"
                  onClick={onResetSimulator}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3B7A57] hover:underline whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="mt-1">
              <SimulatorToggleRow
                id="sim-missing-bis"
                label="Simulate Missing BIS Cert"
                description="Removes IS-14286 BIS certificate from Vault check."
                checked={simulator.simulate_missing_bis}
                onToggle={(checked) =>
                  onChangeSimulator({ ...simulator, simulate_missing_bis: checked })
                }
              />
              <SimulatorToggleRow
                id="sim-expired-dsc"
                label="Simulate Expired DSC Time-Bomb"
                description="Marks Class-3 DSC token as expired (0 days left vs tender validity)."
                checked={simulator.simulate_expired_dsc}
                onToggle={(checked) =>
                  onChangeSimulator({ ...simulator, simulate_expired_dsc: checked })
                }
              />
              <SimulatorToggleRow
                id="sim-missing-maf"
                label="Simulate Missing OEM MAF"
                description="Triggers Orange External Action & OEM request email draft."
                checked={simulator.simulate_missing_maf}
                onToggle={(checked) =>
                  onChangeSimulator({ ...simulator, simulate_missing_maf: checked })
                }
              />
              <SimulatorToggleRow
                id="sim-cc-crac"
                label="Simulate CC instead of CRAC"
                description="Tests rejection when tender mandates GeM CRAC proof."
                checked={simulator.simulate_cc_instead_of_crac}
                onToggle={(checked) =>
                  onChangeSimulator({ ...simulator, simulate_cc_instead_of_crac: checked })
                }
              />
            </div>
          </div>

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
