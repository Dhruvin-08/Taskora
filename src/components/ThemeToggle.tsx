import { PullLampToggle } from './PullLampToggle';

interface ThemeToggleProps {
  /** All variants render the physical draggable pull-cord lamp (zero segmented toggles). */
  variant?: 'pendant' | 'compact' | 'panel' | 'icon' | 'segmented' | 'lamp' | 'lamp-compact';
}

export function ThemeToggle({ variant = 'pendant' }: ThemeToggleProps) {
  if (variant === 'panel' || variant === 'segmented') {
    return <PullLampToggle variant="panel" />;
  }
  if (variant === 'compact' || variant === 'icon' || variant === 'lamp-compact') {
    return <PullLampToggle variant="compact" />;
  }
  return <PullLampToggle variant="pendant" />;
}
