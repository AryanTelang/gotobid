import { ShieldCheck, Upload } from 'lucide-react';
import { useState } from 'react';
import type { NavView, VaultData } from '../types/tender';

const DIRECTOR_AVATAR_URL = '/src/assets/images/avatar_msme_director_1796709348740.jpg';

interface TopBarProps {
  vault: VaultData | null;
  activeView: NavView;
  activeSimulatorCount: number;
  onSelectView: (view: NavView) => void;
  onOpenUpload: () => void;
  onOpenVault: () => void;
}

const NAV_ITEMS: Array<{ id: NavView; label: string }> = [
  { id: 'radar', label: 'Live Bid Radar' },
  { id: 'audits', label: 'Audits' },
  { id: 'about', label: 'About' },
];

/**
 * Sticky top navigation bar featuring the TenderGuard AI brand, 3 primary workspace
 * views (Live Bid Radar, Audits, About), Upload PDF trigger, and verified MSME profile avatar.
 */
export function TopBar({
  vault,
  activeView,
  activeSimulatorCount,
  onSelectView,
  onOpenUpload,
  onOpenVault,
}: TopBarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const verifiedTooltipLabel = vault
    ? `${vault.company_name.split('&')[0].trim()} (Verified)`
    : 'Suryodaya Solar (Verified)';

  return (
    <header className="sticky top-0 z-30 bg-[#F3F0E6]/95 backdrop-blur-xs border-b border-[#D8D2C5] text-[#2B2B2B]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Left: Shield icon + TenderGuard AI logo text */}
        <a
          href="#top"
          aria-label="TenderGuard AI — Return to Live Bid Radar"
          onClick={(e) => {
            e.preventDefault();
            onSelectView('radar');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 text-[#2B2B2B] whitespace-nowrap shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F0E6]"
        >
          <span className="w-8 h-8 rounded-md bg-[#2B2B2B] text-[#F3F0E6] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#2B2B2B]">
            TenderGuard AI
          </span>
        </a>

        {/* Center: Clickable Text Links (NO pill buttons) */}
        <nav
          aria-label="Primary workspace navigation"
          className="hidden md:flex items-center gap-7 text-sm"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`py-1 rounded transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F0E6] ${
                  isActive
                    ? 'font-semibold text-[#2B2B2B] underline decoration-[#2B2B2B] decoration-2 underline-offset-8'
                    : 'font-medium text-[#6E6A63] hover:text-[#2B2B2B]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right: Subtle Upload PDF trigger + Verified Profile Avatar with green border & hover tooltip */}
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <button
            type="button"
            onClick={onOpenUpload}
            aria-label="Upload Tender PDF"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs sm:text-sm font-medium text-[#5C5952] hover:text-[#2B2B2B] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F0E6]"
          >
            <Upload className="w-4 h-4 text-[#2B2B2B]" aria-hidden="true" />
            <span>Upload PDF</span>
          </button>

          <div className="relative group">
            <button
              type="button"
              onClick={onOpenVault}
              title="Suryodaya Solar (Verified)"
              aria-label="Suryodaya Solar (Verified) — Open MSME Vault Drawer"
              className="relative flex items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F3F0E6]"
            >
              {!imgFailed ? (
                <img
                  src={DIRECTOR_AVATAR_URL}
                  alt="Suryodaya Solar (Verified)"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#3B7A57] bg-[#FFFFFF]"
                />
              ) : (
                <span className="w-9 h-9 rounded-full border-2 border-[#3B7A57] bg-[#FFFFFF] text-[#2B2B2B] font-mono font-bold text-xs flex items-center justify-center">
                  SS
                </span>
              )}
              {activeSimulatorCount > 0 && (
                <span
                  aria-label={`${activeSimulatorCount} simulator overrides active`}
                  className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#E53A3B] text-white font-mono text-[9px] font-bold flex items-center justify-center"
                >
                  {activeSimulatorCount}
                </span>
              )}
            </button>

            {/* Hover Tooltip */}
            <div
              role="tooltip"
              className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-150 absolute right-0 top-full mt-2 px-2.5 py-1 rounded bg-[#2B2B2B] text-[#F3F0E6] text-xs font-medium whitespace-nowrap shadow-md z-40"
            >
              {verifiedTooltipLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Compact Mobile Navigation Row (< md) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="md:hidden border-t border-[#D8D2C5] px-4 overflow-x-auto"
      >
        <div className="flex items-center justify-between gap-4 py-2 text-xs">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectView(item.id)}
                className={`py-0.5 rounded whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-1 ${
                  isActive
                    ? 'font-semibold text-[#2B2B2B] underline decoration-[#2B2B2B] decoration-2 underline-offset-4'
                    : 'font-medium text-[#6E6A63]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
