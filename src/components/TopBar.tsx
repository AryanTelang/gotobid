import { ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import type { VaultData } from '../types/tender';

const DIRECTOR_AVATAR_URL = '/src/assets/images/avatar_msme_director_1796709348740.jpg';

interface TopBarProps {
  vault: VaultData | null;
  activeSimulatorCount: number;
  activeLeftTab: 'radar' | 'history';
  onSelectLeftTab: (tab: 'radar' | 'history') => void;
  onOpenVault: () => void;
}

export function TopBar({
  vault,
  activeSimulatorCount,
  activeLeftTab,
  onSelectLeftTab,
  onOpenVault,
}: TopBarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#D1D1D1]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Clean single-line brand lockup */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectLeftTab('radar');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          className="flex items-center gap-2.5 text-[#2B2B2B] whitespace-nowrap shrink-0"
        >
          <span className="w-8 h-8 rounded-md bg-[#3B7A57] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#2B2B2B]">
            TenderGuard AI
          </span>
        </a>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav
          aria-label="Workspace overview"
          className="hidden md:flex items-center gap-6 text-sm text-[#5C5952]"
        >
          <button
            type="button"
            onClick={() => onSelectLeftTab('radar')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeLeftTab === 'radar'
                ? 'font-semibold text-[#2B2B2B] underline decoration-[#3B7A57] decoration-2 underline-offset-6'
                : 'hover:text-[#2B2B2B]'
            }`}
          >
            Live Bid Radar
          </button>
          <button
            type="button"
            onClick={() => onSelectLeftTab('history')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeLeftTab === 'history'
                ? 'font-semibold text-[#2B2B2B] underline decoration-[#3B7A57] decoration-2 underline-offset-6'
                : 'hover:text-[#2B2B2B]'
            }`}
          >
            Audit History
          </button>
          <a
            href="#compliance-audit"
            className="hover:text-[#2B2B2B] transition-colors whitespace-nowrap shrink-0"
          >
            Compliance Audit
          </a>
          <button
            type="button"
            onClick={onOpenVault}
            className="hover:text-[#2B2B2B] transition-colors whitespace-nowrap shrink-0"
          >
            MSME Vault
          </button>
        </nav>

        {/* Zone 3: Verified Profile Avatar with thick 2px Pine Green (#3B7A57) border */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenVault}
            aria-label="Open MSME Vault and Simulator Drawer"
            className="group flex items-center gap-3 py-1.5 pl-3 pr-1.5 rounded-lg border border-transparent hover:border-[#D1D1D1] hover:bg-[#F3F0E6]/60 transition-colors whitespace-nowrap shrink-0"
          >
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <span className="text-xs font-semibold text-[#2B2B2B]">
                {vault?.company_name ?? 'Suryodaya Solar & Electricals'}
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#3B7A57]">
                {activeSimulatorCount > 0
                  ? `Vault · ${activeSimulatorCount} Sim Active`
                  : 'Verified MSME Vault'}
              </span>
            </div>
            <div className="relative shrink-0">
              {!imgFailed ? (
                <img
                  src={DIRECTOR_AVATAR_URL}
                  alt="Verified MSME Director Profile"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-10 h-10 rounded-full object-cover border-2 border-[#3B7A57] bg-[#F3F0E6]"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="w-10 h-10 rounded-full border-2 border-[#3B7A57] bg-[#F3F0E6] text-[#3B7A57] font-display font-bold text-sm flex items-center justify-center"
                >
                  SS
                </div>
              )}
              <span className="sr-only">Verified profile</span>
            </div>
            <SlidersHorizontal
              className="w-4 h-4 text-[#5C5952] group-hover:text-[#2B2B2B] sm:hidden"
              aria-hidden="true"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
