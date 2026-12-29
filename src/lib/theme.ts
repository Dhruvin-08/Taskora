import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark';

export interface ThemeTransitionOrigin {
  x: number;
  y: number;
}

const STORAGE_KEY = 'taskflow-theme';
const THEME_EVENT = 'taskflow-theme-change';

function readStoredTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyThemeToDom(theme: ThemeMode): void {
  const root = document.documentElement;
  if (theme === 'dark') {
    root.classList.add('dark');
    root.style.colorScheme = 'dark';
  } else {
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

/**
 * Circular atmospheric transition originating from the exact lamp bulb coordinates.
 * Light -> Dark gently closes darkness inward/outward as the bulb switches off;
 * Dark -> Light spreads warm tungsten light across the interface as the bulb turns on.
 */
function runAtmosphericTransition(
  next: ThemeMode,
  origin: ThemeTransitionOrigin | undefined,
  onSwitch: () => void,
): void {
  if (prefersReducedMotion() || typeof document === 'undefined') {
    onSwitch();
    return;
  }

  const x = origin?.x ?? window.innerWidth - 64;
  const y = origin?.y ?? 48;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  );

  // Add subtle warm light halo pulse when switching from Dark -> Light
  if (next === 'light') {
    const halo = document.createElement('div');
    halo.setAttribute('aria-hidden', 'true');
    halo.style.position = 'fixed';
    halo.style.inset = '0';
    halo.style.zIndex = '9998';
    halo.style.pointerEvents = 'none';
    halo.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(246,204,118,0.28) 0%, rgba(246,204,118,0.08) 28%, transparent 62%)`;
    halo.style.opacity = '1';
    halo.style.transition = 'opacity 680ms ease-out';
    document.body.appendChild(halo);
    window.setTimeout(() => {
      halo.style.opacity = '0';
      window.setTimeout(() => halo.remove(), 700);
    }, 140);
  }

  const docWithVT = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
      finished: Promise<void>;
    };
  };

  if (typeof docWithVT.startViewTransition === 'function') {
    try {
      document.documentElement.classList.add('tf-lamp-vt');
      const transition = docWithVT.startViewTransition(() => {
        onSwitch();
      });

      transition.ready
        .then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 620,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        })
        .catch(() => {
          // ignore aborted transitions
        });

      transition.finished.finally(() => {
        document.documentElement.classList.remove('tf-lamp-vt');
      });
      return;
    } catch {
      document.documentElement.classList.remove('tf-lamp-vt');
    }
  }

  // Fallback overlay wave for browsers without View Transitions API
  const wave = document.createElement('div');
  wave.setAttribute('aria-hidden', 'true');
  wave.style.position = 'fixed';
  wave.style.inset = '0';
  wave.style.zIndex = '9999';
  wave.style.pointerEvents = 'none';
  wave.style.background =
    next === 'dark'
      ? `radial-gradient(circle at ${x}px ${y}px, rgba(8,8,8,0.85) 0%, rgba(8,8,8,0.35) 38%, transparent 74%)`
      : `radial-gradient(circle at ${x}px ${y}px, rgba(255,232,175,0.45) 0%, rgba(245,244,240,0.28) 38%, transparent 72%)`;
  wave.style.opacity = '0';
  wave.style.transition = 'opacity 420ms ease-out';
  document.body.appendChild(wave);

  requestAnimationFrame(() => {
    wave.style.opacity = '1';
  });

  window.setTimeout(() => {
    onSwitch();
    wave.style.opacity = '0';
    window.setTimeout(() => wave.remove(), 460);
  }, 160);
}

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(readStoredTheme);

  const commitTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
    applyThemeToDom(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent<ThemeMode>(THEME_EVENT, { detail: next }));
  }, []);

  const setTheme = useCallback(
    (next: ThemeMode, origin?: ThemeTransitionOrigin) => {
      if (next === readStoredTheme()) return;
      runAtmosphericTransition(next, origin, () => commitTheme(next));
    },
    [commitTheme],
  );

  const toggleTheme = useCallback(
    (origin?: ThemeTransitionOrigin) => {
      const next: ThemeMode = readStoredTheme() === 'dark' ? 'light' : 'dark';
      runAtmosphericTransition(next, origin, () => commitTheme(next));
    },
    [commitTheme],
  );

  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  useEffect(() => {
    const onCustom = (event: Event) => {
      const next = (event as CustomEvent<ThemeMode>).detail;
      if (next === 'light' || next === 'dark') {
        setThemeState(next);
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        const next: ThemeMode = event.newValue === 'dark' ? 'dark' : 'light';
        setThemeState(next);
        applyThemeToDom(next);
      }
    };
    window.addEventListener(THEME_EVENT, onCustom);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(THEME_EVENT, onCustom);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  return { theme, isDark: theme === 'dark', setTheme, toggleTheme };
}
