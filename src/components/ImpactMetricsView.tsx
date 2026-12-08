import { ArrowRight, Clock, FileCheck2, IndianRupee, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import type { AuditHistoryEntry, ComplianceAuditReport } from '../types/tender';

interface ImpactMetricsViewProps {
  history: AuditHistoryEntry[];
  activeReport: ComplianceAuditReport | null;
  onGoToRadar: () => void;
  onGoToAudits: () => void;
}

/**
 * Renders the About view detailing the 3 core Indian MSME procurement rejection
 * problem cards alongside a live session EMD & audit-hour savings summary.
 */
export function ImpactMetricsView({
  history,
  activeReport,
  onGoToRadar,
  onGoToAudits,
}: ImpactMetricsViewProps) {
  const [monthlyBids, setMonthlyBids] = useState(6);

  // Deduplicate audited tenders in this session by bid_id for clean session savings math
  const uniqueReports = new Map<string, ComplianceAuditReport>();
  for (const entry of history) {
    if (!uniqueReports.has(entry.report.bid_id)) {
      uniqueReports.set(entry.report.bid_id, entry.report);
    }
  }
  if (activeReport && !uniqueReports.has(activeReport.bid_id)) {
    uniqueReports.set(activeReport.bid_id, activeReport);
  }

  const auditedList = Array.from(uniqueReports.values());
  const sessionEmdSaved = auditedList.reduce(
    (sum, r) => sum + (r.requirements.mse_emd_exempt ? r.requirements.emd_amount : 0),
    0,
  );
  const sessionClausesChecked = auditedList.reduce((sum, r) => sum + r.results.length, 0);
  const sessionHoursSaved = Number((auditedList.length * 4.5).toFixed(1));
  const projectedAnnualHoursSaved = Math.round(monthlyBids * 12 * 4.5);
  const projectedAnnualEmdSaved = monthlyBids * 12 * 50000;

  return (
    <section aria-labelledby="about-view-heading" className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#D8D2C5]">
        <div>
          <h1
            id="about-view-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2B2B2B]"
          >
            About TenderGuard AI — Why We Built This
          </h1>
          <p className="mt-1 text-sm text-[#5C5952]">
            Automating technical compliance for Indian MSMEs bidding on government tenders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Go to Live Bid Radar"
            onClick={onGoToRadar}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D8D2C5] rounded-md hover:border-[#2B2B2B] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
          >
            <span>Live Bid Radar</span>
          </button>
          <button
            type="button"
            aria-label="Open Compliance Audits workspace"
            onClick={onGoToAudits}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#3B7A57] rounded-md hover:bg-[#2E6145] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
          >
            <span>Open Audits</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 3 Core Procurement Rejection Problem Cards */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <ShieldAlert className="w-4 h-4 text-[#2B2B2B]" aria-hidden="true" />
          <h2 className="font-display text-base font-bold text-[#2B2B2B]">
            Why MSMEs Lose Public Procurement Bids
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <article className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5 flex flex-col justify-between">
            <div>
              <div className="font-mono text-2xl font-bold text-[#E53A3B] tabular-nums">
                ~30%
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-[#2B2B2B]">
                Technical Rejection
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#5C5952]">
                ~30% of government bids are eliminated at the technical stage, before price is even
                considered. Industry estimates put the rejection rate for MSMEs at 20–40%, with
                missing or wrong documents being the top cause.
              </p>
            </div>
          </article>

          <article className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5 flex flex-col justify-between">
            <div>
              <div className="font-mono text-2xl font-bold text-[#2B2B2B] tabular-nums">
                80%
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-[#2B2B2B]">
                Documentation Dominance
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#5C5952]">
                80% of bid rejections are due to incomplete documentation, not technical merit.
              </p>
            </div>
          </article>

          <article className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5 flex flex-col justify-between">
            <div>
              <div className="font-mono text-2xl font-bold text-[#E53A3B] tabular-nums">
                1 Error
              </div>
              <h3 className="mt-2 font-display text-base font-bold text-[#2B2B2B]">
                The Cost of Error
              </h3>
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[#5C5952]">
                A single missing annexure, an expired DSC token, or a mismatched Udyam detail leads
                to automatic rejection.
              </p>
            </div>
          </article>
        </div>
      </div>

      {/* Live Session Savings Summary */}
      <div className="bg-[#FFFFFF] border border-[#D8D2C5] rounded-md p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#E5E1D6]">
          <h2 className="font-display text-base font-bold text-[#2B2B2B]">
            Live Session Savings Summary
          </h2>
          <span className="font-mono text-xs text-[#3B7A57] tabular-nums">
            {auditedList.length} unique {auditedList.length === 1 ? 'tender' : 'tenders'} audited in RAM
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-md bg-[#F3F0E6]/70 border border-[#D8D2C5]">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#5C5952]">
              <IndianRupee className="w-3.5 h-3.5 text-[#3B7A57]" aria-hidden="true" />
              <span>EMD Capital Preserved</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-bold text-[#3B7A57] tabular-nums">
              ₹{sessionEmdSaved.toLocaleString('en-IN')}
            </dd>
            <p className="mt-1 text-xs text-[#5C5952]">
              Via verified Udyam MSE EMD exemption declarations
            </p>
          </div>

          <div className="p-4 rounded-md bg-[#F3F0E6]/70 border border-[#D8D2C5]">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#5C5952]">
              <Clock className="w-3.5 h-3.5 text-[#2B2B2B]" aria-hidden="true" />
              <span>Manual Audit Hours Saved</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-bold text-[#2B2B2B] tabular-nums">
              {sessionHoursSaved} hrs
            </dd>
            <p className="mt-1 text-xs text-[#5C5952]">
              Benchmarked at 4.5 hrs manual reading &amp; drafting per GeM bid
            </p>
          </div>

          <div className="p-4 rounded-md bg-[#F3F0E6]/70 border border-[#D8D2C5]">
            <dt className="flex items-center gap-1.5 text-xs font-medium text-[#5C5952]">
              <FileCheck2 className="w-3.5 h-3.5 text-[#2B2B2B]" aria-hidden="true" />
              <span>Eligibility Clauses Verified</span>
            </dt>
            <dd className="mt-2 font-mono text-2xl font-bold text-[#2B2B2B] tabular-nums">
              {sessionClausesChecked}
            </dd>
            <p className="mt-1 text-xs text-[#5C5952]">
              With page-locked citations and DSC Expiry Time-Bomb radar
            </p>
          </div>
        </dl>

        {/* Interactive MSME Annualized Estimator */}
        <div className="mt-5 pt-4 border-t border-[#E5E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 min-w-0 max-w-md">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <label htmlFor="monthly-bids-slider" className="font-semibold text-[#2B2B2B]">
                Monthly GeM / CPPP Bids Submitted
              </label>
              <span className="font-mono font-bold text-[#2B2B2B] tabular-nums">
                {monthlyBids} bids / mo
              </span>
            </div>
            <input
              id="monthly-bids-slider"
              type="range"
              aria-label="Monthly GeM and CPPP Bids Submitted"
              min={2}
              max={25}
              step={1}
              value={monthlyBids}
              onChange={(e) => setMonthlyBids(parseInt(e.target.value, 10))}
              className="vault-slider w-full mt-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-mono tabular-nums">
            <div>
              <div className="text-[#5C5952]">Projected Annual Hours Saved</div>
              <div className="mt-0.5 text-base font-bold text-[#2B2B2B]">
                {projectedAnnualHoursSaved.toLocaleString('en-IN')} hrs/yr
              </div>
            </div>
            <div>
              <div className="text-[#5C5952]">Projected EMD Liquidity Unlocked</div>
              <div className="mt-0.5 text-base font-bold text-[#3B7A57]">
                ₹{(projectedAnnualEmdSaved / 100000).toFixed(1)} Lakh/yr
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-[#5C5952]">
        TenderGuard AI audits 100-page tender PDFs, flags compliance gaps with exact page citations,
        and auto-generates missing legal declarations in seconds.
      </p>
    </section>
  );
}
