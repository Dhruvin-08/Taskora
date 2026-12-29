export function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDueDate(isoDate: string | null): {
  label: string;
  state: 'none' | 'overdue' | 'today' | 'upcoming' | 'normal';
} {
  if (!isoDate) {
    return { label: 'No due date', state: 'none' };
  }

  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return { label: isoDate, state: 'normal' };
  }

  const [year, month, day] = parts;
  const due = new Date(year, month - 1, day);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((due.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));

  const formatted = due.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(year !== today.getFullYear() ? { year: 'numeric' } : {}),
  });

  if (diffDays < 0) {
    return { label: `${formatted} · Overdue`, state: 'overdue' };
  }
  if (diffDays === 0) {
    return { label: `${formatted} · Today`, state: 'today' };
  }
  if (diffDays === 1) {
    return { label: `${formatted} · Tomorrow`, state: 'upcoming' };
  }
  if (diffDays <= 7) {
    return { label: formatted, state: 'upcoming' };
  }
  return { label: formatted, state: 'normal' };
}

export function formatMemberDate(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return 'Recently joined';
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'TF';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
