import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';

const DURATION_MS = 3000;
const SIZE = 42;
const STROKE = 2.5;
const RADIUS = (SIZE - STROKE * 2) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Interactive standalone 3-second hold-to-test safeguard control inside the sidebar.
 * Mirrors the exact continuous ring fill, reverse rewind on early release, and completion
 * feedback of task deletion — without deleting any user data.
 */
export function SafeguardControl() {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [isReversing, setIsReversing] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shortHint, setShortHint] = useState(false);

  const progressRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const reverseStartRef = useRef<number | null>(null);
  const reverseFromRef = useRef(0);
  const verifiedTimerRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const pointerActiveRef = useRef(false);
  const keyActiveRef = useRef(false);

  const setP = useCallback((v: number) => {
    progressRef.current = v;
    setProgress(v);
  }, []);

  const clearRaf = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    holdStartRef.current = null;
    reverseStartRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearRaf();
      if (verifiedTimerRef.current !== null) window.clearTimeout(verifiedTimerRef.current);
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
    };
  }, [clearRaf]);

  const reverseStep = useCallback(() => {
    if (reverseStartRef.current === null) return;
    const duration = Math.max(180, reverseFromRef.current * 420);
    const t = Math.min(1, (performance.now() - reverseStartRef.current) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    setP(Math.max(0, reverseFromRef.current * (1 - eased)));
    if (t < 1) {
      rafRef.current = window.requestAnimationFrame(reverseStep);
    } else {
      reverseStartRef.current = null;
      rafRef.current = null;
      setIsReversing(false);
      setP(0);
    }
  }, [setP]);

  const cancelHold = useCallback(
    (releasedEarly: boolean) => {
      const wasActive = pointerActiveRef.current || keyActiveRef.current;
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearRaf();
      setIsHolding(false);

      if (releasedEarly && wasActive && !verified) {
        setShortHint(true);
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current);
        hintTimerRef.current = window.setTimeout(() => setShortHint(false), 1800);
      }

      if (progressRef.current > 0.005) {
        setIsReversing(true);
        reverseFromRef.current = progressRef.current;
        reverseStartRef.current = performance.now();
        rafRef.current = window.requestAnimationFrame(reverseStep);
      } else {
        setIsReversing(false);
        setP(0);
      }
    },
    [clearRaf, reverseStep, setP, verified],
  );

  const holdStep = useCallback(() => {
    if (holdStartRef.current === null) return;
    const next = Math.min(1, (performance.now() - holdStartRef.current) / DURATION_MS);
    setP(next);
    if (next >= 1) {
      pointerActiveRef.current = false;
      keyActiveRef.current = false;
      clearRaf();
      setIsHolding(false);
      setIsReversing(false);
      setVerified(true);
      setShortHint(false);
      try {
        navigator.vibrate?.(16);
      } catch {
        // ignore unsupported
      }
      if (verifiedTimerRef.current !== null) window.clearTimeout(verifiedTimerRef.current);
      verifiedTimerRef.current = window.setTimeout(() => {
        setVerified(false);
        setP(0);
      }, 1700);
      return;
    }
    rafRef.current = window.requestAnimationFrame(holdStep);
  }, [clearRaf, setP]);

  const startHold = useCallback(() => {
    if (verified || holdStartRef.current !== null) return;
    clearRaf();
    setShortHint(false);
    setIsReversing(false);
    setIsHolding(true);
    setP(0);
    holdStartRef.current = performance.now();
    rafRef.current = window.requestAnimationFrame(holdStep);
  }, [clearRaf, holdStep, setP, verified]);

  const dashOffset = CIRCUMFERENCE * (1 - progress);
  const remaining = Math.max(0, ((1 - progress) * DURATION_MS) / 1000).toFixed(1);

  return (
    <div className="rounded-xl border border-dashed border-[#B42318]/30 bg-[#FEF2F2]/55 p-3 dark:border-[#E55A52]/30 dark:bg-[#170E0E]">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            pointerActiveRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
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
            if (pointerActiveRef.current || keyActiveRef.current) cancelHold(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
          aria-label="Hold for 3 seconds to test delete safeguard"
          title="Press and hold for 3 seconds to test the safeguard"
          className={`relative inline-flex shrink-0 items-center justify-center rounded-full touch-none select-none cursor-pointer transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B42318] dark:focus-visible:outline-[#E55A52] ${
            verified
              ? 'animate-hold-haptic bg-[#B42318] text-white dark:bg-[#E55A52] dark:text-[#080808]'
              : isHolding
                ? 'scale-105 text-[#B42318] dark:text-[#FCA5A5]'
                : 'text-[#991B1B] hover:scale-105 dark:text-[#F08883]'
          }`}
          style={{ width: SIZE, height: SIZE }}
        >
          {verified && (
            <span
              aria-hidden="true"
              className="animate-hold-burst absolute inset-0 rounded-full border-2 border-[#B42318] dark:border-[#E55A52] pointer-events-none"
            />
          )}
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            aria-hidden="true"
            className="absolute inset-0 -rotate-90 pointer-events-none"
          >
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              className="stroke-[#B42318]/20 dark:stroke-[#E55A52]/25"
            />
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE}
              strokeDashoffset={verified ? 0 : dashOffset}
              className={
                verified
                  ? 'stroke-white dark:stroke-[#080808]'
                  : 'stroke-[#B42318] dark:stroke-[#E55A52]'
              }
            />
          </svg>
          {verified ? (
            <Check className="h-4 w-4 stroke-[2.8] relative z-10" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-4 w-4 relative z-10" aria-hidden="true" />
          )}
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] font-semibold text-[#7F1D1D] dark:text-[#F8B4B0] leading-tight">
            Delete safeguard
          </p>
          <p
            aria-live="polite"
            className="mt-0.5 font-mono text-[10.5px] tabular-nums text-[#991B1B]/85 dark:text-[#E88A85]"
          >
            {verified
              ? 'Safeguard verified'
              : isHolding
                ? `Holding · ${remaining}s left`
                : isReversing
                  ? 'Rewinding...'
                  : shortHint
                    ? 'Hold full 3.0s'
                    : 'Hold ring to test 3.0s'}
          </p>
        </div>
      </div>
    </div>
  );
}
