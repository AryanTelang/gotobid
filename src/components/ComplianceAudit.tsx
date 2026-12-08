import {
  ArrowRight,
  FileSearch,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  ComplianceAuditReport,
  ComplianceCheckItem,
  DeclarationType,
  VaultData,
} from '../types/tender';
import { calculateClientProjectedScore } from '../utils/api';
import { AutoFixPanel } from './AutoFixPanel';
import { ComplianceRuleCard } from './ComplianceRuleCard';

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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1';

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

/**
 * Renders the unified Compliance Audit workspace: active tender readiness meter,
 * MSE EMD exemption badge, traffic-light compliance rule cards, and the
 * integrated Auto-Fix & Bid Pack Compiler panel.
 */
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
            aria-label="Open MSME Vault and Simulator drawer"
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D8D2C5] rounded-md hover:border-[#2B2B2B] transition-colors whitespace-nowrap ${FOCUS_RING}`}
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
            aria-label="Open Live Bid Radar to select a tender"
            className={`mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#2B2B2B] rounded-md hover:bg-[#3B7A57] transition-colors ${FOCUS_RING}`}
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
                <ComplianceRuleCard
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

          {/* Unified Auto-Fix Workspace & Bid Pack Compiler */}
          <AutoFixPanel
            report={report}
            vault={vault}
            projectedScore={projectedScore}
            includeAffidavit={includeAffidavit}
            includeMsmeExemption={includeMsmeExemption}
            isCompiling={isCompiling}
            onToggleAffidavit={onToggleAffidavit}
            onToggleMsmeExemption={onToggleMsmeExemption}
            onPreviewDeclaration={onPreviewDeclaration}
            onInspectVaultDoc={onInspectVaultDoc}
            onCompileBidPack={onCompileBidPack}
          />
        </div>
      )}
    </section>
  );
}
