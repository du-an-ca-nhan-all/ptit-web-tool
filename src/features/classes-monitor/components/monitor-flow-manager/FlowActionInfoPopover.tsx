'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, HelpCircle, X } from 'lucide-react';
import {
  FLOW_ACTION_NOTES,
  FlowActionNoteAccent,
  FlowActionNoteKey,
} from './flowActionNotes';

interface FlowActionInfoPopoverProps {
  noteKey: FlowActionNoteKey;
  /** Visual style for trigger icon: 'dark' on dark banners, 'light' on white cards */
  surface?: 'dark' | 'light';
  /** Optional custom button className for fine-tuning placement */
  triggerClassName?: string;
}

interface PopoverCoords {
  top: number;
  left: number;
  placement: 'bottom' | 'top';
}

const POPOVER_WIDTH = 320;
const VIEWPORT_PADDING = 12;
const VERTICAL_GAP = 8;

const ACCENT_STYLES: Record<
  FlowActionNoteAccent,
  { headerBg: string; bulletDot: string; cautionBox: string }
> = {
  emerald: {
    headerBg: 'bg-gradient-to-r from-emerald-600 to-teal-600',
    bulletDot: 'bg-emerald-500',
    cautionBox: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  },
  amber: {
    headerBg: 'bg-gradient-to-r from-amber-500 to-orange-500',
    bulletDot: 'bg-amber-500',
    cautionBox: 'bg-amber-50 border-amber-200 text-amber-900',
  },
  rose: {
    headerBg: 'bg-gradient-to-r from-rose-600 to-pink-600',
    bulletDot: 'bg-rose-500',
    cautionBox: 'bg-rose-50 border-rose-200 text-rose-900',
  },
  indigo: {
    headerBg: 'bg-gradient-to-r from-indigo-600 to-blue-600',
    bulletDot: 'bg-indigo-500',
    cautionBox: 'bg-indigo-50 border-indigo-200 text-indigo-900',
  },
};

export function FlowActionInfoPopover({
  noteKey,
  surface = 'dark',
  triggerClassName = '',
}: FlowActionInfoPopoverProps) {
  const note = FLOW_ACTION_NOTES[noteKey];
  const accent = ACCENT_STYLES[note.accent];

  const [isOpen, setIsOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const effectiveWidth = Math.min(POPOVER_WIDTH, viewportWidth - VIEWPORT_PADDING * 2);

    // Center horizontally on trigger, then clamp within viewport padding
    const idealLeft = rect.left + rect.width / 2 - effectiveWidth / 2;
    const clampedLeft = Math.max(
      VIEWPORT_PADDING,
      Math.min(idealLeft, viewportWidth - effectiveWidth - VIEWPORT_PADDING)
    );

    const estimatedHeight = popoverRef.current?.offsetHeight || 240;
    const spaceBelow = viewportHeight - rect.bottom;
    const shouldPlaceTop = spaceBelow < estimatedHeight + VERTICAL_GAP + 16 && rect.top > spaceBelow;

    setCoords({
      left: clampedLeft,
      top: shouldPlaceTop
        ? Math.max(VIEWPORT_PADDING, rect.top - estimatedHeight - VERTICAL_GAP)
        : rect.bottom + VERTICAL_GAP,
      placement: shouldPlaceTop ? 'top' : 'bottom',
    });
  }, []);

  const openPopover = useCallback(() => {
    clearCloseTimer();
    setIsOpen(true);
  }, [clearCloseTimer]);

  const scheduleClose = useCallback(() => {
    if (isPinned) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 150);
  }, [isPinned, clearCloseTimer]);

  const closeImmediately = useCallback(() => {
    clearCloseTimer();
    setIsPinned(false);
    setIsOpen(false);
  }, [clearCloseTimer]);

  // Recompute position whenever opened, scrolled, or resized
  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const rafId = requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, updatePosition]);

  // Close on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closeImmediately();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeImmediately();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closeImmediately]);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

  const triggerSurfaceClasses =
    surface === 'dark'
      ? 'bg-white/10 hover:bg-white/25 text-white/80 hover:text-white border-white/15'
      : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 border-slate-200';

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Mô tả chi tiết: ${note.title}`}
        aria-expanded={isOpen}
        onMouseEnter={openPopover}
        onMouseLeave={scheduleClose}
        onFocus={openPopover}
        onBlur={scheduleClose}
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen && isPinned) {
            closeImmediately();
          } else {
            clearCloseTimer();
            setIsPinned(true);
            setIsOpen(true);
          }
        }}
        className={`w-7 h-7 sm:w-8 sm:h-8 shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${triggerSurfaceClasses} ${
          isPinned ? 'ring-2 ring-amber-400/70' : ''
        } ${triggerClassName}`}
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label={note.title}
            onMouseEnter={openPopover}
            onMouseLeave={scheduleClose}
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              width: `min(${POPOVER_WIDTH}px, calc(100vw - ${VIEWPORT_PADDING * 2}px))`,
            }}
            className="z-[70] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-left animate-in fade-in zoom-in-95 duration-150"
          >
            <div className={`px-3.5 py-2.5 text-white flex items-center justify-between gap-2 ${accent.headerBg}`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <HelpCircle className="w-4 h-4 shrink-0" />
                <h4 className="text-xs font-black truncate">{note.title}</h4>
              </div>
              <button
                type="button"
                aria-label="Đóng ghi chú"
                onClick={closeImmediately}
                className="p-0.5 rounded-full text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="p-3.5 space-y-2.5 text-[11px] leading-relaxed text-slate-700">
              <p className="font-medium text-slate-800">{note.summary}</p>

              <ul className="space-y-1.5">
                {note.bullets.map((bullet, index) => (
                  <li key={index} className="flex items-start gap-2 text-slate-600">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${accent.bulletDot}`} />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>

              {note.caution && (
                <div
                  className={`p-2.5 rounded-xl border text-[10.5px] leading-relaxed flex items-start gap-1.5 ${accent.cautionBox}`}
                >
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{note.caution}</span>
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
