import React, { useState } from 'react';
import {
  Database,
  Download,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { SaveSlotRecord } from '../engine/types';
import { useSaveSystem } from '../utils/SaveSlotsContext';
import { soundEngine } from '../utils/soundEngine';

function formatSavedTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Saved';
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved';
  }
}

export const SaveSlotsModal: React.FC = () => {
  const {
    slots,
    canSaveCurrentGame,
    saveLoadModalOpen,
    saveLoadMode,
    openSaveLoadModal,
    closeSaveLoadModal,
    saveToSlot,
    loadFromSlot,
    deleteSlot,
  } = useSaveSystem();

  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<number | null>(
    null,
  );
  const [confirmOverwriteSlot, setConfirmOverwriteSlot] = useState<
    number | null
  >(null);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  if (!saveLoadModalOpen) return null;

  const activeSlotsCount = slots.filter(Boolean).length;

  const handleSave = (
    slotNumber: 1 | 2 | 3 | 4 | 5 | 6,
    existing: SaveSlotRecord | null,
  ) => {
    if (!canSaveCurrentGame) return;
    if (existing && confirmOverwriteSlot !== slotNumber) {
      soundEngine.playButtonTouch();
      setConfirmOverwriteSlot(slotNumber);
      setConfirmDeleteSlot(null);
      return;
    }
    soundEngine.playSoldHammer();
    saveToSlot(slotNumber);
    setConfirmOverwriteSlot(null);
    setConfirmDeleteSlot(null);
    setStatusFeedback(`Saved progress to Slot ${slotNumber}.`);
  };

  const handleLoad = (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
    soundEngine.playScreenSlide();
    setConfirmOverwriteSlot(null);
    setConfirmDeleteSlot(null);
    setStatusFeedback(null);
    loadFromSlot(slotNumber);
  };

  const handleDelete = (slotNumber: 1 | 2 | 3 | 4 | 5 | 6) => {
    if (confirmDeleteSlot !== slotNumber) {
      soundEngine.playButtonTouch();
      setConfirmDeleteSlot(slotNumber);
      setConfirmOverwriteSlot(null);
      return;
    }
    soundEngine.playButtonTouch();
    deleteSlot(slotNumber);
    setConfirmDeleteSlot(null);
    setStatusFeedback(`Cleared Slot ${slotNumber}.`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Data Save and Load"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-5"
    >
      <div className="neu-card-highlight flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden">
        <header className="shrink-0 flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="neu-inset flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#00E5FF]">
              <Database className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-white truncate">
                Data · Save &amp; Load
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                6 Persistent Local Slots ({activeSlotsCount}/6 Used)
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Save and Load"
            onClick={() => {
              soundEngine.playButtonTouch();
              setConfirmDeleteSlot(null);
              setConfirmOverwriteSlot(null);
              setStatusFeedback(null);
              closeSaveLoadModal();
            }}
            className="neu-inset neu-press inline-flex h-9 w-9 shrink-0 items-center justify-center text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Mode Hint / Feedback Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] bg-[#090D1A]/60 px-4 py-2 text-[11px] sm:px-6">
          <div className="flex items-center gap-1.5">
            {canSaveCurrentGame && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    openSaveLoadModal('SAVE');
                  }}
                  className={`rounded-lg px-2.5 py-1 font-extrabold transition-colors ${
                    saveLoadMode === 'SAVE'
                      ? 'bg-[#F5B82E] text-[#090D1A]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Save Mode
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playButtonTouch();
                    openSaveLoadModal('LOAD');
                  }}
                  className={`rounded-lg px-2.5 py-1 font-extrabold transition-colors ${
                    saveLoadMode === 'LOAD'
                      ? 'bg-[#00E5FF] text-[#090D1A]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Load Mode
                </button>
              </>
            )}
            {!canSaveCurrentGame && (
              <span className="text-slate-400">
                Start an auction or career to save into a slot, or load any saved season below.
              </span>
            )}
          </div>
          {statusFeedback && (
            <span className="font-bold text-emerald-300">{statusFeedback}</span>
          )}
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto neu-scroll p-3.5 sm:p-5 space-y-2.5">
          {slots.map((slot, idx) => {
            const slotNumber = (idx + 1) as 1 | 2 | 3 | 4 | 5 | 6;
            const isOverwritePending = confirmOverwriteSlot === slotNumber;
            const isDeletePending = confirmDeleteSlot === slotNumber;

            return (
              <div
                key={slotNumber}
                data-save-slot-card={slotNumber}
                className={`rounded-xl border p-3 transition-all ${
                  slot
                    ? 'border-white/12 bg-[#0D1322]/90'
                    : 'border-dashed border-white/15 bg-[#090D1A]/50'
                }`}
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display text-xs sm:text-sm font-extrabold text-white shadow-md"
                      style={{
                        backgroundColor: slot
                          ? slot.franchiseAccentHex
                          : '#12192E',
                        border: slot
                          ? '1.5px solid rgba(255,255,255,0.35)'
                          : '1px solid rgba(255,255,255,0.1)',
                      }}
                    >
                      {slot ? slot.franchiseShortCode : `S${slotNumber}`}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-num tabular-nums text-[10px] font-extrabold uppercase tracking-wider text-[#00E5FF]">
                          Slot {slotNumber}
                        </span>
                        {slot ? (
                          <span className="truncate text-sm font-extrabold text-white">
                            {slot.franchiseName}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500">
                            Empty Save Slot
                          </span>
                        )}
                        {slot?.isCareerDynasty && (
                          <span className="rounded border border-[#F5B041]/55 bg-[#F5B041]/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#F5B041]">
                            Dynasty
                          </span>
                        )}
                        {slot?.devModeUsed && (
                          <span
                            title="Developer Mode debug currency was used on this save"
                            className="rounded border border-[#E85D3F]/55 bg-[#E85D3F]/15 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-[#E85D3F]"
                          >
                            Dev
                          </span>
                        )}
                      </div>

                      {slot ? (
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-300 tabular-nums">
                          <span className="font-semibold text-[#F5B041]">
                            {slot.isCareerDynasty ? 'Career Dynasty' : slot.gameModeLabel}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="font-mono-num tabular-nums">
                            Yr {slot.currentYear}/{slot.maxYears}
                          </span>
                          {slot.isCareerDynasty && slot.clubTreasuryCr !== undefined && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="font-mono-num tabular-nums text-[#22C55E] font-semibold">
                                Treasury ₹{slot.clubTreasuryCr.toFixed(0)} Cr
                              </span>
                            </>
                          )}
                          <span className="text-slate-600">·</span>
                          <span className="truncate max-w-[140px]">
                            {slot.phaseLabel}
                          </span>
                          <span className="text-slate-600">·</span>
                          <span className="font-mono-num tabular-nums text-[10px] text-slate-400">
                            {formatSavedTimestamp(slot.savedAtIso)}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {canSaveCurrentGame
                            ? 'Available to store your current session.'
                            : 'No saved data in this slot.'}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Slot Actions */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {canSaveCurrentGame && (
                      <button
                        type="button"
                        onClick={() => handleSave(slotNumber, slot)}
                        className={`neu-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-extrabold whitespace-nowrap ${
                          isOverwritePending
                            ? 'bg-amber-500 text-[#090D1A]'
                            : slot
                              ? 'border border-[#F5B82E]/50 bg-[#F5B82E]/15 text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]'
                              : 'gold-metallic-btn'
                        }`}
                      >
                        <Save className="h-3.5 w-3.5 shrink-0" />
                        <span>
                          {isOverwritePending
                            ? 'Confirm Overwrite'
                            : slot
                              ? 'Overwrite'
                              : 'Save Here'}
                        </span>
                      </button>
                    )}

                    {slot && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleLoad(slotNumber)}
                          className="neu-press inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#00E5FF] px-3 py-1.5 text-xs font-extrabold text-[#090D1A] hover:brightness-110 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5 shrink-0" />
                          <span>Load</span>
                        </button>
                        <button
                          type="button"
                          aria-label={
                            isDeletePending
                              ? `Confirm delete Slot ${slotNumber}`
                              : `Delete Slot ${slotNumber}`
                          }
                          onClick={() => handleDelete(slotNumber)}
                          className={`neu-press inline-flex min-h-[36px] items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold whitespace-nowrap ${
                            isDeletePending
                              ? 'bg-rose-600 text-white'
                              : 'border border-rose-500/40 bg-rose-950/40 text-rose-300 hover:bg-rose-600 hover:text-white'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5 shrink-0" />
                          {isDeletePending && <span>Confirm</span>}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
