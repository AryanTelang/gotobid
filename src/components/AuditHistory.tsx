import { ArrowRight, Clock, Eye, Trash2 } from 'lucide-react';
import type { AuditHistoryEntry } from '../types/tender';

interface AuditHistoryProps {
  history: AuditHistoryEntry[];
  activeHistoryId: string | null;
  onSelectEntry: (entry: AuditHistoryEntry) => void;
  onDeleteEntry: (historyId: string) => void;
  onClearHistory: () => void;
  onGoToRadar: () => void;
}

function formatAuditTime(isoString: string): string {
  try {
    return new Date(isoString).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoString;
  }
}

function summarizeSimulator(entry: AuditHistoryEntry): string {
  const flags: string[] = [`Turnover ₹${entry.simulator.simulated_turnover.toFixed(1)} Cr`];
  if (entry.simulator.simulate_missing_bis) flags.push('Missing BIS');
  if (entry.simulator.simulate_expired_dsc) flags.push('Expired DSC');
  if (entry.simulator.simulate_missing_maf) flags.push('Missing MAF');
  if (entry.simulator.simulate_cc_instead_of_crac) flags.push('CC instead of CRAC');
  return flags.join(' · ');
}

/**
 * Displays in-memory past tender compliance audit snapshots alongside the active
 * scorecard so users can inspect or delete previous evaluation runs.
 */
export function AuditHistory({
  history,
  activeHistoryId,
  onSelectEntry,
  onDeleteEntry,
  onClearHistory,
  onGoToRadar,
}: AuditHistoryProps) {
  return (
    <section id="audit-history" aria-labelledby="audit-history-heading" className="flex flex-col min-w-0">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#D1D1D1]">
        <div>
          <h2
            id="audit-history-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2B2B2B]"
          >
            Audit History
          </h2>
          <p className="mt-1 text-sm text-[#5C5952]">
            {history.length === 0
              ? 'Past tender analyses recorded in server RAM will appear here.'
              : `${history.length} past tender ${history.length === 1 ? 'analysis' : 'analyses'} stored in server RAM for this session.`}
          </p>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            aria-label="Clear all audit history entries"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md hover:border-[#E53A3B] hover:text-[#E53A3B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            <span>Clear History</span>
          </button>
        )}
      </div>

      {/* Empty State */}
      {history.length === 0 ? (
        <div className="mt-5 bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-8 text-center">
          <Clock className="w-8 h-8 mx-auto text-[#5C5952]" strokeWidth={1.6} aria-hidden="true" />
          <h2 className="mt-3 font-display text-base font-semibold text-[#2B2B2B]">
            No Audit Reports Recorded Yet
          </h2>
          <p className="mt-1.5 text-xs text-[#5C5952] max-w-sm mx-auto leading-relaxed">
            Run a compliance audit from Live Bid Radar or upload a custom Tender PDF to capture its
            readiness score and clause breakdown here.
          </p>
          <button
            type="button"
            aria-label="Open Live Bid Radar"
            onClick={onGoToRadar}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
          >
            <span>Open Live Bid Radar</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {history.map((entry) => {
            const { report } = entry;
            const isSelected = activeHistoryId === entry.history_id;
            const hasDisqualifiers = report.summary.disqualifiers > 0;
            const scoreColor = hasDisqualifiers
              ? 'text-[#E53A3B]'
              : report.readiness_score >= 75
                ? 'text-[#3B7A57]'
                : 'text-[#9A5B00]';
            const barColor = hasDisqualifiers
              ? 'bg-[#E53A3B]'
              : report.readiness_score >= 75
                ? 'bg-[#3B7A57]'
                : 'bg-[#D97706]';

            return (
              <article
                key={entry.history_id}
                data-testid={`history-card-${entry.history_id}`}
                className={`bg-[#FFFFFF] rounded-md p-5 transition-colors ${
                  isSelected
                    ? 'border-2 border-[#3B7A57]'
                    : 'border border-[#D1D1D1] hover:border-[#9E9B92]'
                }`}
              >
                {/* Top Metadata Line (Unboxed) */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2 text-[#5C5952]">
                    <span className="font-mono font-semibold text-[#2B2B2B]">{report.bid_id}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-[#2B2B2B]">{report.buyer}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {report.extraction_mode === 'live_ai' ? 'Live AI' : 'Offline Regex'}
                    </span>
                  </div>
                  <span className="font-mono text-[#5C5952] tabular-nums whitespace-nowrap">
                    {formatAuditTime(entry.audited_at)}
                  </span>
                </div>

                {/* Tender Title */}
                <h2 className="mt-2 font-display text-base font-semibold leading-snug text-[#2B2B2B]">
                  {report.tender_title}
                </h2>

                {/* Simulator Snapshot Context */}
                <p className="mt-1 text-xs text-[#5C5952] font-mono tabular-nums">
                  {summarizeSimulator(entry)}
                </p>

                {/* Readiness Bar & Breakdown */}
                <div className="mt-4 pt-3.5 border-t border-[#E5E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="text-[#5C5952]">Readiness Score</span>
                      <span className={`font-mono text-sm font-bold tabular-nums ${scoreColor}`}>
                        {report.readiness_score}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full bg-[#E5E1D6] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${barColor}`}
                        style={{ width: `${report.readiness_score}%` }}
                      />
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums">
                      <span className="text-[#3B7A57]">{report.summary.passed} Passed</span>
                      <span className="text-[#9A5B00]">
                        {report.summary.warnings}{' '}
                        {report.summary.warnings === 1 ? 'Warning' : 'Warnings'}
                      </span>
                      <span className="text-[#B54708]">
                        {report.summary.external_actions} External
                      </span>
                      <span className="text-[#E53A3B]">
                        {report.summary.disqualifiers}{' '}
                        {report.summary.disqualifiers === 1 ? 'Disqualifier' : 'Disqualifiers'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectEntry(entry)}
                      aria-label={`Inspect audit report for ${report.bid_id} (${report.readiness_score}%)`}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1 ${
                        isSelected
                          ? 'bg-[#3B7A57] text-white hover:bg-[#2E6145]'
                          : 'bg-[#2B2B2B] text-white hover:bg-[#3B7A57]'
                      }`}
                    >
                      <Eye className="w-4 h-4" aria-hidden="true" />
                      <span>{isSelected ? 'Viewing Report' : 'Inspect Report'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteEntry(entry.history_id)}
                      aria-label={`Delete audit history entry for ${report.bid_id}`}
                      className="p-2 rounded-md text-[#5C5952] bg-[#F3F0E6] border border-[#D1D1D1] hover:text-[#E53A3B] hover:border-[#E53A3B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
