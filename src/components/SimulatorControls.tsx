import { RotateCcw } from 'lucide-react';
import type { SimulatorParams } from '../types/tender';

interface SimulatorToggleRowProps {
  id: string;
  label: string;
  description: string;
  checked: boolean;
  onToggle: (checked: boolean) => void;
}

function SimulatorToggleRow({
  id,
  label,
  description,
  checked,
  onToggle,
}: SimulatorToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-[#E5E1D6] last:border-b-0">
      <div className="min-w-0">
        <label htmlFor={id} className="block text-sm font-medium text-[#2B2B2B] cursor-pointer">
          {label}
        </label>
        <p className="mt-0.5 text-xs text-[#5C5952]">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onToggle(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57] focus-visible:ring-offset-2 ${
          checked ? 'bg-[#E53A3B]' : 'bg-[#D1D1D1]'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

interface SimulatorControlsProps {
  simulator: SimulatorParams;
  defaultTurnoverCr: number;
  onChangeSimulator: (next: SimulatorParams) => void;
  onResetSimulator: () => void;
}

/**
 * Interactive Judges Mode simulator panel inside the MSME Vault drawer,
 * exposing the live Annual Turnover slider and 4 compliance edge-case switches.
 */
export function SimulatorControls({
  simulator,
  defaultTurnoverCr,
  onChangeSimulator,
  onResetSimulator,
}: SimulatorControlsProps) {
  const isModified =
    simulator.simulated_turnover !== defaultTurnoverCr ||
    simulator.simulate_missing_bis ||
    simulator.simulate_expired_dsc ||
    simulator.simulate_missing_maf ||
    simulator.simulate_cc_instead_of_crac;

  return (
    <>
      {/* Annual Turnover Slider */}
      <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
        <div className="flex items-baseline justify-between gap-2">
          <label
            htmlFor="turnover-slider"
            className="font-display text-sm font-semibold text-[#2B2B2B]"
          >
            Annual Turnover (₹ Crores)
          </label>
          <span className="font-mono text-base font-bold text-[#3B7A57] tabular-nums">
            ₹{simulator.simulated_turnover.toFixed(1)} Cr
          </span>
        </div>
        <p className="mt-1 text-xs text-[#5C5952]">
          Adjust to test turnover eligibility thresholds live against the active tender.
        </p>
        <input
          id="turnover-slider"
          type="range"
          aria-label="Simulated Annual Turnover in INR Crores"
          min={0.5}
          max={10.0}
          step={0.5}
          value={simulator.simulated_turnover}
          onChange={(e) =>
            onChangeSimulator({
              ...simulator,
              simulated_turnover: parseFloat(e.target.value),
            })
          }
          className="vault-slider w-full mt-4 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
        />
        <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[#5C5952] tabular-nums">
          <span>₹0.5 Cr</span>
          <span>Default ₹3.5 Cr</span>
          <span>₹10.0 Cr</span>
        </div>
      </div>

      {/* Simulator Controls (Judges Mode) */}
      <div className="bg-[#FFFFFF] border border-[#D1D1D1] rounded-md p-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E1D6]">
          <div>
            <h3 className="font-display text-sm font-semibold text-[#2B2B2B]">
              Simulator Controls (Judges Mode)
            </h3>
            <p className="text-xs text-[#5C5952]">
              Toggle edge-case failures to re-evaluate the active scorecard live.
            </p>
          </div>
          {isModified && (
            <button
              type="button"
              aria-label="Reset simulator controls to default MSME Vault values"
              onClick={onResetSimulator}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#3B7A57] hover:underline whitespace-nowrap shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="mt-1">
          <SimulatorToggleRow
            id="sim-missing-bis"
            label="Simulate Missing BIS Cert"
            description="Removes IS-14286 BIS certificate from Vault check."
            checked={simulator.simulate_missing_bis}
            onToggle={(checked) =>
              onChangeSimulator({ ...simulator, simulate_missing_bis: checked })
            }
          />
          <SimulatorToggleRow
            id="sim-expired-dsc"
            label="Simulate Expired DSC Time-Bomb"
            description="Marks Class-3 DSC token as expired (0 days left vs tender validity)."
            checked={simulator.simulate_expired_dsc}
            onToggle={(checked) =>
              onChangeSimulator({ ...simulator, simulate_expired_dsc: checked })
            }
          />
          <SimulatorToggleRow
            id="sim-missing-maf"
            label="Simulate Missing OEM MAF"
            description="Triggers Orange External Action & OEM request email draft."
            checked={simulator.simulate_missing_maf}
            onToggle={(checked) =>
              onChangeSimulator({ ...simulator, simulate_missing_maf: checked })
            }
          />
          <SimulatorToggleRow
            id="sim-cc-crac"
            label="Simulate CC instead of CRAC"
            description="Tests rejection when tender mandates GeM CRAC proof."
            checked={simulator.simulate_cc_instead_of_crac}
            onToggle={(checked) =>
              onChangeSimulator({ ...simulator, simulate_cc_instead_of_crac: checked })
            }
          />
        </div>
      </div>
    </>
  );
}
