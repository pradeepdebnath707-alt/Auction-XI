import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { soundEngine } from '../utils/soundEngine';

export const DISCLAIMER_STORAGE_KEY = 'hasSeenDisclaimer_v12';

export function hasSeenEngineDisclaimer(
  storage: Pick<Storage, 'getItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): boolean {
  if (!storage) return true;
  try {
    return storage.getItem(DISCLAIMER_STORAGE_KEY) === 'true';
  } catch {
    return true;
  }
}

export function markEngineDisclaimerSeen(
  storage: Pick<Storage, 'setItem'> | null =
    typeof window !== 'undefined' ? window.localStorage : null,
): void {
  if (!storage) return;
  try {
    storage.setItem(DISCLAIMER_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage quota errors
  }
}

export interface EngineDisclaimerModalProps {
  onDismiss?: () => void;
}

export const EngineDisclaimerModal: React.FC<EngineDisclaimerModalProps> = ({
  onDismiss,
}) => {
  const [visible, setVisible] = useState<boolean>(
    () => !hasSeenEngineDisclaimer(),
  );

  useEffect(() => {
    setVisible(!hasSeenEngineDisclaimer());
  }, []);

  if (!visible) return null;

  const handleAccept = () => {
    soundEngine.playButtonTouch();
    markEngineDisclaimerSeen();
    setVisible(false);
    onDismiss?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Engine and Ratings Disclaimer"
      data-disclaimer-modal="true"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#040611]/90 backdrop-blur-md p-4"
    >
      <div className="neu-card-highlight w-full max-w-lg rounded-2xl border border-[#F5B82E]/55 bg-[#0A1124]/98 p-5 sm:p-6 shadow-[0_24px_64px_rgba(2,4,14,0.92),0_0_40px_rgba(245,184,46,0.18)] space-y-4">
        <div className="flex items-center gap-3 border-b border-blue-400/20 pb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#F5B82E]/50 bg-[#F5B82E]/15 text-[#FDE047]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-widest text-[#00E5FF]">
              Engine &amp; Ratings Disclaimer
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-white leading-tight">
              Data &amp; Simulation Transparency
            </h2>
          </div>
        </div>

        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-200">
          All player ratings (<strong className="text-[#FDE047]">OVR</strong>), ranks, and era stats in{' '}
          <strong className="text-white">My Auction Squad</strong> are carefully researched and modeled on
          real-world career performance, peak-year output, and role-specific metrics (runs, strike rate,
          wickets, economy, and phase impact). Match outcomes are computed deterministically by our balanced
          physics and probability engine based strictly on these attributes, pitch conditions, and your
          tactical decisions—ensuring fair, consistent, and glitch-free gameplay across every mode.
        </p>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            data-disclaimer-accept="true"
            onClick={handleAccept}
            className="gold-metallic-btn neu-press w-full sm:w-auto min-h-[42px] rounded-xl px-6 py-2 font-display text-sm sm:text-base font-extrabold uppercase tracking-wider shadow-[0_0_24px_rgba(245,184,46,0.42)]"
          >
            I UNDERSTAND • ENTER GAME
          </button>
        </div>
      </div>
    </div>
  );
};
