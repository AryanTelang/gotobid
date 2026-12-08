import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSearch,
  FileText,
  Loader2,
  Mail,
  Scale,
  Send,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ComplianceAuditReport,
  ComplianceCheckItem,
  ComplianceStatus,
  DeclarationType,
  VaultData,
} from '../types/tender';
import { calculateClientProjectedScore } from '../utils/api';

interface ComplianceAuditProps {
  report: ComplianceAuditReport | null;
  vault: VaultData | null;
  isLoading: boolean;
  error: string | null;
  includeAffidavit: boolean;
  includeMsmeExemption: boolean;
  isCompiling: boolean;
  onToggleAffidavit: (checked: boolean) => void;
  onToggleMsmeExemption: (checked: boolean) => void;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onInspectVaultDoc: (filename: string, label: string) => void;
  onCompileBidPack: () => void;
  onDraftOemEmail: () => void;
  onDraftPreBidQuery: (item: ComplianceCheckItem) => void;
  onOpenVault: () => void;
  onGoToRadar: () => void;
}

const STATUS_META: Record<
  ComplianceStatus,
  {
    label: string;
    textClass: string;
    bgWashClass: string;
    borderClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  pass: {
    label: 'Pass',
    textClass: 'text-[#3B7A57]',
    bgWashClass: 'bg-[#3B7A57]/10',
    borderClass: 'border-[#3B7A57]/30',
    icon: CheckCircle2,
  },
  warning: {
    label: 'Auto-Fixable Warning',
    textClass: 'text-[#9A5B00]',
    bgWashClass: 'bg-[#FEF3C7]',
    borderClass: 'border-[#D97706]/40',
    icon: AlertTriangle,
  },
  external_action: {
    label: 'External Action Required',
    textClass: 'text-[#B54708]',
    bgWashClass: 'bg-[#FFEDD5]',
    borderClass: 'border-[#EA580C]/40',
    icon: Send,
  },
  disqualifier: {
    label: 'Hard Disqualifier',
    textClass: 'text-[#E53A3B]',
    bgWashClass: 'bg-[#E53A3B]/10',
    borderClass: 'border-[#E53A3B]/35',
    icon: AlertOctagon,
  },
};

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function ReadinessRing({ score, color }: { score: number; color: string }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const strokeDashoffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
      <svg className="w-16 h-16 -rotate-90" viewBox="0 0 64 64" aria-hidden="true">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke="#E5E1D6"
          strokeWidth="6"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute font-mono text-sm font-bold text-[#2B2B2B] tabular-nums">
        {clamped}%
      </span>
    </div>
  );
}

