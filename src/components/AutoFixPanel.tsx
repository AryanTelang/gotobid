import { Download, FileText, Loader2, ShieldCheck } from 'lucide-react';
import type {
  ComplianceAuditReport,
  DeclarationType,
  VaultData,
} from '../types/tender';

interface AutoFixPanelProps {
  report: ComplianceAuditReport;
  vault: VaultData | null;
  projectedScore: number;
  includeAffidavit: boolean;
  includeMsmeExemption: boolean;
  isCompiling: boolean;
  onToggleAffidavit: (checked: boolean) => void;
  onToggleMsmeExemption: (checked: boolean) => void;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onInspectVaultDoc: (filename: string, label: string) => void;
  onCompileBidPack: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1';

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

/**
 * Renders the Auto-Fix Workspace & Bid Pack Compiler panel allowing bidders
 * to toggle auto-generated legal declarations, inspect Vault enclosures, and
 * stream an uncached per-tender Bid Pack PDF from server RAM.
 */
export function AutoFixPanel({
  report,
  vault,
  projectedScore,
  includeAffidavit,
  includeMsmeExemption,
  isCompiling,
  onToggleAffidavit,
  onToggleMsmeExemption,
  onPreviewDeclaration,
  onInspectVaultDoc,
  onCompileBidPack,
}: AutoFixPanelProps) {
  const totalPages = 5 + (includeAffidavit ? 1 : 0) + (includeMsmeExemption ? 1 : 0);

  return (
    <div
      id="autofix-workspace"
      aria-labelledby="autofix-workspace-heading"
      className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#E5E1D6]">
        <div>
          <div className="flex items-center gap-1.5 text-[#3B7A57]">
            <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-wider font-semibold">
              Auto-Fix Workspace &amp; Bid Pack Compiler
            </span>
          </div>
          <h2
            id="autofix-workspace-heading"
            className="mt-1 font-display text-base font-bold text-[#2B2B2B]"
          >
            Generate Compliance Declarations &amp; Compile Bid Pack
          </h2>
          <p className="mt-0.5 text-xs text-[#5C5952]">
            Streams a fresh, uncached{' '}
            <span className="font-mono text-[#2B2B2B]">
              Bid_Pack_{report.bid_id.replaceAll('/', '-')}.pdf
            </span>{' '}
            in server RAM with cover index, selected declarations, and {vault?.documents.length ?? 4}{' '}
            Vault certificates.
          </p>
        </div>
        <div className="font-mono text-xs text-[#3B7A57] font-semibold tabular-nums whitespace-nowrap">
          {totalPages} pages · Projected {projectedScore}%
        </div>
      </div>

      {/* Checkboxes + Preview Draft Buttons */}
      <div className="divide-y divide-[#E5E1D6]">
        <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none min-w-0">
            <input
              type="checkbox"
              checked={includeAffidavit}
              onChange={(e) => onToggleAffidavit(e.target.checked)}
              aria-label="Include Non-Blacklisting Affidavit in compiled Bid Pack"
              className={`mt-0.5 w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57] shrink-0 ${FOCUS_RING}`}
            />
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-[#2B2B2B]">
                Generate Non-Blacklisting Affidavit
              </span>
              <span className="block text-xs text-[#5C5952]">
                Stamped with {report.bid_id}, timestamp, and MSME Vault letterhead.
              </span>
            </div>
          </label>

          <button
            type="button"
            aria-label="Preview Non-Blacklisting Affidavit PDF draft"
            onClick={() => onPreviewDeclaration('affidavit')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${FOCUS_RING}`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview Draft</span>
          </button>
        </div>

        <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none min-w-0">
            <input
              type="checkbox"
              checked={includeMsmeExemption}
              onChange={(e) => onToggleMsmeExemption(e.target.checked)}
              aria-label="Include MSME EMD Exemption Declaration in compiled Bid Pack"
              className={`mt-0.5 w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57] shrink-0 ${FOCUS_RING}`}
            />
            <div className="min-w-0">
              <span className="block text-sm font-semibold text-[#2B2B2B]">
                Generate MSME EMD Exemption Declaration
              </span>
              <span className="block text-xs text-[#5C5952]">
                Claims 100% EMD waiver ({formatInr(report.requirements.emd_amount)}) via active
                Udyam registration.
              </span>
            </div>
          </label>

          <button
            type="button"
            aria-label="Preview MSME EMD Exemption Declaration PDF draft"
            onClick={() => onPreviewDeclaration('msme_exemption')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${FOCUS_RING}`}
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview Draft</span>
          </button>
        </div>
      </div>

      {/* Compact Vault Enclosures Row */}
      {vault && vault.documents.length > 0 && (
        <div className="pt-3 border-t border-[#E5E1D6]">
          <div className="text-[11px] font-mono uppercase tracking-wider text-[#5C5952] mb-2">
            Auto-Merged MSME Vault Enclosures (RAM)
          </div>
          <div className="flex flex-wrap gap-2">
            {vault.documents.map((doc) => (
              <button
                key={doc.filename}
                type="button"
                aria-label={`Inspect ${doc.label} certificate PDF`}
                onClick={() => onInspectVaultDoc(doc.filename, doc.label)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2B2B2B] bg-[#F3F0E6]/80 border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors ${FOCUS_RING}`}
              >
                <FileText className="w-3 h-3 text-[#3B7A57]" aria-hidden="true" />
                <span>{doc.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Prominent Pine Green Compile & Download CTA */}
      <div className="pt-3 border-t border-[#E5E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-[#5C5952]">
          Zero-storage RAM stream · Anti-cache headers enabled
        </p>
        <button
          type="button"
          onClick={onCompileBidPack}
          disabled={isCompiling}
          aria-label={`Auto-Fix and Generate Bid Pack PDF for ${report.bid_id}`}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 ${FOCUS_RING}`}
        >
          {isCompiling ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Compiling Bid Pack...</span>
            </>
          ) : (
            <>
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Auto-Fix &amp; Generate Bid Pack</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
