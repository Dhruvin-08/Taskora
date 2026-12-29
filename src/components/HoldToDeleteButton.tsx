import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';

interface HoldToDeleteButtonProps {
  onConfirm: () => void | Promise<void>;
  durationMs?: number;
  disabled?: boolean;
  isDeleting?: boolean;
  label?: string;
  holdingLabel?: string;
  ariaLabel: string;
  variant?: 'row' | 'modal';
  onHint?: () => void;
}

export function HoldToDeleteButton({
  onConfirm,
  durationMs = 3000,
  disabled = false,
  isDeleting = false,
  label = 'Hold to delete',
  holdingLabel,
  ariaLabel,
  variant = 'row',
  onHint,
}: HoldToDeleteButtonProps) {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);
  const completedRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const pointerActiveRef = useRef(false);
  const keyActiveRef = useRef(false);

  const clearTimers = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    startTimeRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearTimers();
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, [clearTimers]);

  const cancelHold = useCallback(
    (releasedEarly: boolean) => {
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearTimers();

      if (releasedEarly && !completedRef.current) {
        setShowHint(true);
        if (hintTimerRef.current !== null) {
          window.clearTimeout(hintTimerRef.current);
        }
        hintTimerRef.current = window.setTimeout(() => {
          setShowHint(false);
        }, 1800);
        onHint?.();
      }

      setIsHolding(false);
      setProgress(0);
      completedRef.current = false;
    },
    [clearTimers, onHint],
  );

  const tick = useCallback(() => {
    if (startTimeRef.current === null || completedRef.current) return;

    const elapsed = performance.now() - startTimeRef.current;
    const nextProgress = Math.min(1, elapsed / durationMs);
    setProgress(nextProgress);

    if (nextProgress >= 1) {
      completedRef.current = true;
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearTimers();
      setIsHolding(false);
      setProgress(0);
      setShowHint(false);
      void onConfirm();
      return;
    }

    rafRef.current = window.requestAnimationFrame(tick);
  }, [clearTimers, durationMs, onConfirm]);

  const startHold = useCallback(() => {
    if (disabled || isDeleting || isHolding) return;
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setShowHint(false);
    completedRef.current = false;
    setIsHolding(true);
    setProgress(0);
    startTimeRef.current = performance.now();
    rafRef.current = window.requestAnimationFrame(tick);
  }, [disabled, isDeleting, isHolding, tick]);

  const remainingSeconds = Math.max(0, ((1 - progress) * durationMs) / 1000).toFixed(1);

  if (variant === 'modal') {
    return (
      <div className="flex flex-col items-end gap-1.5">
        <button
          type="button"
          disabled={disabled || isDeleting}
          aria-label={ariaLabel}
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            pointerActiveRef.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            startHold();
          }}
          onPointerUp={() => {
            if (pointerActiveRef.current) cancelHold(true);
          }}
          onPointerCancel={() => {
            if (pointerActiveRef.current) cancelHold(false);
          }}
          onKeyDown={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
              e.preventDefault();
              keyActiveRef.current = true;
              startHold();
            }
          }}
          onKeyUp={(e) => {
            if ((e.key === ' ' || e.key === 'Enter') && keyActiveRef.current) {
              e.preventDefault();
              cancelHold(true);
            }
          }}
          onBlur={() => {
            if (pointerActiveRef.current || keyActiveRef.current) {
              cancelHold(false);
            }
          }}
          onContextMenu={(e) => e.preventDefault()}
          className="relative overflow-hidden inline-flex h-10 min-w-[168px] items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100/70 transition-colors disabled:opacity-60 whitespace-nowrap select-none touch-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-red-600 origin-left pointer-events-none"
            style={{ transform: `scaleX(${progress})` }}
          />
          <span
            className={`relative z-10 inline-flex items-center gap-2 transition-colors ${
              progress > 0.45 ? 'text-white' : 'text-red-700'
            }`}
          >
            {isDeleting ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span className={isHolding ? 'font-mono tabular-nums' : ''}>
              {isDeleting
                ? 'Deleting...'
                : isHolding
                  ? holdingLabel ?? `Keep holding · ${remainingSeconds}s`
                  : label}
            </span>
          </span>
        </button>
        <span
          aria-live="polite"
          className="h-4 text-[11px] font-medium text-stone-500"
        >
          {showHint
            ? 'Released early — hold continuously for 3 seconds'
            : isHolding
              ? 'Release anytime to cancel'
              : 'Press & hold for 3 seconds'}
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled || isDeleting}
      aria-label={ariaLabel}
      title="Press and hold for 3 seconds to delete"
      onPointerDown={(e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        pointerActiveRef.current = true;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        startHold();
      }}
      onPointerUp={() => {
        if (pointerActiveRef.current) cancelHold(true);
      }}
      onPointerCancel={() => {
        if (pointerActiveRef.current) cancelHold(false);
      }}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          keyActiveRef.current = true;
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && keyActiveRef.current) {
          e.preventDefault();
          cancelHold(true);
        }
      }}
      onBlur={() => {
        if (pointerActiveRef.current || keyActiveRef.current) {
          cancelHold(false);
        }
      }}
      onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden inline-flex h-8 items-center justify-center gap-1.5 rounded-md border px-2.5 text-xs font-medium transition-colors whitespace-nowrap select-none touch-none cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 ${
        isHolding
          ? 'border-red-300 bg-red-50 text-red-700 min-w-[96px]'
          : showHint
            ? 'border-red-200 bg-red-50/70 text-red-700 min-w-[78px]'
            : 'border-transparent bg-transparent text-stone-500 hover:border-red-200 hover:bg-red-50/60 hover:text-red-700'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 bg-red-600 origin-left pointer-events-none"
        style={{ transform: `scaleX(${progress})` }}
      />
      <span
        className={`relative z-10 inline-flex items-center gap-1.5 ${
          progress > 0.45 ? 'text-white' : ''
        }`}
      >
        {isDeleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
        ) : (
          <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
        {isDeleting ? (
          <span>Deleting...</span>
        ) : isHolding ? (
          <span className="font-mono tabular-nums">{remainingSeconds}s</span>
        ) : showHint ? (
          <span className="font-mono tabular-nums">Hold 3s</span>
        ) : (
          <span className="hidden sm:inline">Hold</span>
        )}
      </span>
    </button>
  );
}
