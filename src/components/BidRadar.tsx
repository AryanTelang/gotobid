import { ArrowRight, CheckCircle2, RefreshCw } from 'lucide-react';
import type { BidSummary } from '../types/tender';

interface BidRadarProps {
  bids: BidSummary[];
  activeBidId: string | null;
  auditingBidId: string | null;
  isScanning: boolean;
  onScanBids: () => void;
  onAuditBid: (bidId: string) => void;
}

/**
 * Renders the default Live Bid Radar feed of matched GeM tenders with
 * quantitative thresholds, closing deadlines, and one-click audit triggers.
 */
export function BidRadar({
  bids,
  activeBidId,
  auditingBidId,
  isScanning,
  onScanBids,
  onAuditBid,
}: BidRadarProps) {
  return (
    <section id="bid-radar" aria-labelledby="bid-radar-heading" className="flex flex-col min-w-0">
      {/* Section Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#D1D1D1]">
        <div>
          <h1
            id="bid-radar-heading"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2B2B2B]"
          >
            Live Bid Radar
          </h1>
          <p className="mt-1 text-sm text-[#5C5952]">
            {bids.length} active GeM tenders matched to NIC 27101 solar &amp; electrical supply.
          </p>
        </div>

        <button
          type="button"
          onClick={onScanBids}
          disabled={isScanning}
          aria-label="Scan GeM portal for newly matched solar and electrical tenders"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#2B2B2B] bg-[#FFFFFF] border border-[#D1D1D1] rounded-md hover:border-[#2B2B2B] hover:bg-[#F3F0E6]/40 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#3B7A57] ${isScanning ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isScanning ? 'Scanning GeM...' : 'Scan for New Bids'}</span>
        </button>
      </div>

      {/* Vertical Stack of Rectangular White Cards */}
      <div className="mt-5 space-y-4">
        {bids.map((bid) => {
          const isSelected = activeBidId === bid.id;
          const isAuditingThis = auditingBidId === bid.id;

          return (
            <article
              key={bid.id}
              data-testid={`bid-card-${bid.id}`}
              className={`bg-[#FFFFFF] rounded-md p-5 transition-colors ${
                isSelected
                  ? 'border-2 border-[#3B7A57]'
                  : 'border border-[#D1D1D1] hover:border-[#9E9B92]'
              }`}
            >
              {/* Top Metadata Line (Unboxed, Zero-Pill) */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2 text-[#5C5952]">
                  <span className="font-mono font-medium text-[#2B2B2B]">{bid.id}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-[#2B2B2B]">{bid.buyer}</span>
                  {bid.msme_reserved && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#3B7A57]">MSME Reserved</span>
                    </>
                  )}
                </div>

                {/* Urgent Deadline in Beni Vermillion Red (#E53A3B) */}
                <span className="font-mono font-semibold text-[#E53A3B] tabular-nums whitespace-nowrap">
                  Closes in {bid.closes_in_days} {bid.closes_in_days === 1 ? 'day' : 'days'}
                </span>
              </div>

              {/* Bid Title */}
              <h2 className="mt-2.5 font-display text-base sm:text-lg font-semibold leading-snug text-[#2B2B2B]">
                {bid.title}
              </h2>

              {/* Quiet Unboxed Tag Line */}
              <p className="mt-1.5 text-xs text-[#5C5952]">
                {bid.department}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {bid.tags.join(' · ')}
              </p>

              {/* Key Quantitative Grid (Tabular Figures) + Action */}
              <div className="mt-4 pt-4 border-t border-[#E5E1D6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-2 text-xs">
                  <div>
                    <dt className="text-[#5C5952]">Est. Value</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-[#2B2B2B] tabular-nums">
                      {bid.value}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C5952]">Min Turnover</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-[#2B2B2B] tabular-nums">
                      ₹{bid.min_turnover_cr.toFixed(1)} Cr
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C5952]">EMD Status</dt>
                    <dd className="mt-0.5 font-medium text-sm text-[#3B7A57]">
                      {bid.emd_label}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#5C5952]">Profile Match</dt>
                    <dd className="mt-0.5 font-mono text-sm font-semibold text-[#3B7A57] tabular-nums">
                      {bid.match_percentage}%
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => onAuditBid(bid.id)}
                  disabled={isAuditingThis}
                  aria-label={`Audit This Bid: ${bid.title}`}
                  className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md text-sm font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1 ${
                    isSelected
                      ? 'bg-[#3B7A57] text-white hover:bg-[#2E6145]'
                      : 'bg-[#2B2B2B] text-white hover:bg-[#3B7A57]'
                  } disabled:opacity-60`}
                >
                  {isAuditingThis ? (
                    <span>Auditing...</span>
                  ) : isSelected ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      <span>Active Audit</span>
                    </>
                  ) : (
                    <>
                      <span>Audit This Bid</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
