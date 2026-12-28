import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Flame, ShieldCheck, Wallet } from 'lucide-react';
import { formatCr } from '../engine/auctionEngine';
import { computeOffBooksSwapPreview, executeOffBooksSwap } from '../engine/careerDynastyEngine';
import { CareerDynastyState, Franchise } from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

interface DynastyTradeWindowPanelProps {
  dynasty: CareerDynastyState;
  franchises: Franchise[];
  userFranchiseId: string;
  devMode?: boolean;
  isPostSeason?: boolean;
  onExecuteTrade: (nextDynasty: CareerDynastyState, nextFranchises: Franchise[], summary: string) => void;
}

export const DynastyTradeWindowPanel: React.FC<DynastyTradeWindowPanelProps> = ({
  dynasty,
  franchises,
  userFranchiseId,
  devMode = false,
  isPostSeason = false,
  onExecuteTrade,
}) => {
  const userFranchise = franchises.find((f) => f.id === userFranchiseId) ?? franchises[0];
  const rivalFranchises = useMemo(
    () => franchises.filter((f) => f.id !== userFranchiseId && f.squad.length > 0),
    [franchises, userFranchiseId],
  );

  const [targetTeamId, setTargetTeamId] = useState<string>(rivalFranchises[0]?.id ?? '');
  const selectedRival =
    rivalFranchises.find((f) => f.id === targetTeamId) ?? rivalFranchises[0];

  const [targetPlayerId, setTargetPlayerId] = useState<string>(
    selectedRival?.squad[0]?.player.id ?? '',
  );
  const [outgoingPlayerId, setOutgoingPlayerId] = useState<string>('');
  const [cashPaidCr, setCashPaidCr] = useState<string>('2.0');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const resolvedTargetPlayerId =
    selectedRival?.squad.some((s) => s.player.id === targetPlayerId)
      ? targetPlayerId
      : selectedRival?.squad[0]?.player.id ?? '';

  const numericCash = Math.max(0, Number.parseFloat(cashPaidCr || '0') || 0);
  const surgeActive = Boolean(isPostSeason || dynasty.tradeWindowSurgeActive);

  const preview = useMemo(() => {
    if (!selectedRival || !resolvedTargetPlayerId) return null;
    return computeOffBooksSwapPreview({
      state: dynasty,
      franchises,
      userFranchiseId,
      targetFranchiseId: selectedRival.id,
      targetPlayerId: resolvedTargetPlayerId,
      outgoingPlayerId: outgoingPlayerId || undefined,
      treasuryCashPaidCr: numericCash,
      devMode,
    });
  }, [
    dynasty,
    franchises,
    userFranchiseId,
    selectedRival,
    resolvedTargetPlayerId,
    outgoingPlayerId,
    numericCash,
    devMode,
  ]);

  // Quick rival deal cards (expanded during post-season trade surge)
  const suggestedDeals = useMemo(() => {
    const deals: Array<{
      id: string;
      rivalId: string;
      rivalCode: string;
      playerName: string;
      playerId: string;
      role: string;
      ovr: number;
      askCashCr: number;
    }> = [];
    for (const r of rivalFranchises) {
      const sorted = [...r.squad].sort(
        (a, b) => (b.player.currentFranchiseOVR ?? b.player.ovr ?? 68) - (a.player.currentFranchiseOVR ?? a.player.ovr ?? 68),
      );
      const takeCount = surgeActive ? 2 : 1;
      for (const slot of sorted.slice(0, takeCount)) {
        const ovr = slot.player.currentFranchiseOVR ?? slot.player.ovr ?? 68;
        deals.push({
          id: `${r.id}_${slot.player.id}`,
          rivalId: r.id,
          rivalCode: r.shortCode,
          playerName: slot.player.name,
          playerId: slot.player.id,
          role: slot.player.role,
          ovr,
          askCashCr: Number(Math.max(1.5, Math.min(18, (ovr - 58) * 0.45 + 1.5)).toFixed(2)),
        });
      }
    }
    return deals.slice(0, surgeActive ? 6 : 3);
  }, [rivalFranchises, surgeActive]);

  const handleConfirmTrade = () => {
    if (!selectedRival || !resolvedTargetPlayerId) {
      setFeedback({ kind: 'err', text: 'Select a rival club and player first.' });
      return;
    }
    const res = executeOffBooksSwap({
      state: dynasty,
      franchises,
      userFranchiseId,
      targetFranchiseId: selectedRival.id,
      targetPlayerId: resolvedTargetPlayerId,
      outgoingPlayerId: outgoingPlayerId || undefined,
      treasuryCashPaidCr: numericCash,
      devMode,
    });
    if (!res.ok) {
      soundEngine.playButtonTouch();
      setFeedback({ kind: 'err', text: res.error ?? 'Trade rejected.' });
      return;
    }
    const acquiredName =
      selectedRival.squad.find((s) => s.player.id === resolvedTargetPlayerId)?.player.name ??
      'player';
    const summary = outgoingPlayerId
      ? `Swapped for ${acquiredName} + ₹${numericCash.toFixed(2)} Cr cash.`
      : `Signed ${acquiredName} for ₹${numericCash.toFixed(2)} Cr Treasury cash.`;
    soundEngine.playSoldHammer();
    setFeedback({ kind: 'ok', text: summary });
    setOutgoingPlayerId('');
    onExecuteTrade(res.state, res.franchises, summary);
  };

  return (
    <div className="space-y-3" data-trade-window-panel="true">
      {/* Header + 24/7 Window Status */}
      <div
        className={`rounded-xl border p-3 ${
          surgeActive
            ? 'border-[#F5B041]/55 bg-[#F5B041]/10'
            : 'border-white/10 bg-[#131A29]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ArrowLeftRight className="h-4 w-4 text-[#F5B041] shrink-0" />
              <span>24/7 Open Trade Window</span>
              {surgeActive && (
                <span className="inline-flex items-center gap-1 rounded border border-[#F5B041]/60 bg-[#F5B041]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#FDE68A]">
                  <Flame className="h-3 w-3" /> Post-Season Surge
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-300">
              {surgeActive
                ? 'Peak negotiation window open — expanded rival offers active. Player swaps and INR cash transfers allowed.'
                : 'Open all season. Execute player-for-player swaps and direct INR cash transfers with non-negative treasury checks.'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-3 py-1.5 text-xs font-bold tabular-nums text-[#BAE6FD]">
            <Wallet className="h-3.5 w-3.5 shrink-0" />
            <span>Treasury: ₹{dynasty.clubTreasuryCr.toFixed(2)} Cr</span>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
            feedback.kind === 'ok'
              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              : 'border-[#E85D3F]/60 bg-[#E85D3F]/15 text-[#FECACA]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Hot Trade Desk Shortcuts */}
      {suggestedDeals.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-400">
            {surgeActive ? 'Expanded Post-Season Market' : 'Active League Targets'} · Tap to pre-fill
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {suggestedDeals.map((deal) => (
              <button
                key={deal.id}
                type="button"
                onClick={() => {
                  soundEngine.playButtonTouch();
                  setTargetTeamId(deal.rivalId);
                  setTargetPlayerId(deal.playerId);
                  setCashPaidCr(deal.askCashCr.toFixed(2));
                  setFeedback(null);
                }}
                className="flex min-h-[48px] items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#131A29] px-3 py-2 text-left transition-colors hover:border-[#F5B041]/55"
              >
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{deal.playerName}</div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {deal.rivalCode} · {deal.role} · OVR {deal.ovr}
                  </div>
                </div>
                <span className="shrink-0 text-xs font-bold tabular-nums text-[#F5B041]">
                  ₹{deal.askCashCr.toFixed(1)} Cr
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Trade Composer */}
      <div className="rounded-xl border border-white/10 bg-[#131A29] p-3 space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Rival Franchise</span>
            <select
              value={selectedRival?.id ?? ''}
              onChange={(e) => {
                setTargetTeamId(e.target.value);
                setTargetPlayerId('');
                setFeedback(null);
              }}
              className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0D111C] px-3 text-xs font-semibold text-white outline-none focus:border-[#F5B041]"
            >
              {rivalFranchises.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.shortCode}) · {f.squad.length} players
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">Incoming Player</span>
            <select
              value={resolvedTargetPlayerId}
              onChange={(e) => {
                setTargetPlayerId(e.target.value);
                setFeedback(null);
              }}
              className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0D111C] px-3 text-xs font-semibold text-white outline-none focus:border-[#F5B041]"
            >
              {(selectedRival?.squad ?? []).map((s) => (
                <option key={s.player.id} value={s.player.id}>
                  {s.player.name} ({s.player.role} · OVR {s.player.currentFranchiseOVR ?? s.player.ovr ?? 70}) · {formatCr(s.boughtPriceCr)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">
              Outgoing Player (Optional Swap)
            </span>
            <select
              value={outgoingPlayerId}
              onChange={(e) => {
                setOutgoingPlayerId(e.target.value);
                setFeedback(null);
              }}
              className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0D111C] px-3 text-xs font-semibold text-white outline-none focus:border-[#F5B041]"
            >
              <option value="">None (Cash-Only Transfer)</option>
              {(userFranchise?.squad ?? []).map((s) => (
                <option key={s.player.id} value={s.player.id}>
                  {s.player.name} ({s.player.role} · OVR {s.player.currentFranchiseOVR ?? s.player.ovr ?? 70})
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[11px] font-semibold text-slate-300">
              INR Cash Transfer (Cr)
            </span>
            <input
              type="number"
              min="0"
              step="0.5"
              value={cashPaidCr}
              onChange={(e) => {
                setCashPaidCr(e.target.value);
                setFeedback(null);
              }}
              className="min-h-[44px] w-full rounded-lg border border-white/15 bg-[#0D111C] px-3 text-xs font-bold tabular-nums text-white outline-none focus:border-[#F5B041]"
              placeholder="0.0"
            />
          </label>
        </div>

        {/* Cap & Solvency Preview */}
        {preview && (
          <div className="rounded-lg border border-white/10 bg-[#0D111C] px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
              <span className="text-slate-300">
                Treasury After:{' '}
                <strong className={preview.treasurySolvent ? 'text-emerald-300' : 'text-[#E85D3F]'}>
                  ₹{preview.netTreasuryAfterCr.toFixed(2)} Cr
                </strong>
              </span>
              <span className="text-slate-300">
                Overseas: <strong>{preview.userOverseasAfter}/4</strong>
              </span>
              <span className="text-slate-300">
                Mode: <strong>{preview.isCombinedSwap ? 'Swap + Cash' : 'Cash Transfer'}</strong>
              </span>
            </div>
            {!preview.valid && preview.error && (
              <p className="mt-1.5 text-[11px] font-semibold text-[#FCA5A5]">{preview.error}</p>
            )}
          </div>
        )}

        <button
          type="button"
          data-execute-dynasty-trade="true"
          disabled={!preview?.valid}
          onClick={handleConfirmTrade}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#F5B041] px-4 text-sm font-extrabold text-[#0B0D14] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ShieldCheck className="h-4 w-4" />
          <span>
            {outgoingPlayerId ? 'Confirm Swap + INR Transfer' : 'Confirm INR Cash Transfer'}
          </span>
        </button>
      </div>
    </div>
  );
};
