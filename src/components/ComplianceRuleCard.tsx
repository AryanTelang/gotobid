import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  FileText,
  Mail,
  Scale,
  Send,
} from 'lucide-react';
import { useState } from 'react';
import type {
  ComplianceCheckItem,
  ComplianceStatus,
  DeclarationType,
} from '../types/tender';

interface ComplianceRuleCardProps {
  item: ComplianceCheckItem;
  isAutoFixedSelected: boolean;
  onPreviewDeclaration: (docType: DeclarationType) => void;
  onDraftOemEmail: () => void;
  onDraftPreBidQuery: (item: ComplianceCheckItem) => void;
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

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1';

/**
 * Displays a single traffic-light compliance rule verdict with expandable
 * page-locked PDF citation and contextual actions (Pre-Bid Query, Preview Draft, or OEM Email).
 */
export function ComplianceRuleCard({
  item,
  isAutoFixedSelected,
  onPreviewDeclaration,
  onDraftOemEmail,
  onDraftPreBidQuery,
}: ComplianceRuleCardProps) {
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
          aria-label={
            expanded
              ? `Hide PDF citation for ${item.title}`
              : `View PDF citation on page ${item.citation.page} for ${item.title}`
          }
          onClick={() => setExpanded((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#2B2B2B] hover:text-[#3B7A57] transition-colors whitespace-nowrap rounded ${FOCUS_RING}`}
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#2B2B2B] transition-colors whitespace-nowrap ${FOCUS_RING}`}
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#2B2B2B] bg-[#F3F0E6] border border-[#D8D2C5] rounded hover:border-[#3B7A57] hover:text-[#3B7A57] transition-colors whitespace-nowrap ${FOCUS_RING}`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Preview Draft</span>
            </button>
          )}

          {item.status === 'external_action' && item.id === 'maf' && (
            <button
              type="button"
              aria-label="Draft OEM Request Email for Manufacturer Authorization Form"
              onClick={onDraftOemEmail}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#B54708] bg-[#FFEDD5] border border-[#EA580C]/40 rounded hover:bg-[#FED7AA] transition-colors whitespace-nowrap ${FOCUS_RING}`}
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
