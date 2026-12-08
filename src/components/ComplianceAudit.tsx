import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileSearch,
  FileText,
  Mail,
  Send,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ComplianceAuditReport,
  ComplianceCheckItem,
  ComplianceStatus,
  DeclarationType,
  OemEmailDraft,
} from '../types/tender';
import { calculateClientProjectedScore } from '../utils/api';

interface ComplianceAuditProps {
  report: ComplianceAuditReport | null;
  isLoading: boolean;
  error: string | null;
  includeAffidavit: boolean;
  includeMsmeExemption: boolean;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onOpenOemEmail: (draft: OemEmailDraft) => void;
  onOpenVault: () => void;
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

function AuditCheckRow({
  item,
  isAutoFixedSelected,
  onPreviewDeclaration,
  onOpenOemEmail,
}: {
  item: ComplianceCheckItem;
  isAutoFixedSelected: boolean;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onOpenOemEmail: (draft: OemEmailDraft) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const meta = STATUS_META[item.status];
  const StatusIcon = meta.icon;

  return (
    <div
      data-testid={`audit-check-${item.id}`}
      className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4"
    >
      {/* Header Row: Status Label + Rule Title */}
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
                Queued for Auto-Fix
              </span>
            )}
          </div>
          <h3 className="mt-2 font-display text-sm font-semibold text-[#2B2B2B]">
            {item.title}
          </h3>
        </div>
      </div>

      {/* Concise Reason */}
      <p className="mt-1.5 text-xs leading-relaxed text-[#5C5952]">{item.reason}</p>

      {/* Action Bar: View Citation Accordion + Context Action */}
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

        {item.status === 'warning' && item.fix_id && (
          <button
            type="button"
            aria-label={`Preview ${item.title} Draft`}
            onClick={() => onPreviewDeclaration(item.fix_id!)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D1D1D1] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preview Draft</span>
          </button>
        )}

        {item.status === 'external_action' && item.oem_email_draft && (
          <button
            type="button"
            onClick={() => onOpenOemEmail(item.oem_email_draft!)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#B54708] bg-[#FFEDD5] border border-[#EA580C]/40 rounded hover:bg-[#FED7AA] transition-colors whitespace-nowrap"
          >
            <Mail className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Draft OEM Request Email</span>
          </button>
        )}
      </div>

      {/* Expandable Verbatim Citation Panel */}
      {expanded && (
        <div
          id={`citation-panel-${item.id}`}
          className="mt-3 p-3 rounded bg-[#F3F0E6] border border-[#D1D1D1] text-xs"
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
  isLoading,
  error,
  includeAffidavit,
  includeMsmeExemption,
  onPreviewDeclaration,
  onOpenOemEmail,
  onOpenVault,
}: ComplianceAuditProps) {
  const projectedScore = report
    ? calculateClientProjectedScore(report, includeAffidavit, includeMsmeExemption)
    : 0;
  const hasAutoFixBoost = report ? projectedScore > report.readiness_score : false;

  const progressColor = !report
    ? 'bg-[#3B7A57]'
    : report.summary.disqualifiers > 0
      ? 'bg-[#E53A3B]'
      : projectedScore >= 85
        ? 'bg-[#3B7A57]'
        : 'bg-[#D97706]';

  return (
    <section
      id="compliance-audit"
      aria-labelledby="compliance-audit-heading"
      className="flex flex-col min-w-0"
    >
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 pb-4 border-b border-[#D1D1D1]">
        <div>
          <h2
            id="compliance-audit-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2B2B2B]"
          >
            Compliance Audit
          </h2>
          <p className="mt-1 text-sm text-[#5C5952]">
            {report
              ? report.extraction_mode === 'live_ai'
                ? 'Live AI clause extraction · Deterministic rules verified'
                : 'Offline Regex Fallback · Deterministic rules verified'
              : 'Select any tender on the left to inspect eligibility clauses.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenVault}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md hover:border-[#3B7A57] transition-colors whitespace-nowrap shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#3B7A57]" aria-hidden="true" />
          <span>Adjust Vault / Simulator</span>
        </button>
      </div>

      {/* Loading Skeleton */}
      {isLoading && !report && (
        <div className="mt-5 bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-6 space-y-4">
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
        <div className="mt-5 bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-8 text-center">
          <FileSearch
            className="w-9 h-9 mx-auto text-[#5C5952]"
            strokeWidth={1.6}
            aria-hidden="true"
          />
          <h3 className="mt-3 font-display text-base font-semibold text-[#2B2B2B]">
            No Tender Selected for Audit
          </h3>
          <p className="mt-1.5 text-xs text-[#5C5952] max-w-xs mx-auto leading-relaxed">
            Click “Audit This Bid” on a matched GeM tender or upload a custom tender PDF from the
            bottom bar to generate a traffic-light compliance scorecard.
          </p>
        </div>
      )}

      {/* Populated Scorecard */}
      {report && (
        <div className={`mt-5 space-y-4 ${isLoading ? 'opacity-70 transition-opacity' : ''}`}>
          {/* Active Tender & Readiness Meter Summary Card */}
          <div
            data-testid="readiness-summary"
            className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5C5952]">
              <span className="font-mono font-semibold text-[#2B2B2B]">{report.bid_id}</span>
              <span>
                {report.buyer}
                {report.is_custom_upload ? ' · Custom PDF (RAM)' : ''}
              </span>
            </div>
            <h3 className="mt-1.5 font-display text-base font-semibold text-[#2B2B2B] leading-snug">
              {report.tender_title}
            </h3>

            {/* Readiness Progress Bar */}
            <div className="mt-4">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#5C5952]">Bid Readiness Score</span>
                <div className="font-mono text-sm font-semibold tabular-nums text-[#2B2B2B]">
                  {hasAutoFixBoost ? (
                    <span>
                      <span className="text-[#5C5952] line-through mr-1.5">
                        {report.readiness_score}%
                      </span>
                      <span className="text-[#3B7A57]">{projectedScore}%</span>
                      <span className="ml-1.5 font-sans text-[11px] font-medium text-[#3B7A57]">
                        with Auto-Fix
                      </span>
                    </span>
                  ) : (
                    <span>{report.readiness_score}%</span>
                  )}
                </div>
              </div>
              <div
                role="progressbar"
                aria-label="Bid Readiness Score"
                aria-valuenow={hasAutoFixBoost ? projectedScore : report.readiness_score}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2.5 w-full bg-[#E5E1D6] rounded-full overflow-hidden"
              >
                <div
                  className={`h-full transition-all duration-300 ${progressColor}`}
                  style={{
                    width: `${hasAutoFixBoost ? projectedScore : report.readiness_score}%`,
                  }}
                />
              </div>
            </div>

            {/* 4-Column Tabular KPI Strip (Separated by hairlines, no nested cards) */}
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
                  onOpenOemEmail={onOpenOemEmail}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
