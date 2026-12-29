export type AvatarId = 'arch' | 'orbit' | 'lamp' | 'monolith' | 'draft' | 'crescent';

export interface AvatarOption {
  id: AvatarId;
  label: string;
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'arch', label: 'Archway' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'lamp', label: 'Pendant' },
  { id: 'monolith', label: 'Balance' },
  { id: 'draft', label: 'Draft' },
  { id: 'crescent', label: 'Dusk' },
];

const STORAGE_PREFIX = 'taskflow-avatar:';

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function getDefaultAvatarId(seed: string): AvatarId {
  const index = hashString(seed || 'taskflow') % AVATAR_OPTIONS.length;
  return AVATAR_OPTIONS[index].id;
}

export function readStoredAvatarId(userKey: string, fallbackSeed: string): AvatarId {
  if (typeof window === 'undefined') return getDefaultAvatarId(fallbackSeed);
  try {
    const saved = window.localStorage.getItem(`${STORAGE_PREFIX}${userKey}`);
    if (saved && AVATAR_OPTIONS.some((opt) => opt.id === saved)) {
      return saved as AvatarId;
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultAvatarId(fallbackSeed);
}

export function writeStoredAvatarId(userKey: string, avatarId: AvatarId): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${userKey}`, avatarId);
  } catch {
    // ignore storage errors
  }
}

interface EditorialAvatarProps {
  avatarId: AvatarId;
  size?: number;
  className?: string;
}

/**
 * Handcrafted geometric avatars tailored to TaskFlow's editorial
 * alabaster, deep charcoal, obsidian, and warm tungsten-brass palette.
 */
export function EditorialAvatar({ avatarId, size = 44, className = '' }: EditorialAvatarProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#D8D5CC] bg-[#141413] dark:border-[#30302C] dark:bg-[#F2F1EC] ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="block h-full w-full"
      >
        {avatarId === 'arch' && (
          <>
            <rect width="64" height="64" className="fill-[#1A1917] dark:fill-[#EAE8E1]" />
            {/* Warm brass rising orb */}
            <circle cx="32" cy="24" r="9" className="fill-[#DFA046] dark:fill-[#9A5B13]" />
            {/* Architectural archway silhouette */}
            <path
              d="M14 64V36C14 26.059 22.059 18 32 18C41.941 18 50 26.059 50 36V64H40V38C40 33.582 36.418 30 32 30C27.582 30 24 33.582 24 38V64H14Z"
              className="fill-[#F5F4F0] dark:fill-[#141413]"
            />
            <line
              x1="12"
              y1="52"
              x2="52"
              y2="52"
              strokeWidth="1.5"
              className="stroke-[#1A1917]/20 dark:stroke-[#F5F4F0]/25"
            />
          </>
        )}

        {avatarId === 'orbit' && (
          <>
            <rect width="64" height="64" className="fill-[#ECEAE3] dark:fill-[#141413]" />
            {/* Subtle drafting crosshair */}
            <line
              x1="32"
              y1="8"
              x2="32"
              y2="56"
              strokeWidth="1"
              className="stroke-[#141413]/15 dark:stroke-[#F2F1EC]/15"
            />
            <line
              x1="8"
              y1="32"
              x2="56"
              y2="32"
              strokeWidth="1"
              className="stroke-[#141413]/15 dark:stroke-[#F2F1EC]/15"
            />
            {/* Concentric rings */}
            <circle
              cx="32"
              cy="32"
              r="21"
              strokeWidth="1.6"
              strokeDasharray="4 4"
              className="stroke-[#141413]/45 dark:stroke-[#F2F1EC]/40"
            />
            <circle
              cx="32"
              cy="32"
              r="13"
              strokeWidth="3.5"
              strokeDasharray="60 24"
              strokeLinecap="round"
              className="stroke-[#141413] dark:stroke-[#F2F1EC]"
            />
            <circle cx="32" cy="32" r="4.5" className="fill-[#9A5B13] dark:fill-[#DFA046]" />
            <circle cx="46" cy="18" r="2.5" className="fill-[#141413] dark:fill-[#F2F1EC]" />
          </>
        )}

        {avatarId === 'lamp' && (
          <>
            <rect width="64" height="64" className="fill-[#141413] dark:fill-[#171715]" />
            {/* Soft warm glow cone */}
            <path
              d="M20 27L6 64H58L44 27H20Z"
              className="fill-[#DFA046]/25"
            />
            {/* Wire & dome */}
            <line x1="32" y1="0" x2="32" y2="14" stroke="#8E8C84" strokeWidth="2" />
            <path
              d="M14 27C14 18.716 22.059 12 32 12C41.941 12 50 18.716 50 27H14Z"
              fill="#F5F4F0"
            />
            <ellipse cx="32" cy="27" rx="17" ry="2.6" fill="#F0C876" />
            <circle cx="32" cy="28.5" r="4.2" fill="#FFF6DC" />
            {/* Minimalist pull cord */}
            <line x1="40" y1="27" x2="40" y2="44" stroke="#A6A397" strokeWidth="1.2" />
            <circle cx="40" cy="46.5" r="2.8" fill="#DFA046" />
          </>
        )}

        {avatarId === 'monolith' && (
          <>
            <rect width="64" height="64" className="fill-[#E6E3DA] dark:fill-[#1C1C1A]" />
            {/* Bauhaus split composition */}
            <path d="M0 0H32V64H0V0Z" className="fill-[#141413] dark:fill-[#F2F1EC]" />
            <circle cx="32" cy="32" r="18" className="fill-[#9A5B13] dark:fill-[#DFA046]" />
            <path
              d="M32 14C22.059 14 14 22.059 14 32C14 41.941 22.059 50 32 50V14Z"
              className="fill-[#F5F4F0] dark:fill-[#0E0E0D]"
            />
            <circle cx="41" cy="24" r="3" className="fill-[#141413] dark:fill-[#0E0E0D]" />
          </>
        )}

        {avatarId === 'draft' && (
          <>
            <rect width="64" height="64" className="fill-[#F5F4F0] dark:fill-[#10100F]" />
            {/* Diagonal drafting rule grid */}
            <line x1="12" y1="20" x2="52" y2="20" strokeWidth="2.2" className="stroke-[#141413] dark:stroke-[#F2F1EC]" />
            <line x1="12" y1="30" x2="44" y2="30" strokeWidth="2.2" className="stroke-[#141413]/55 dark:stroke-[#F2F1EC]/55" />
            <line x1="12" y1="40" x2="36" y2="40" strokeWidth="2.2" className="stroke-[#141413]/30 dark:stroke-[#F2F1EC]/30" />
            {/* Warm brass index square & compass dot */}
            <rect
              x="40"
              y="36"
              width="12"
              height="12"
              rx="6"
              className="fill-[#9A5B13] dark:fill-[#DFA046]"
            />
            <circle cx="46" cy="42" r="2.2" className="fill-[#F5F4F0] dark:fill-[#10100F]" />
          </>
        )}

        {avatarId === 'crescent' && (
          <>
            <rect width="64" height="64" className="fill-[#0E0E0D] dark:fill-[#EAE8E1]" />
            {/* Minimal crescent moon */}
            <path
              d="M39.5 14C30.387 14 23 21.387 23 30.5C23 39.613 30.387 47 39.5 47C42.1 47 44.56 46.4 46.75 45.32C43.55 49.38 38.58 52 33 52C23.059 52 15 43.941 15 34C15 24.059 23.059 16 33 16C35.34 16 37.57 16.45 39.62 17.26C39.54 16.18 39.5 15.1 39.5 14Z"
              className="fill-[#F5F4F0] dark:fill-[#141413]"
            />
            {/* Warm brass star dot */}
            <circle cx="43" cy="24" r="3.6" className="fill-[#DFA046] dark:fill-[#9A5B13]" />
            <circle cx="38" cy="36" r="1.6" className="fill-[#8B887F]" />
          </>
        )}
      </svg>
    </span>
  );
}
