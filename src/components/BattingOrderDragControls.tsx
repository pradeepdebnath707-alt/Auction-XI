import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Undo2, X } from 'lucide-react';

export function getBattingSlotTag(slotNumber: number, totalCount: number): string {
  if (slotNumber <= 2) return `#${slotNumber} Opener`;
  if (slotNumber <= Math.max(4, Math.floor(totalCount * 0.45))) {
    return `#${slotNumber} Top/Mid`;
  }
  if (slotNumber <= Math.max(7, Math.floor(totalCount * 0.72))) {
    return `#${slotNumber} Finisher`;
  }
  return `#${slotNumber} Bowler`;
}

export interface DragReorderState {
  activeIndex: number | null;
  hoverIndex: number | null;
  deltaY: number;
  rowHeight: number;
  swipedLeftId: string | null;
  swipeDeltaX: number;
  swipeActiveId: string | null;
}

interface UseDragReorderOptions {
  itemIds: string[];
  onReorder: (fromIndex: number, toIndex: number) => void;
  defaultRowHeight?: number;
  maxSwipeLeftPx?: number;
}

/**
 * Hardware-accelerated pointer/touch drag-to-reorder and drag-left reveal hook.
 * Works uniformly across desktop mouse and Android Capacitor touchscreens using
 * Pointer Events + `translate3d(...)` with zero layout thrash.
 */
