import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useTheme } from '../lib/theme';

interface PullLampToggleProps {
  /**
   * 'pendant' — full hanging ceiling lamp with long pull cord (desktop canvas & auth screen)
   * 'compact' — streamlined hanging lamp for mobile header
   * 'panel'   — compact interactive pull-cord lamp rail for sidebar footer & account preferences
   */
  variant?: 'pendant' | 'compact' | 'panel';
}

const PHYSICS_CONFIG = {
  pendant: {
    baseCordLength: 56,
    threshold: 34,
    maxPull: 66,
    shadeW: 46,
    shadeH: 24,
    dropWire: 28,
  },
  compact: {
    baseCordLength: 26,
    threshold: 22,
    maxPull: 44,
    shadeW: 30,
    shadeH: 16,
    dropWire: 10,
  },
  panel: {
    baseCordLength: 32,
    threshold: 24,
    maxPull: 46,
    shadeW: 34,
    shadeH: 18,
    dropWire: 10,
  },
} as const;

export function PullLampToggle({ variant = 'pendant' }: PullLampToggleProps) {
  const { isDark, toggleTheme } = useTheme();
  const cfg = PHYSICS_CONFIG[variant];

  // Physical displacement state (px downward stretch, px horizontal swing)
  const [pullY, setPullY] = useState(0);
  const [swingX, setSwingX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [passedThreshold, setPassedThreshold] = useState(false);
  const [hintShortPull, setHintShortPull] = useState(false);

  const bulbRef = useRef<HTMLSpanElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const triggeredInDragRef = useRef(false);
  const springRafRef = useRef<number | null>(null);
  const hintTimerRef = useRef<number | null>(null);
  const posRef = useRef({ y: 0, vy: 0, x: 0, vx: 0 });
  const keyAnimatingRef = useRef(false);

  // Lamp illuminates in LIGHT mode and turns OFF in DARK mode per physical brief
  const isLit = !isDark;

  const stopSpring = useCallback(() => {
    if (springRafRef.current !== null) {
      window.cancelAnimationFrame(springRafRef.current);
      springRafRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpring();
      if (hintTimerRef.current !== null) {
        window.clearTimeout(hintTimerRef.current);
      }
    };
  }, [stopSpring]);

  const runSpringBack = useCallback(() => {
    stopSpring();
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      posRef.current = { y: 0, vy: 0, x: 0, vx: 0 };
      setPullY(0);
      setSwingX(0);
      return;
    }

    let lastTime = performance.now();
    // Stiff spring vertically for crisp cord recoil; gentler damped pendulum horizontally
    const ky = 300;
    const cy = 14;
    const kx = 140;
    const cx = 7.5;

    const step = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      const p = posRef.current;

      const ay = -ky * p.y - cy * p.vy;
      p.vy += ay * dt;
      p.y += p.vy * dt;

      const ax = -kx * p.x - cx * p.vx;
      p.vx += ax * dt;
      p.x += p.vx * dt;

      setPullY(p.y);
      setSwingX(p.x);

      const settled =
        Math.abs(p.y) < 0.15 &&
        Math.abs(p.vy) < 0.8 &&
        Math.abs(p.x) < 0.15 &&
        Math.abs(p.vx) < 0.8;

      if (settled) {
        posRef.current = { y: 0, vy: 0, x: 0, vx: 0 };
        setPullY(0);
        setSwingX(0);
        springRafRef.current = null;
        return;
      }

      springRafRef.current = window.requestAnimationFrame(step);
    };

    springRafRef.current = window.requestAnimationFrame(step);
  }, [stopSpring]);

  const getBulbOrigin = useCallback(() => {
    const rect = bulbRef.current?.getBoundingClientRect();
    if (!rect) return undefined;
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }, []);

  const activateSwitch = useCallback(() => {
    try {
      navigator.vibrate?.(14);
    } catch {
      // ignore if unsupported
    }
    toggleTheme(getBulbOrigin());
  }, [getBulbOrigin, toggleTheme]);

  // Elastic drag resistance curve past the activation threshold
  const mapDragY = useCallback(
    (rawDy: number) => {
      if (rawDy <= 0) return 0;
      if (rawDy <= cfg.threshold) return rawDy;
      const excess = rawDy - cfg.threshold;
      const resisted = Math.log1p(excess / 18) * 18;
      return Math.min(cfg.maxPull, cfg.threshold + resisted);
    },
    [cfg.maxPull, cfg.threshold],
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    stopSpring();
    if (hintTimerRef.current !== null) {
      window.clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setHintShortPull(false);
    setIsDragging(true);
    setPassedThreshold(false);
    triggeredInDragRef.current = false;
    dragStartRef.current = { x: e.clientX, y: e.clientY };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore unsupported capture
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (!isDragging || !dragStartRef.current) return;

    const rawDy = e.clientY - dragStartRef.current.y;
    const rawDx = e.clientX - dragStartRef.current.x;

    const elasticY = mapDragY(rawDy);
    const clampedX = Math.max(-28, Math.min(28, rawDx * 0.65));

    posRef.current = { y: elasticY, vy: 0, x: clampedX, vx: 0 };
    setPullY(elasticY);
    setSwingX(clampedX);

    if (rawDy >= cfg.threshold && !triggeredInDragRef.current) {
      triggeredInDragRef.current = true;
      setPassedThreshold(true);
      activateSwitch();
    } else if (rawDy < cfg.threshold * 0.85 && !triggeredInDragRef.current) {
      setPassedThreshold(false);
    }
  };

  const finishDrag = useCallback(
    (allowHint: boolean) => {
      if (!dragStartRef.current && !isDragging) return;
      const didTrigger = triggeredInDragRef.current;
      const pulledDist = posRef.current.y;

      dragStartRef.current = null;
      setIsDragging(false);
      setPassedThreshold(false);
      triggeredInDragRef.current = false;

      if (allowHint && !didTrigger && pulledDist < cfg.threshold) {
        setHintShortPull(true);
        if (hintTimerRef.current !== null) {
          window.clearTimeout(hintTimerRef.current);
        }
        hintTimerRef.current = window.setTimeout(() => {
          setHintShortPull(false);
        }, 1800);
      }

      // Give a tiny natural lateral kick if released straight down
      if (Math.abs(posRef.current.vx) < 2 && posRef.current.y > 10) {
        posRef.current.vx = (didTrigger ? 38 : 16) * (Math.random() > 0.5 ? 1 : -1);
      }

      runSpringBack();
    },
    [cfg.threshold, isDragging, runSpringBack],
  );

  // Full keyboard pull simulation on Enter / Space / ArrowDown
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    if (keyAnimatingRef.current) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      activateSwitch();
      return;
    }

    keyAnimatingRef.current = true;
    stopSpring();
    const targetPull = cfg.threshold + 6;
    posRef.current = { y: targetPull, vy: 0, x: 4, vx: 0 };
    setPullY(targetPull);
    setSwingX(4);
    setPassedThreshold(true);

    window.setTimeout(() => {
      activateSwitch();
      setPassedThreshold(false);
      posRef.current.vx = -34;
      runSpringBack();
      keyAnimatingRef.current = false;
    }, 170);
  };

  const progress = Math.max(0, Math.min(1, pullY / cfg.threshold));
  const cordLength = Math.max(12, cfg.baseCordLength + pullY);
  const swingDeg = Math.atan2(swingX, cordLength) * (180 / Math.PI) * 0.55;
  const shadeTiltDeg = swingDeg * 0.45;
  const handleScale = isDragging ? 1.12 : isHovered ? 1.07 : 1;

  const tooltipText = isDragging
    ? passedThreshold
      ? 'Release cord'
      : 'Keep pulling down...'
    : hintShortPull
      ? 'Pull down to switch'
      : 'Pull to change atmosphere';

  if (variant === 'panel') {
    return (
      <div className="relative flex items-center justify-between gap-3 rounded-xl border border-[#DFDDD5] bg-[#F5F4F0]/75 px-3.5 py-2.5 dark:border-[#242421] dark:bg-[#111110]">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#787770]">
            Atmosphere
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#141413] dark:text-[#F2F1EC]">
            {isLit ? 'Lamp on · Light' : 'Lamp off · Dark'}
          </p>
          <p className="mt-0.5 text-[10.5px] text-[#8B887F] dark:text-[#6E6D66]">
            {isDragging
              ? passedThreshold
                ? 'Switched!'
                : 'Pull cord further'
              : hintShortPull
                ? 'Drag handle downward'
                : 'Pull to change atmosphere'}
          </p>
        </div>

        {/* Miniature real draggable hanging pull-cord lamp */}
        <div className="relative flex flex-col items-center shrink-0 w-12 h-[82px] -my-2.5 overflow-visible">
          {/* Mount cap */}
          <span
            aria-hidden="true"
            className="block h-1 w-3.5 rounded-b-full bg-[#3A3832] dark:bg-[#4A4942]"
          />

          <div
            className="relative flex flex-col items-center origin-top"
            style={{ transform: `rotate(${shadeTiltDeg}deg)` }}
          >
            {/* Ceiling wire */}
            <span
              aria-hidden="true"
              className="block w-[1.25px] bg-[#6A675F] dark:bg-[#5E5D57]"
              style={{ height: cfg.dropWire }}
            />

            {/* Shade + bulb */}
            <span className="relative flex flex-col items-center">
              <span
                ref={bulbRef}
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 top-2 h-14 w-16 rounded-full transition-opacity duration-500 ${
                  isLit ? 'opacity-100' : 'opacity-0'
                }`}
                style={{
                  background:
                    'radial-gradient(circle, rgba(235,186,95,0.42) 0%, rgba(235,186,95,0.12) 48%, transparent 74%)',
                }}
              />
              <svg
                width={cfg.shadeW}
                height={cfg.shadeH}
                viewBox="0 0 42 22"
                fill="none"
                aria-hidden="true"
                className="relative z-10 overflow-visible"
              >
                <rect x="17" y="0" width="8" height="4" rx="1.5" className="fill-[#7D6C4F] dark:fill-[#4D4B45]" />
                <path
                  d="M4 18C4 9.5 11.4 3.5 21 3.5C30.6 3.5 38 9.5 38 18H4Z"
                  className="fill-[#252420] stroke-[#141413] dark:fill-[#1C1C1A] dark:stroke-[#3D3C37]"
                  strokeWidth="1.2"
                />
                <ellipse
                  cx="21"
                  cy="18"
                  rx="16.5"
                  ry="2.2"
                  className={`transition-colors duration-300 ${
                    isLit ? 'fill-[#F0C876]' : 'fill-[#282723]'
                  }`}
                />
                <circle
                  cx="21"
                  cy="19"
                  r="3.3"
                  className={`transition-colors duration-300 ${
                    isLit ? 'fill-[#FFF3D1]' : 'fill-[#3E3D38]'
                  }`}
                />
              </svg>

              {/* Draggable vertical cord + weighted brass fob */}
              <div
                className="relative z-20 flex flex-col items-center origin-top"
                style={{ transform: `rotate(${swingDeg}deg)` }}
              >
                <span
                  aria-hidden="true"
                  className="block w-[1.5px] bg-[#6E685C] dark:bg-[#8E8C84]"
                  style={{ height: cordLength }}
                />

                {/* Threshold micro-guide line visible while pulling */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-5 h-px bg-[#9A5B13]/50 dark:bg-[#DFA046]/50 transition-opacity duration-150 ${
                    isDragging ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={{ top: cfg.baseCordLength + cfg.threshold }}
                />

                <button
                  type="button"
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={() => finishDrag(true)}
                  onPointerCancel={() => finishDrag(false)}
                  onLostPointerCapture={() => finishDrag(false)}
                  onKeyDown={handleKeyDown}
                  onPointerEnter={() => setIsHovered(true)}
                  onPointerLeave={() => setIsHovered(false)}
                  onFocus={() => setIsHovered(true)}
                  onBlur={() => setIsHovered(false)}
                  aria-label="Pull cord down to change atmosphere"
                  aria-pressed={isDark}
                  title="Pull to change atmosphere"
                  className={`relative -mt-3 flex h-11 w-11 items-center justify-center rounded-full touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8893D] ${
                    isDragging ? 'cursor-grabbing' : 'cursor-grab'
                  }`}
                >
                  <span
                    className={`flex flex-col items-center transition-colors ${
                      passedThreshold
                        ? 'text-[#D99B3D]'
                        : isHovered || isDragging
                          ? 'text-[#B8893D]'
                          : 'text-[#8C7549] dark:text-[#7E7B73]'
                    }`}
                    style={{ transform: `scale(${handleScale})` }}
                  >
                    <span className="block h-1.5 w-1 rounded-t-sm bg-current" />
                    <span className="block h-3.5 w-2.5 rounded-full border border-[#5B4B2E]/50 bg-current shadow-xs dark:border-[#111110]/60" />
                  </span>
                </button>
              </div>
            </span>
          </div>
        </div>
      </div>
    );
  }

  const isCompact = variant === 'compact';

  return (
    <div
      className={`relative inline-flex flex-col items-center select-none ${
        isCompact ? 'w-12' : 'w-16'
      }`}
    >
      {/* Ceiling anchor fixture */}
      <span
        aria-hidden="true"
        className={`block rounded-b-full bg-[#2E2D29] dark:bg-[#3F3E39] ${
          isCompact ? 'h-1 w-3.5' : 'h-1.5 w-5'
        }`}
      />

      {/* Pendant assembly */}
      <div
        className="relative flex flex-col items-center origin-top"
        style={{ transform: `rotate(${shadeTiltDeg}deg)` }}
      >
        {/* Top drop stem */}
        <span
          aria-hidden="true"
          className="block w-[1.5px] bg-[#6A675F] dark:bg-[#5E5D57]"
          style={{ height: cfg.dropWire }}
        />

        {/* Shade + bulb + light cone */}
        <span className="relative flex flex-col items-center">
          {/* Warm glow cone ONLY when lamp is illuminated (Light mode) */}
          <span
            ref={bulbRef}
            aria-hidden="true"
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full transition-all duration-500 ${
              isCompact ? 'top-2 h-16 w-20' : 'top-3 h-28 w-36'
            } ${isLit ? 'opacity-100 scale-100' : 'opacity-0 scale-75'}`}
            style={{
              background: isLit
                ? 'radial-gradient(circle, rgba(235,186,95,0.34) 0%, rgba(235,186,95,0.12) 42%, transparent 74%)'
                : 'transparent',
            }}
          />

          <svg
            width={cfg.shadeW}
            height={cfg.shadeH}
            viewBox="0 0 42 22"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            className="relative z-10 overflow-visible"
          >
            {/* Brass socket collar */}
            <rect
              x="17"
              y="0"
              width="8"
              height="4"
              rx="1.5"
              className={`transition-colors duration-300 ${
                isLit ? 'fill-[#9A7B47]' : 'fill-[#484742]'
              }`}
            />
            {/* Dome shade */}
            <path
              d="M4 18C4 9.5 11.4 3.5 21 3.5C30.6 3.5 38 9.5 38 18H4Z"
              className={`transition-colors duration-300 ${
                isLit
                  ? 'fill-[#23221E] stroke-[#141413]'
                  : 'fill-[#1B1B19] stroke-[#3B3A35]'
              }`}
              strokeWidth="1.2"
            />
            {/* Inner reflector */}
            <ellipse
              cx="21"
              cy="18"
              rx="16.5"
              ry="2.2"
              className={`transition-colors duration-300 ${
                isLit ? 'fill-[#F2CA78]' : 'fill-[#262522]'
              }`}
            />
            {/* Filament bulb */}
            <circle
              cx="21"
              cy="19"
              r="3.4"
              className={`transition-colors duration-300 ${
                isLit ? 'fill-[#FFF5D8]' : 'fill-[#3D3C37]'
              }`}
            />
          </svg>

          {/* Real long vertical pull cord & draggable weighted fob */}
          <div
            className="relative z-20 flex flex-col items-center origin-top"
            style={{ transform: `rotate(${swingDeg}deg)` }}
          >
            {/* Visually distinct thin pull cord */}
            <span
              aria-hidden="true"
              className={`block w-[1.5px] transition-colors ${
                isDragging
                  ? 'bg-[#9A5B13] dark:bg-[#DFA046]'
                  : 'bg-[#6F695D] dark:bg-[#8E8C84]'
              }`}
              style={{ height: cordLength }}
            />

            {/* Subtle activation threshold guide tick while dragging */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 -translate-x-1/2 flex items-center gap-1 transition-opacity duration-150 ${
                isDragging ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ top: cfg.baseCordLength + cfg.threshold }}
            >
              <span
                className={`block h-px w-6 transition-colors ${
                  passedThreshold
                    ? 'bg-[#B8893D] dark:bg-[#F2CA78]'
                    : 'bg-[#7D7A71]/45 dark:bg-[#787770]/55'
                }`}
              />
            </span>

            {/* Generous touch target around weighted pull handle */}
            <button
              type="button"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={() => finishDrag(true)}
              onPointerCancel={() => finishDrag(false)}
              onLostPointerCapture={() => finishDrag(false)}
              onKeyDown={handleKeyDown}
              onPointerEnter={() => setIsHovered(true)}
              onPointerLeave={() => setIsHovered(false)}
              onFocus={() => setIsHovered(true)}
              onBlur={() => setIsHovered(false)}
              aria-label={
                isLit
                  ? 'Pull cord down to turn lamp off and enter dark mode'
                  : 'Pull cord down to turn lamp on and enter light mode'
              }
              aria-pressed={isDark}
              className={`group relative -mt-3.5 flex h-11 w-11 items-center justify-center rounded-full touch-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8893D] ${
                isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              {/* Subtle radial threshold ring while dragging */}
              {isDragging && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-1.5 rounded-full border border-[#B8893D]/45 transition-transform duration-100"
                  style={{
                    transform: `scale(${0.75 + progress * 0.45})`,
                    opacity: 0.3 + progress * 0.7,
                  }}
                />
              )}

              {/* Sculpted weighted metallic pull fob */}
              <span
                className={`flex flex-col items-center transition-all duration-150 ${
                  passedThreshold
                    ? 'text-[#D99B3D] dark:text-[#F5CC7B]'
                    : isHovered || isDragging
                      ? 'text-[#B5863A] dark:text-[#DFA046]'
                      : isLit
                        ? 'text-[#8C7447]'
                        : 'text-[#8B8980]'
                }`}
                style={{ transform: `scale(${handleScale})` }}
              >
                <span className="block h-1.5 w-[4px] rounded-t-sm bg-current" />
                <span
                  className={`block rounded-full border shadow-sm ${
                    isCompact ? 'h-3.5 w-2.5' : 'h-4.5 w-3'
                  } border-[#4A3D26]/45 bg-current dark:border-[#0B0B0A]/60`}
                />
              </span>
            </button>
          </div>
        </span>
      </div>

      {/* Contextual tooltip */}
      <span
        role="tooltip"
        className={`pointer-events-none absolute right-0 whitespace-nowrap rounded-full border px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] shadow-sm transition-all duration-200 z-40 ${
          isHovered || isDragging || hintShortPull
            ? 'opacity-100 translate-y-0 border-[#DFDDD5] bg-white text-[#141413] dark:border-[#2C2C29] dark:bg-[#171715] dark:text-[#F2F1EC]'
            : 'opacity-0 -translate-y-1 border-transparent bg-transparent text-transparent'
        }`}
        style={{
          top: isCompact ? `${cfg.dropWire + cfg.shadeH + cordLength + 24}px` : `${cfg.dropWire + cfg.shadeH + cordLength + 26}px`,
        }}
      >
        {tooltipText}
      </span>
    </div>
  );
}
