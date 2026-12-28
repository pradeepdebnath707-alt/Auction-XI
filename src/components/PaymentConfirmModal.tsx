import React from 'react';
import { AlertTriangle, CheckCircle2, Wallet, X } from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import { soundEngine } from '../utils/soundEngine';

export interface PaymentConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  costCr: number;
  currentTreasuryCr: number;
  devMode?: boolean;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const PaymentConfirmModal: React.FC<PaymentConfirmModalProps> = ({
  open,
  title,
  description,
  costCr,
  currentTreasuryCr,
  devMode = false,
  confirmLabel = 'Confirm & Pay',
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const effectiveCost = devMode ? 0 : Math.max(0, costCr);
  const afterBalance = devMode ? currentTreasuryCr : Number((currentTreasuryCr - effectiveCost).toFixed(2));
  const canAfford = devMode || afterBalance >= 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Confirm payment for ${title}`}
      data-payment-confirm-modal="true"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[#F5B041]/55 bg-[#141418] p-4 sm:p-5 shadow-[0_24px_64px_rgba(0,0,0,0.9)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#F5B041]">
              Club Treasury Payment
            </p>
            <h3 className="font-display text-lg font-extrabold text-[#F8F6F0] leading-tight">
              {title}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Cancel payment"
            onClick={() => {
              soundEngine.playButtonTouch();
              onCancel();
            }}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#2B2B33] bg-[#1E1E24] text-[#A3A097] hover:text-[#F8F6F0]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#A3A097]">{description}</p>

        <div className="rounded-xl border border-[#2B2B33] bg-[#0B0B0D] p-3 space-y-2 text-xs font-mono-num tabular-nums">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[#A3A097]">
              <Wallet className="h-3.5 w-3.5 text-[#22C55E]" />
              <span>Current Treasury</span>
            </span>
            <span className="font-bold text-[#F8F6F0]">
              {devMode ? 'Unlimited (DEV)' : formatCr(currentTreasuryCr)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#2B2B33] pt-2">
            <span className="text-[#A3A097]">Exact INR Cost</span>
            <span className="font-extrabold text-[#F5B041]">
              {devMode ? '₹0.00 Cr (DEV)' : formatCr(effectiveCost)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#2B2B33] pt-2">
            <span className="text-[#A3A097]">Balance After</span>
            <span className={`font-extrabold ${canAfford ? 'text-[#22C55E]' : 'text-[#E85D3F]'}`}>
              {devMode ? 'Unlimited (DEV)' : formatCr(afterBalance)}
            </span>
          </div>
        </div>

        {!canAfford && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-[#E85D3F]/50 bg-[#2A130F] px-3 py-2 text-xs text-[#F8F6F0]"
          >
            <AlertTriangle className="h-4 w-4 text-[#E85D3F] shrink-0 mt-0.5" />
            <span>
              Insufficient Club Treasury. Club Treasury balance cannot go negative.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            data-payment-cancel="true"
            onClick={() => {
              soundEngine.playButtonTouch();
              onCancel();
            }}
            className="min-h-[48px] rounded-xl border border-[#2B2B33] bg-[#1E1E24] px-3 py-2 text-xs font-bold text-[#F8F6F0] hover:border-[#A3A097]/50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canAfford}
            data-payment-confirm="true"
            onClick={() => {
              if (!canAfford) return;
              soundEngine.playButtonTouch();
              onConfirm();
            }}
            className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
              canAfford
                ? 'gold-metallic-btn neu-press text-[#0B0B0D]'
                : 'cursor-not-allowed border border-[#2B2B33] bg-[#1E1E24] text-[#A3A097]/50'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
