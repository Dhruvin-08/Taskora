import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';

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

const RING_SIZE = 36;
const RING_STROKE = 2.15;
const RING_RADIUS = (RING_SIZE - RING_STROKE * 2) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const MODAL_RING_SIZE = 30;
const MODAL_RING_STROKE = 2.1;
const MODAL_RING_RADIUS = (MODAL_RING_SIZE - MODAL_RING_STROKE * 2) / 2;
const MODAL_RING_CIRCUMFERENCE = 2 * Math.PI * MODAL_RING_RADIUS;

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
  const [isReversing, setIsReversing] = useState(false);
  const [justCompleted, setJustCompleted] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const progressRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const holdBaseProgressRef = useRef(0);
  const reverseStartRef = useRef<number | null>(null);
  const reverseFromRef = useRef(0);
  const triggeredRef = useRef(false);
  const hintTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);
  const pointerActiveRef = useRef(false);
  const keyActiveRef = useRef(false);

  const updateProgress = useCallback((value: number) => {
    progressRef.current = value;
    setProgress(value);
  }, []);

  const clearRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    holdStartRef.current = null;
    reverseStartRef.current = null;
  }, []);

  const reverseStep = useCallback(() => {
    if (reverseStartRef.current === null) return;
    const reverseDuration = Math.max(180, reverseFromRef.current * 420);
    const elapsed = performance.now() - reverseStartRef.current;
    const t = Math.min(1, elapsed / reverseDuration);
    // easeOutCubic smooth rewind
    const eased = 1 - Math.pow(1 - t, 3);
    const nextVal = Math.max(0, reverseFromRef.current * (1 - eased));
    updateProgress(nextVal);

    if (t < 1) {
      rafRef.current = window.requestAnimationFrame(reverseStep);
    } else {
      reverseStartRef.current = null;
      rafRef.current = null;
      setIsReversing(false);
      updateProgress(0);
    }
  }, [updateProgress]);

  const cancelAndReverse = useCallback(
    (releasedEarly: boolean) => {
      const wasActive =
        pointerActiveRef.current || keyActiveRef.current || holdStartRef.current !== null;
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearRaf();

      if (releasedEarly && wasActive && !triggeredRef.current) {
        setShowHint(true);
        if (hintTimerRef.current !== null) {
          window.clearTimeout(hintTimerRef.current);
        }
        hintTimerRef.current = window.setTimeout(() => {
          setShowHint(false);
        }, 2100);
        onHint?.();
      }

      setIsHolding(false);
      triggeredRef.current = false;

      if (progressRef.current > 0.005) {
        setIsReversing(true);
        reverseFromRef.current = progressRef.current;
        reverseStartRef.current = performance.now();
        rafRef.current = window.requestAnimationFrame(reverseStep);
      } else {
        setIsReversing(false);
        updateProgress(0);
      }
    },
    [clearRaf, onHint, reverseStep, updateProgress],
  );

  useEffect(() => {
    const handleWindowBlur = () => {
      if (pointerActiveRef.current || keyActiveRef.current) {
        cancelAndReverse(false);
      }
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => {
      window.removeEventListener('blur', handleWindowBlur);
      clearRaf();
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
    };
  }, [cancelAndReverse, clearRaf]);

  const holdStep = useCallback(() => {
    if (holdStartRef.current === null || triggeredRef.current) return;

    const elapsed = performance.now() - holdStartRef.current;
    const nextProgress = Math.min(1, holdBaseProgressRef.current + elapsed / durationMs);
    updateProgress(nextProgress);

    if (nextProgress >= 1) {
      triggeredRef.current = true;
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearRaf();
      setIsHolding(false);
      setIsReversing(false);
      setShowHint(false);
      setJustCompleted(true);

      // Gentle optional vibration on supported touch devices
      try {
        navigator.vibrate?.(18);
      } catch {
        // ignore if blocked/unsupported
      }

      if (burstTimerRef.current !== null) {
        window.clearTimeout(burstTimerRef.current);
      }
      burstTimerRef.current = window.setTimeout(() => {
        setJustCompleted(false);
      }, 460);

      Promise.resolve(onConfirm()).finally(() => {
        updateProgress(0);
        triggeredRef.current = false;
      });
      return;
    }

    rafRef.current = window.requestAnimationFrame(holdStep);
  }, [clearRaf, durationMs, onConfirm, updateProgress]);

  const startHold = useCallback(() => {
    if (disabled || isDeleting || triggeredRef.current || holdStartRef.current !== null) return;
    clearRaf();
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setShowHint(false);
    setJustCompleted(false);
    setIsReversing(false);
    setIsHolding(true);
    // Start fresh from 0 when holding so full 3.0s safety window is always respected
    holdBaseProgressRef.current = 0;
    updateProgress(0);
    holdStartRef.current = performance.now();
    rafRef.current = window.requestAnimationFrame(holdStep);
  }, [clearRaf, disabled, holdStep, isDeleting, updateProgress]);

  const remainingSeconds = Math.max(0, ((1 - progress) * durationMs) / 1000).toFixed(1);
  const progressPct = Math.round(progress * 100);

  const pointerHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled || isDeleting) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      pointerActiveRef.current = true;
      try {
        e.currentTarget.setPointerCapture?.(e.pointerId);
      } catch {
        // ignore unsupported pointer capture
      }
      startHold();
    },
    onPointerUp: () => {
      if (pointerActiveRef.current) cancelAndReverse(true);
    },
    onPointerCancel: () => {
      if (pointerActiveRef.current) cancelAndReverse(false);
    },
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
        e.preventDefault();
        keyActiveRef.current = true;
        startHold();
      }
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if ((e.key === ' ' || e.key === 'Enter') && keyActiveRef.current) {
        e.preventDefault();
        cancelAndReverse(true);
      }
    },
    onBlur: () => {
      if (pointerActiveRef.current || keyActiveRef.current) {
        cancelAndReverse(false);
      }
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };

  if (variant === 'modal') {
    const dashOffset = MODAL_RING_CIRCUMFERENCE * (1 - progress);
    return (
      <div className="flex flex-col items-start gap-1.5">
        <button
          type="button"
          disabled={disabled || isDeleting}
          aria-label={ariaLabel}
          aria-valuenow={isHolding ? progressPct : undefined}
          {...pointerHandlers}
          className={`group relative overflow-visible inline-flex h-10 items-center justify-center gap-2.5 rounded-full border pl-1.5 pr-4 text-xs font-semibold transition-all whitespace-nowrap select-none touch-none cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] dark:focus-visible:outline-[#E55A52] ${
            justCompleted
              ? 'animate-hold-haptic border-[#B42318] bg-[#B42318] text-white dark:border-[#E55A52] dark:bg-[#E55A52] dark:text-[#080808]'
              : isHolding
                ? 'border-[#B42318]/45 bg-[#FEF2F2] text-[#991B1B] scale-[0.985] dark:border-[#E55A52]/50 dark:bg-[#221111] dark:text-[#FCA5A5]'
                : showHint || isReversing
                  ? 'border-[#B42318]/35 bg-[#FEF2F2]/70 text-[#991B1B] dark:border-[#E55A52]/40 dark:bg-[#1E1111] dark:text-[#F49A95]'
                  : 'border-[#DFDDD5] bg-transparent text-[#57554E] hover:border-[#B42318]/40 hover:bg-[#FEF2F2]/60 hover:text-[#991B1B] dark:border-[#2C2C29] dark:text-[#A09F98] dark:hover:border-[#E55A52]/45 dark:hover:bg-[#1F1212] dark:hover:text-[#FCA5A5]'
          }`}
        >
          <span
            className="relative inline-flex shrink-0 items-center justify-center"
            style={{ width: MODAL_RING_SIZE, height: MODAL_RING_SIZE }}
            aria-hidden="true"
          >
            {justCompleted && (
              <span className="animate-hold-burst absolute inset-0 rounded-full border border-[#B42318] dark:border-[#E55A52]" />
            )}
            <svg
              width={MODAL_RING_SIZE}
              height={MODAL_RING_SIZE}
              viewBox={`0 0 ${MODAL_RING_SIZE} ${MODAL_RING_SIZE}`}
              className="-rotate-90"
            >
              <circle
                cx={MODAL_RING_SIZE / 2}
                cy={MODAL_RING_SIZE / 2}
                r={MODAL_RING_RADIUS}
                fill="none"
                strokeWidth={MODAL_RING_STROKE}
                className={
                  isHolding || isReversing
                    ? 'stroke-[#B42318]/20 dark:stroke-[#E55A52]/25'
                    : 'stroke-transparent group-hover:stroke-[#B42318]/18 dark:group-hover:stroke-[#E55A52]/22'
                }
              />
              <circle
                cx={MODAL_RING_SIZE / 2}
                cy={MODAL_RING_SIZE / 2}
                r={MODAL_RING_RADIUS}
                fill="none"
                strokeWidth={MODAL_RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={MODAL_RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                className={
                  justCompleted
                    ? 'stroke-white dark:stroke-[#080808]'
                    : 'stroke-[#B42318] dark:stroke-[#E55A52]'
                }
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center">
              {justCompleted ? (
                <Check className="h-3.5 w-3.5 stroke-[2.8]" />
              ) : isDeleting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#B42318] dark:text-[#E55A52]" />
              ) : (
                <Trash2
                  className={`h-3.5 w-3.5 transition-transform duration-150 ${
                    isHolding ? 'scale-90 text-[#B42318] dark:text-[#E55A52]' : ''
                  }`}
                />
              )}
            </span>
          </span>

          <span className={isHolding ? 'font-mono tabular-nums tracking-tight' : ''}>
            {justCompleted
              ? 'Confirmed'
              : isDeleting
                ? 'Removing...'
                : isHolding
                  ? (holdingLabel ?? `Keep holding · ${remainingSeconds}s`)
                  : label}
          </span>
        </button>

        <span
          aria-live="polite"
          className={`h-4 pl-1 text-[11px] font-medium transition-colors ${
            showHint
              ? 'text-[#B42318] dark:text-[#F08883]'
              : 'text-[#6E6C64] dark:text-[#84837C]'
          }`}
        >
          {justCompleted || isDeleting
            ? 'Removing task permanently...'
            : showHint
              ? 'Cancelled — hold full 3 seconds to delete'
              : isHolding
                ? 'Release anytime to cancel'
                : 'Hold 3s to confirm removal'}
        </span>
      </div>
    );
  }

  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);

  return (
    <div className="relative inline-flex items-center justify-end">
      <span
        aria-live="polite"
        className={`hidden sm:inline-flex items-center gap-2 pointer-events-none absolute right-[44px] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-medium shadow-md transition-all duration-200 z-30 ${
          justCompleted
            ? 'opacity-100 translate-x-0 border-[#B42318] bg-[#B42318] text-white dark:border-[#E55A52] dark:bg-[#E55A52] dark:text-[#080808]'
            : isHolding
              ? 'opacity-100 translate-x-0 border-[#B42318]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#E55A52]/40 dark:bg-[#221111] dark:text-[#FCA5A5]'
              : showHint
                ? 'opacity-100 translate-x-0 border-[#B42318]/25 bg-white text-[#B42318] dark:border-[#E55A52]/35 dark:bg-[#191111] dark:text-[#F49A95]'
                : 'opacity-0 translate-x-2 border-transparent bg-transparent text-transparent'
        }`}
      >
        {justCompleted ? (
          <span>Confirmed — removing</span>
        ) : isHolding ? (
          <>
            <span>Keep holding to delete</span>
            <span className="font-mono tabular-nums font-semibold">{remainingSeconds}s</span>
          </>
        ) : showHint ? (
          <span className="font-mono tabular-nums">Hold 3s to delete</span>
        ) : null}
      </span>

      <button
        type="button"
        disabled={disabled || isDeleting}
        aria-label={ariaLabel}
        title="Press and hold for 3 seconds to delete"
        {...pointerHandlers}
        className={`group relative inline-flex h-[36px] w-[36px] shrink-0 items-center justify-center rounded-full transition-all select-none touch-none cursor-pointer disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] dark:focus-visible:outline-[#E55A52] ${
          justCompleted
            ? 'animate-hold-haptic bg-[#B42318] text-white dark:bg-[#E55A52] dark:text-[#080808]'
            : isHolding
              ? 'text-[#B42318] scale-110 dark:text-[#F49A95]'
              : showHint || isReversing
                ? 'bg-[#FEF2F2]/80 text-[#B42318] dark:bg-[#211212] dark:text-[#F08883]'
                : 'bg-transparent text-[#8B8980] hover:bg-[#FEF2F2]/75 hover:text-[#B42318] dark:text-[#74736C] dark:hover:bg-[#211212] dark:hover:text-[#F08883]'
        }`}
      >
        {/* Progressive crimson inner wash */}
        {!justCompleted && (
          <span
            aria-hidden="true"
            className="absolute inset-1 rounded-full bg-[#B42318] dark:bg-[#E55A52] pointer-events-none"
            style={{ opacity: isHolding || isReversing ? 0.06 + progress * 0.18 : 0 }}
          />
        )}

        {/* Haptic-style radial burst ring on completion */}
        {justCompleted && (
          <span
            aria-hidden="true"
            className="animate-hold-burst absolute inset-0 rounded-full border-2 border-[#B42318] dark:border-[#E55A52] pointer-events-none"
          />
        )}

        {/* Dual concentric circular SVG countdown */}
        <svg
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          aria-hidden="true"
          className="absolute inset-0 -rotate-90 pointer-events-none"
        >
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            strokeWidth={RING_STROKE}
            className={`transition-opacity duration-200 ${
              isHolding || isReversing || showHint
                ? 'stroke-[#B42318]/22 opacity-100 dark:stroke-[#E55A52]/26'
                : 'stroke-[#D8D6CD] opacity-0 group-hover:opacity-80 dark:stroke-[#32322F]'
            }`}
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            className={
              justCompleted
                ? 'stroke-white dark:stroke-[#080808]'
                : 'stroke-[#B42318] dark:stroke-[#E55A52]'
            }
          />
        </svg>

        {justCompleted ? (
          <Check className="h-3.5 w-3.5 stroke-[2.8] relative z-10" aria-hidden="true" />
        ) : isDeleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin relative z-10" aria-hidden="true" />
        ) : (
          <Trash2
            className={`h-3.5 w-3.5 relative z-10 transition-transform duration-150 ${
              isHolding ? 'scale-90' : 'group-hover:scale-105'
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {/* Mobile compact floating confirmation / countdown */}
      {(isHolding || showHint || justCompleted) && (
        <span
          aria-hidden="true"
          className={`sm:hidden pointer-events-none absolute right-[42px] top-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums shadow-sm z-30 ${
            justCompleted
              ? 'border-[#B42318] bg-[#B42318] text-white dark:border-[#E55A52] dark:bg-[#E55A52] dark:text-[#080808]'
              : 'border-[#B42318]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#E55A52]/40 dark:bg-[#221111] dark:text-[#FCA5A5]'
          }`}
        >
          {justCompleted ? 'Confirmed' : isHolding ? `${remainingSeconds}s` : 'Hold 3s'}
        </span>
      )}
    </div>
  );
}