function AuditCheckRow({
  item,
  isAutoFixedSelected,
  onPreviewDeclaration,
  onDraftOemEmail,
  onDraftPreBidQuery,
}: {
  item: ComplianceCheckItem;
  isAutoFixedSelected: boolean;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onDraftOemEmail: () => void;
  onDraftPreBidQuery: (item: ComplianceCheckItem) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = STATUS_META[item.status];
  const StatusIcon = meta.icon;
  const isTimeBomb = item.id === 'dsc' && item.status === 'disqualifier';
  const showPreBidButton = item.status === 'disqualifier' || Boolean(item.supports_prebid_query);

  return (
    <div
      data-testid={`audit-check-${item.id}`}
      className={`bg-[#FFFFFF] rounded-md p-4 border ${
        isTimeBomb ? 'border-[#E53A3B]' : 'border-[#D8D2C5]'
      }`}
    >
      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded border ${meta.bgWashClass} ${meta.textClass} ${meta.borderClass}`}
            >
              <StatusIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{meta.label}</span>
            </span>
            {item.status === 'warning' && isAutoFixedSelected && (
              <span className="text-xs font-medium text-[#3B7A57]">
                Queued in Auto-Fix Engine
              </span>
            )}
          </div>
          <h3
            className={`mt-2 font-display text-sm sm:text-base font-semibold ${
              isTimeBomb ? 'text-[#E53A3B]' : 'text-[#2B2B2B]'
            }`}
          >
            {item.title}
          </h3>
        </div>
      </div>

      {/* Reason */}
      <p className="mt-1.5 text-xs sm:text-sm leading-relaxed text-[#5C5952]">{item.reason}</p>

      {/* Action Row */}
      <div className="mt-3 pt-2.5 border-t border-[#E5E1D6] flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={`citation-panel-${item.id}`}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2B2B2B] hover:text-[#3B7A57] transition-colors whitespace-nowrap"
        >
          <ChevronDown
            className={`w-3.5 h-3.5 transition-transform duration-150 ${
              expanded ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
          <span>
            {expanded ? 'Hide Citation' : `View Citation (Page ${item.citation.page})`}
          </span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {showPreBidButton && (
            <button
              type="button"
              onClick={() => onDraftPreBidQuery(item)}
              aria-label={`Draft Pre-Bid Query for ${item.title}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#2B2B2B] transition-colors whitespace-nowrap"
            >
              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Draft Pre-Bid Query</span>
            </button>
          )}

          {item.status === 'warning' && item.fix_id && (
            <button
              type="button"
              aria-label={`Preview ${item.title} Draft`}
              onClick={() => onPreviewDeclaration(item.fix_id!)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview Draft</span>
            </button>
          )}

          {item.status === 'external_action' && item.id === 'maf' && (
            <button
              type="button"
              onClick={onDraftOemEmail}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#B54708] bg-[#FFEDD5] border border-[#EA580C]/40 rounded hover:bg-[#FED7AA] transition-colors whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Draft OEM Request Email</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Citation Quote */}
      {expanded && (
        <div
          id={`citation-panel-${item.id}`}
          className="mt-3 p-3 rounded bg-[#F3F0E6] border border-[#D8D2C5] text-xs"
        >
          <div className="font-mono text-[11px] font-semibold text-[#5C5952]">
            PDF Source · Page {item.citation.page}
          </div>
          <blockquote className="mt-1 text-[#2B2B2B] leading-relaxed italic">
            “{item.citation.quote}”
          </blockquote>
        </div>
      )}
    </div>
  );
}

export function ComplianceAudit({
  report,
  vault,
  isLoading,
  error,
  includeAffidavit,
  includeMsmeExemption,
  isCompiling,
  onToggleAffidavit,
  onToggleMsmeExemption,
  onPreviewDeclaration,
  onInspectVaultDoc,
  onCompileBidPack,
  onDraftOemEmail,
  onDraftPreBidQuery,
  onOpenVault,
  onGoToRadar,
}: ComplianceAuditProps) {
  const projectedScore = report
    ? calculateClientProjectedScore(report, includeAffidavit, includeMsmeExemption)
    : 0;
  const hasAutoFixBoost = report ? projectedScore > report.readiness_score : false;
  const displayScore = report ? report.readiness_score : 0;

  const scoreHexColor = !report
    ? '#3B7A57'
    : report.summary.disqualifiers > 0
      ? '#E53A3B'
      : displayScore >= 80
        ? '#3B7A57'
        : '#D97706';

  const progressBgClass = !report
    ? 'bg-[#3B7A57]'
    : report.summary.disqualifiers > 0
      ? 'bg-[#E53A3B]'
      : displayScore >= 80
        ? 'bg-[#3B7A57]'
        : 'bg-[#D97706]';

  return (
    <section
      id="compliance-audit"
      aria-labelledby="compliance-audit-heading"
      className="flex flex-col min-w-0"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#D8D2C5]">
        <div>
          <h1
            id="compliance-audit-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2B2B2B]"
          >
            Compliance Audit
          </h1>
          <p className="mt-1 text-sm text-[#5C5952]">
            {report
              ? report.extraction_mode === 'live_ai'
                ? 'Live AI clause extraction · Deterministic rules verified'
                : 'Offline Regex Fallback · Deterministic rules verified'
              : 'Select any tender from Live Bid Radar to inspect eligibility clauses.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenVault}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D8D2C5] rounded-md hover:border-[#2B2B2B] transition-colors whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#3B7A57]" aria-hidden="true" />
            <span>Vault &amp; Simulator</span>
          </button>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading && !report && (
        <div className="mt-5 bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-6 space-y-4">
          <div className="h-5 w-1/3 bg-[#E5E1D6] rounded animate-pulse" />
          <div className="h-4 w-2/3 bg-[#E5E1D6] rounded animate-pulse" />
          <div className="h-3 w-full bg-[#E5E1D6] rounded animate-pulse" />
          <div className="h-24 w-full bg-[#F3F0E6] rounded animate-pulse" />
        </div>
      )}

      {/* Error State */}
      {error && (
        <div
          role="alert"
          className="mt-5 bg-[#FFFFFF] border border-[#E53A3B] rounded-md p-5 text-sm text-[#E53A3B]"
        >
          <p className="font-semibold">Audit could not be completed</p>
          <p className="mt-1 text-xs text-[#2B2B2B]">{error}</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && !report && (
        <div className="mt-5 bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-8 text-center">
          <FileSearch
            className="w-9 h-9 mx-auto text-[#5C5952]"
            strokeWidth={1.6}
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-base font-semibold text-[#2B2B2B]">
            No Tender Selected for Audit
          </h2>
          <p className="mt-1.5 text-xs text-[#5C5952] max-w-sm mx-auto leading-relaxed">
            Select a matched GeM tender from Live Bid Radar or upload a custom Tender PDF from the
            top bar to inspect page-cited compliance clauses.
          </p>
          <button
            type="button"
            onClick={onGoToRadar}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2B2B2B] rounded-md hover:bg-[#3B7A57] transition-colors"
          >
            <span>Open Live Bid Radar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Populated Scorecard */}
      {report && (
        <div className={`mt-5 space-y-4 ${isLoading ? 'opacity-70 transition-opacity' : ''}`}>
          {/* Active Tender & Readiness Ring / Progress Card */}
          <div
            data-testid="readiness-summary"
            className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5952]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono font-semibold text-[#2B2B2B]">{report.bid_id}</span>
                <span aria-hidden="true">·</span>
                <span>{report.buyer}</span>
                {report.is_custom_upload && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Custom PDF (RAM)</span>
                  </>
                )}
              </div>

              {report.requirements.mse_emd_exempt && (
                <span
                  data-testid="emd-exemption-badge"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#3B7A57]/10 border border-[#3B7A57]/30 text-xs font-semibold text-[#3B7A57]"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    MSE EMD Exemption Applicable ({formatInr(report.requirements.emd_amount)} Saved)
                  </span>
                </span>
              )}
            </div>

            <h2 className="mt-2 font-display text-base sm:text-lg font-semibold text-[#2B2B2B] leading-snug">
              {report.tender_title}
            </h2>

            {/* Ring + Progress Bar */}
            <div className="mt-4 flex items-center gap-4">
              <ReadinessRing score={displayScore} color={scoreHexColor} />

              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-xs font-medium text-[#5C5952]">Bid Readiness Score</span>
                  <div className="font-mono text-sm font-semibold tabular-nums text-[#2B2B2B]">
                    <span data-testid="readiness-score-value">{displayScore}%</span>
                    {hasAutoFixBoost && (
                      <span className="ml-2 font-sans text-xs font-medium text-[#3B7A57]">
                        → {projectedScore}% after Auto-Fix
                      </span>
                    )}
                  </div>
                </div>

                <div
                  role="progressbar"
                  aria-label="Bid Readiness Score"
                  aria-valuenow={displayScore}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="mt-2 h-2.5 w-full bg-[#E5E1D6] rounded-full overflow-hidden"
                >
                  <div
                    className={`h-full transition-all duration-300 ${progressBgClass}`}
                    style={{ width: `${displayScore}%` }}
                  />
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-[#5C5952] tabular-nums">
                  <span>Min Turnover: ₹{report.requirements.min_turnover.toFixed(1)} Cr</span>
                  <span>Bid Validity: {report.requirements.bid_validity_days}d</span>
                  <span>Experience: {report.requirements.past_experience_years} yrs</span>
                </div>
              </div>
            </div>

            {/* 4-Column Tabular KPI Strip */}
            <dl className="mt-4 pt-4 border-t border-[#E5E1D6] grid grid-cols-4 divide-x divide-[#E5E1D6] text-center">
              <div className="px-1">
                <dt className="text-[11px] text-[#5C5952]">Passed</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#3B7A57] tabular-nums">
                  {report.summary.passed}
                </dd>
              </div>
              <div className="px-1">
                <dt className="text-[11px] text-[#5C5952]">Warnings</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#9A5B00] tabular-nums">
                  {report.summary.warnings}
                </dd>
              </div>
              <div className="px-1">
                <dt className="text-[11px] text-[#5C5952]">External</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#B54708] tabular-nums">
                  {report.summary.external_actions}
                </dd>
              </div>
              <div className="px-1">
                <dt className="text-[11px] text-[#5C5952]">Disqualifiers</dt>
                <dd className="mt-0.5 font-mono text-base font-bold text-[#E53A3B] tabular-nums">
                  {report.summary.disqualifiers}
                </dd>
              </div>
            </dl>
          </div>

          {/* Traffic-Light Compliance Checklist */}
          <div className="space-y-3">
            {report.results.map((item) => {
              const isQueuedAutoFix =
                (item.fix_id === 'affidavit' && includeAffidavit) ||
                (item.fix_id === 'msme_exemption' && includeMsmeExemption);

              return (
                <AuditCheckRow
                  key={`${report.bid_id}-${item.id}`}
                  item={item}
                  isAutoFixedSelected={isQueuedAutoFix}
                  onPreviewDeclaration={onPreviewDeclaration}
                  onDraftOemEmail={onDraftOemEmail}
                  onDraftPreBidQuery={onDraftPreBidQuery}
                />
              );
            })}
          </div>

          {/* 3. Auto-Fix Workspace & Bid Pack Compiler (Unified in Audits View) */}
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
                  in server RAM with cover index, selected declarations, and {vault?.documents.length ?? 4} Vault certificates.
                </p>
              </div>
              <div className="font-mono text-xs text-[#3B7A57] font-semibold tabular-nums whitespace-nowrap">
                {5 + (includeAffidavit ? 1 : 0) + (includeMsmeExemption ? 1 : 0)} pages · Projected{' '}
                {projectedScore}%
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
                    className="mt-0.5 w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57] shrink-0"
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
                  onClick={() => onPreviewDeclaration('affidavit')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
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
                    className="mt-0.5 w-4 h-4 rounded border-[#D1D1D1] accent-[#3B7A57] shrink-0"
                  />
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-[#2B2B2B]">
                      Generate MSME EMD Exemption Declaration
                    </span>
                    <span className="block text-xs text-[#5C5952]">
                      Claims 100% EMD waiver ({formatInr(report.requirements.emd_amount)}) via active Udyam registration.
                    </span>
                  </div>
                </label>

                <button
                  type="button"
                  onClick={() => onPreviewDeclaration('msme_exemption')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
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
                      onClick={() => onInspectVaultDoc(doc.filename, doc.label)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-[#2B2B2B] bg-[#F3F0E6]/80 border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors"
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
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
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
        </div>
      )}
    </section>
  );
}