export function useDragReorder({
  itemIds,
  onReorder,
  defaultRowHeight = 52,
  maxSwipeLeftPx = 156,
}: UseDragReorderOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pointerStateRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    index: number;
    itemId: string;
    mode: 'PENDING' | 'REORDER' | 'SWIPE';
    rowHeight: number;
    baseSwipeOffset: number;
    fromHandle: boolean;
  } | null>(null);

  const [state, setState] = useState<DragReorderState>({
    activeIndex: null,
    hoverIndex: null,
    deltaY: 0,
    rowHeight: defaultRowHeight,
    swipedLeftId: null,
    swipeDeltaX: 0,
    swipeActiveId: null,
  });

  const itemIdsRef = useRef(itemIds);
  itemIdsRef.current = itemIds;
  const onReorderRef = useRef(onReorder);
  onReorderRef.current = onReorder;

  const measureRowHeight = useCallback(
    (fallbackEl?: HTMLElement | null) => {
      if (fallbackEl && fallbackEl.offsetHeight > 24) {
        return fallbackEl.offsetHeight + 6;
      }
      const firstRow = containerRef.current?.querySelector<HTMLElement>(
        '[data-drag-row="true"]',
      );
      if (firstRow && firstRow.offsetHeight > 24) {
        return firstRow.offsetHeight + 6;
      }
      return defaultRowHeight;
    },
    [defaultRowHeight],
  );

  const closeSwipe = useCallback(() => {
    setState((prev) => ({
      ...prev,
      swipedLeftId: null,
      swipeDeltaX: 0,
      swipeActiveId: null,
    }));
  }, []);

  const startPointer = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      index: number,
      itemId: string,
      fromHandle: boolean,
    ) => {
      // Ignore right-clicks or clicks directly inside interactive controls unless handle
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (!fromHandle) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, a, input, select, [data-no-drag="true"]')) {
          return;
        }
      }

      const rowEl = e.currentTarget.closest<HTMLElement>('[data-drag-row="true"]');
      const rowHeight = measureRowHeight(rowEl);
      const baseSwipeOffset = state.swipedLeftId === itemId ? -maxSwipeLeftPx : 0;

      pointerStateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        index,
        itemId,
        mode: fromHandle ? 'REORDER' : 'PENDING',
        rowHeight,
        baseSwipeOffset,
        fromHandle,
      };

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable in synthetic test events
      }

      if (fromHandle) {
        setState((prev) => ({
          ...prev,
          activeIndex: index,
          hoverIndex: index,
          deltaY: 0,
          rowHeight,
          swipedLeftId: null,
          swipeDeltaX: 0,
          swipeActiveId: null,
        }));
      }
    },
    [maxSwipeLeftPx, measureRowHeight, state.swipedLeftId],
  );

  const movePointer = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const p = pointerStateRef.current;
      if (!p || p.pointerId !== e.pointerId) return;

      const dx = e.clientX - p.startX;
      const dy = e.clientY - p.startY;

      if (p.mode === 'PENDING') {
        if (Math.abs(dy) > 9 && Math.abs(dy) >= Math.abs(dx)) {
          p.mode = 'REORDER';
          setState((prev) => ({
            ...prev,
            activeIndex: p.index,
            hoverIndex: p.index,
            deltaY: dy,
            rowHeight: p.rowHeight,
            swipedLeftId: null,
            swipeDeltaX: 0,
            swipeActiveId: null,
          }));
        } else if (dx < -12 && Math.abs(dx) > Math.abs(dy)) {
          p.mode = 'SWIPE';
          const clampedX = Math.max(-maxSwipeLeftPx, Math.min(0, p.baseSwipeOffset + dx));
          setState((prev) => ({
            ...prev,
            swipeActiveId: p.itemId,
            swipeDeltaX: clampedX,
          }));
        } else if (p.baseSwipeOffset < 0 && dx > 12 && Math.abs(dx) > Math.abs(dy)) {
          p.mode = 'SWIPE';
          const clampedX = Math.max(-maxSwipeLeftPx, Math.min(0, p.baseSwipeOffset + dx));
          setState((prev) => ({
            ...prev,
            swipeActiveId: p.itemId,
            swipeDeltaX: clampedX,
          }));
        }
        return;
      }

      if (p.mode === 'REORDER') {
        const count = itemIdsRef.current.length;
        const offsetSlots = Math.round(dy / p.rowHeight);
        const hoverIndex = Math.max(0, Math.min(count - 1, p.index + offsetSlots));
        setState((prev) => ({
          ...prev,
          activeIndex: p.index,
          hoverIndex,
          deltaY: dy,
          rowHeight: p.rowHeight,
        }));
      } else if (p.mode === 'SWIPE') {
        const clampedX = Math.max(-maxSwipeLeftPx, Math.min(0, p.baseSwipeOffset + dx));
        setState((prev) => ({
          ...prev,
          swipeActiveId: p.itemId,
          swipeDeltaX: clampedX,
        }));
      }
    },
    [maxSwipeLeftPx],
  );

  const endPointer = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const p = pointerStateRef.current;
      if (!p || p.pointerId !== e.pointerId) return;
      pointerStateRef.current = null;

      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if not captured
      }

      if (p.mode === 'REORDER') {
        const dy = e.clientY - p.startY;
        const count = itemIdsRef.current.length;
        const offsetSlots = Math.round(dy / p.rowHeight);
        const targetIndex = Math.max(0, Math.min(count - 1, p.index + offsetSlots));
        if (targetIndex !== p.index) {
          onReorderRef.current(p.index, targetIndex);
        }
        setState((prev) => ({
          ...prev,
          activeIndex: null,
          hoverIndex: null,
          deltaY: 0,
        }));
      } else if (p.mode === 'SWIPE') {
        const dx = e.clientX - p.startX;
        const finalX = p.baseSwipeOffset + dx;
        const shouldOpen = finalX < -44;
        setState((prev) => ({
          ...prev,
          swipedLeftId: shouldOpen ? p.itemId : null,
          swipeActiveId: null,
          swipeDeltaX: 0,
        }));
      }
    },
    [],
  );

  const getRowTransform = useCallback(
    (index: number, itemId: string): { style: React.CSSProperties; isDragging: boolean; isSwipedOpen: boolean } => {
      const { activeIndex, hoverIndex, deltaY, rowHeight, swipedLeftId, swipeActiveId, swipeDeltaX } =
        state;
      if (activeIndex !== null && hoverIndex !== null) {
        if (index === activeIndex) {
          return {
            isDragging: true,
            isSwipedOpen: false,
            style: {
              transform: `translate3d(0px, ${deltaY}px, 0px) scale(1.04)`,
              position: 'relative',
              zIndex: 40,
            },
          };
        }
        let shiftY = 0;
        if (activeIndex < hoverIndex && index > activeIndex && index <= hoverIndex) {
          shiftY = -rowHeight;
        } else if (activeIndex > hoverIndex && index >= hoverIndex && index < activeIndex) {
          shiftY = rowHeight;
        }
        return {
          isDragging: false,
          isSwipedOpen: false,
          style: {
            transform: `translate3d(0px, ${shiftY}px, 0px)`,
          },
        };
      }

      const tx =
        swipeActiveId === itemId
          ? swipeDeltaX
          : swipedLeftId === itemId
            ? -maxSwipeLeftPx
            : 0;

      return {
        isDragging: false,
        isSwipedOpen: swipedLeftId === itemId,
        style: {
          transform: `translate3d(${tx}px, 0px, 0px)`,
        },
      };
    },
    [maxSwipeLeftPx, state],
  );

  const toggleSwipeLeft = useCallback((itemId: string) => {
    setState((prev) => ({
      ...prev,
      swipedLeftId: prev.swipedLeftId === itemId ? null : itemId,
      swipeActiveId: null,
      swipeDeltaX: 0,
    }));
  }, []);

  return {
    containerRef,
    dragState: state,
    startPointer,
    movePointer,
    endPointer,
    getRowTransform,
    closeSwipe,
    toggleSwipeLeft,
  };
}

interface UndoToastProps {
  message: string | null;
  onUndo: () => void;
  onDismiss: () => void;
  durationMs?: number;
}

export const UndoToast: React.FC<UndoToastProps> = ({
  message,
  onUndo,
  onDismiss,
  durationMs = 4500,
}) => {
  useEffect(() => {
    if (!message) return;
    const t = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(t);
  }, [durationMs, message, onDismiss]);

  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 left-1/2 z-[90] -translate-x-1/2 flex items-center gap-3 rounded-xl border border-[#F5B82E]/55 bg-[#090F22]/96 px-4 py-2.5 text-xs text-slate-100 shadow-[0_14px_34px_rgba(2,4,14,0.92),0_0_20px_rgba(245,184,46,0.2)] backdrop-blur-md animate-ball-pop"
    >
      <span className="font-semibold whitespace-nowrap">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        className="gold-metallic-btn neu-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-extrabold whitespace-nowrap"
      >
        <Undo2 className="h-3 w-3" />
        <span>UNDO</span>
      </button>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={onDismiss}
        className="inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-white/10 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};
