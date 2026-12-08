import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import {
  OFFICIAL_IPL_FRANCHISES,
  OfficialFranchise,
} from '../engine/types';
import { soundEngine } from '../utils/soundEngine';

interface FranchiseCoverflowPickerProps {
  selectedName: string;
  onSelect: (franchise: OfficialFranchise) => void;
}

const FRANCHISE_COUNT = OFFICIAL_IPL_FRANCHISES.length;

function wrapIndex(idx: number): number {
  return ((idx % FRANCHISE_COUNT) + FRANCHISE_COUNT) % FRANCHISE_COUNT;
}

function getCircularOffset(index: number, activeIndex: number): number {
  let diff = index - activeIndex;
  const half = Math.floor(FRANCHISE_COUNT / 2);
  if (diff > half) diff -= FRANCHISE_COUNT;
  if (diff < -half) diff += FRANCHISE_COUNT;
  return diff;
}

export const FranchiseCoverflowPicker: React.FC<FranchiseCoverflowPickerProps> =
  React.memo(({ selectedName, onSelect }) => {
    const initialIndex = useMemo(() => {
      const idx = OFFICIAL_IPL_FRANCHISES.findIndex(
        (f) => f.name.toLowerCase() === selectedName.trim().toLowerCase(),
      );
      return idx >= 0 ? idx : 5; // Default Mumbai Indians
    }, [selectedName]);

    const [activeIndex, setActiveIndex] = useState<number>(initialIndex);
    const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
    const dragStartXRef = useRef<number | null>(null);
    const didSwipeRef = useRef<boolean>(false);

    useEffect(() => {
      const idx = OFFICIAL_IPL_FRANCHISES.findIndex(
        (f) => f.name.toLowerCase() === selectedName.trim().toLowerCase(),
      );
      if (idx >= 0) {
        setActiveIndex(idx);
      }
    }, [selectedName]);

    const snapToIndex = useCallback(
      (nextIdx: number, alsoSelect = false) => {
        const wrapped = wrapIndex(nextIdx);
        if (wrapped !== activeIndex) {
          soundEngine.playCardSlide();
          setActiveIndex(wrapped);
        }
        if (alsoSelect) {
          onSelect(OFFICIAL_IPL_FRANCHISES[wrapped]);
        }
      },
      [activeIndex, onSelect],
    );

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest('button')) return;
      dragStartXRef.current = e.clientX;
      didSwipeRef.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (dragStartXRef.current === null) return;
      const dx = e.clientX - dragStartXRef.current;
      if (Math.abs(dx) > 6) {
        didSwipeRef.current = true;
      }
      setDragOffsetPx(Math.max(-140, Math.min(140, dx)));
    };

    const finishDrag = () => {
      if (dragStartXRef.current === null) return;
      const dx = dragOffsetPx;
      dragStartXRef.current = null;
      setDragOffsetPx(0);
      if (dx <= -40) {
        snapToIndex(activeIndex + 1, true);
      } else if (dx >= 40) {
        snapToIndex(activeIndex - 1, true);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        snapToIndex(activeIndex - 1, true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        snapToIndex(activeIndex + 1, true);
      }
    };

    const currentTeam = OFFICIAL_IPL_FRANCHISES[activeIndex];

    return (
      <section
        aria-label="3D Franchise Carousel"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className="relative w-full select-none focus:outline-none"
      >
        {/* 3D Perspective Stage */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className="relative mx-auto flex h-[238px] sm:h-[258px] w-full max-w-[920px] items-center justify-center overflow-hidden touch-pan-y cursor-grab active:cursor-grabbing"
          style={{ perspective: '1100px' }}
        >
          {/* Left / Right Nav Chevrons */}
          <button
            type="button"
            aria-label="Previous Franchise"
            onClick={() => snapToIndex(activeIndex - 1, true)}
            className="neu-pill neu-press absolute left-1 sm:left-3 z-30 inline-flex h-11 w-11 items-center justify-center text-slate-200 hover:border-[#00E5FF]/60 hover:text-[#00E5FF]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <button
            type="button"
            aria-label="Next Franchise"
            onClick={() => snapToIndex(activeIndex + 1, true)}
            className="neu-pill neu-press absolute right-1 sm:right-3 z-30 inline-flex h-11 w-11 items-center justify-center text-slate-200 hover:border-[#00E5FF]/60 hover:text-[#00E5FF]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>

          <div
            className="relative flex h-full w-full items-center justify-center"
            style={{ transformStyle: 'preserve-3d' }}
          >
            {OFFICIAL_IPL_FRANCHISES.map((team, idx) => {
              const offset = getCircularOffset(idx, activeIndex);
              if (Math.abs(offset) > 2) return null;

              const isCenter = offset === 0;
              const isChosen =
                team.name.toLowerCase() === selectedName.trim().toLowerCase();

              const dragShift = isCenter ? dragOffsetPx * 0.45 : dragOffsetPx * 0.25;
              const translateX = offset * 195 + dragShift;
              const translateZ = isCenter ? 36 : Math.abs(offset) === 1 ? -55 : -125;
              const rotateY = isCenter ? 0 : offset < 0 ? 28 : -28;
              const scale = isCenter ? 1.05 : Math.abs(offset) === 1 ? 0.82 : 0.68;
              const opacity = isCenter ? 1 : Math.abs(offset) === 1 ? 0.68 : 0.32;
              const zIndex = isCenter ? 20 : Math.abs(offset) === 1 ? 12 : 5;

              return (
                <div
                  key={team.id}
                  onClick={() => {
                    if (didSwipeRef.current) return;
                    if (!isCenter) {
                      snapToIndex(idx, true);
                    }
                  }}
                  style={{
                    transform: `translate3d(${translateX}px, 0px, ${translateZ}px) scale(${scale}) rotateY(${rotateY}deg)`,
                    opacity,
                    zIndex,
                    willChange: 'transform, opacity',
                    boxShadow: isCenter
                      ? `0 18px 40px -10px ${team.primaryHex}66, 6px 6px 16px #050811, -3px -3px 10px rgba(255,255,255,0.04)`
                      : '6px 6px 16px #050811',
                    borderColor: isCenter
                      ? isChosen
                        ? '#F5B82E'
                        : '#00E5FF'
                      : 'rgba(255,255,255,0.08)',
                  }}
                  className={`absolute flex w-[238px] sm:w-[264px] flex-col items-center justify-between rounded-2xl border bg-[#12192E] p-4 sm:p-5 text-center transition-[transform,opacity,border-color,box-shadow] duration-300 ease-out ${
                    !isCenter ? 'cursor-pointer' : ''
                  }`}
                >
                  {/* Top Radial Team Spotlight */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-6 top-0 h-20 rounded-full blur-2xl opacity-35"
                    style={{ backgroundColor: team.primaryHex }}
                  />

                  {/* Embossed 3D Team Shield Crest */}
                  <div className="relative z-10 flex flex-col items-center">
                    <div
                      className="flex h-16 w-16 items-center justify-center rounded-2xl font-display text-2xl font-extrabold tracking-wider text-white shadow-xl"
                      style={{
                        background: `linear-gradient(145deg, ${team.primaryHex}, #0A0F1E 125%)`,
                        border: `2px solid ${team.secondaryHex}`,
                        boxShadow: `0 8px 20px ${team.primaryHex}55, inset 0 1px 0 rgba(255,255,255,0.35)`,
                      }}
                    >
                      {team.shortCode}
                    </div>

                    <h3 className="mt-2.5 font-display text-xl sm:text-2xl font-extrabold tracking-wide text-white leading-tight line-clamp-1">
                      {team.name}
                    </h3>

                    <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <MapPin className="h-3 w-3 text-[#00E5FF]" />
                      <span>{team.homeFortress}</span>
                    </div>
                  </div>

                  {/* Select CTA */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      soundEngine.playButtonTouch();
                      if (!isCenter) {
                        snapToIndex(idx, true);
                      } else {
                        onSelect(team);
                      }
                    }}
                    className={`relative z-10 mt-3 neu-press w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold tracking-wider uppercase ${
                      isChosen
                        ? 'gold-metallic-btn'
                        : 'bg-[#090D1A] border border-[#F5B82E]/50 text-[#F5B82E] hover:bg-[#F5B82E] hover:text-[#090D1A]'
                    }`}
                  >
                    {isChosen ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <span>Select Franchise</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Compact Quick-Jump Team Strip */}
        <div className="mt-1 flex items-center justify-center gap-1 overflow-x-auto neu-scroll py-1 px-2">
          {OFFICIAL_IPL_FRANCHISES.map((team, idx) => {
            const active = idx === activeIndex;
            const chosen =
              team.name.toLowerCase() === selectedName.trim().toLowerCase();
            return (
              <button
                key={team.id}
                type="button"
                aria-label={`Select ${team.name}`}
                aria-pressed={active}
                onClick={() => snapToIndex(idx, true)}
                className={`neu-press rounded-lg px-2 py-1 font-display text-[11px] font-extrabold tracking-wider whitespace-nowrap shrink-0 transition-all ${
                  active
                    ? 'bg-[#00E5FF] text-[#090D1A] shadow-[0_0_10px_rgba(0,229,255,0.45)]'
                    : chosen
                      ? 'bg-[#F5B82E]/20 text-[#F5B82E] border border-[#F5B82E]/50'
                      : 'bg-[#090D1A] text-slate-400 hover:text-white border border-white/[0.06]'
                }`}
              >
                {team.shortCode}
              </button>
            );
          })}
        </div>

        <div className="sr-only" aria-live="polite">
          Focused franchise: {currentTeam.name} ({currentTeam.homeFortress})
        </div>
      </section>
    );
  });

FranchiseCoverflowPicker.displayName = 'FranchiseCoverflowPicker';
