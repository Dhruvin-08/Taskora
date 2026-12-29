import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, LogOut, X } from 'lucide-react';
import type { UserProfileDTO } from '../shared/validation';
import { formatMemberDate } from '../lib/date';
import { PullLampToggle } from './PullLampToggle';
import { AVATAR_OPTIONS, EditorialAvatar, type AvatarId } from './EditorialAvatar';

interface AccountModalProps {
  profile: UserProfileDTO;
  avatarId: AvatarId;
  onAvatarChange: (next: AvatarId) => void;
  onSaveName: (fullName: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
}

export function AccountModal({
  profile,
  avatarId,
  onAvatarChange,
  onSaveName,
  onLogout,
  onClose,
}: AccountModalProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const requestClose = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onClose();
    }, 175);
  }, [isClosing, onClose]);

  useEffect(() => {
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      previousFocusRef.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving && !isSigningOut) {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving, isSigningOut, requestClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (trimmed.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onSaveName(trimmed);
      requestClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await onLogout();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div
      className={`${
        isClosing ? 'animate-backdrop-exit pointer-events-none' : 'animate-backdrop-enter'
      } fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/55 dark:bg-black/80 p-4 backdrop-blur-[4px] overflow-y-auto`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving && !isSigningOut) {
          requestClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className={`${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } my-auto w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-[#DFDDD5] bg-[#F5F4F0] shadow-2xl dark:border-[#262624] dark:bg-[#111110]`}
      >
        <div className="flex items-start justify-between border-b border-[#DFDDD5] px-6 py-5 dark:border-[#20201E]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8B887F] dark:text-[#6E6D66]">
              Preferences
            </p>
            <h2
              id="account-modal-title"
              className="mt-1 font-editorial text-3xl font-normal tracking-[-0.02em] leading-none text-[#141413] dark:text-[#F2F1EC]"
            >
              Your <span className="italic">account</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={isSaving || isSigningOut}
            aria-label="Close dialog"
            className="btn-spring inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-[#DFDDD5] text-[#66635B] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 cursor-pointer dark:border-[#2A2A27] dark:text-[#989790] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="flex items-center gap-3.5">
            <EditorialAvatar avatarId={avatarId} size={52} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#141413] dark:text-[#F2F1EC]">
                {profile.fullName}
              </p>
              <p className="truncate text-xs text-[#6A675F] dark:text-[#94938C]">{profile.email}</p>
              <p className="text-[11px] text-[#8B887F] dark:text-[#6E6D66] mt-0.5 font-mono tabular-nums">
                Joined {formatMemberDate(profile.createdAt)}
              </p>
            </div>
          </div>

          <fieldset>
            <legend className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C] mb-2">
              Avatar
            </legend>
            <div className="grid grid-cols-6 gap-2">
              {AVATAR_OPTIONS.map((option) => {
                const selected = option.id === avatarId;
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => onAvatarChange(option.id)}
                    aria-pressed={selected}
                    aria-label={`Select ${option.label} avatar`}
                    title={option.label}
                    className={`btn-spring group flex flex-col items-center gap-1 rounded-xl p-1 transition-all cursor-pointer ${
                      selected
                        ? 'bg-[#141413]/[0.07] ring-1.5 ring-[#141413] dark:bg-[#F2F1EC]/[0.09] dark:ring-[#F2F1EC]'
                        : 'hover:bg-[#141413]/[0.04] dark:hover:bg-[#F2F1EC]/[0.05]'
                    }`}
                  >
                    <EditorialAvatar
                      avatarId={option.id}
                      size={36}
                      className={selected ? 'scale-105' : 'opacity-80 group-hover:opacity-100'}
                    />
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <div
              role="alert"
              className="border-l-2 border-[#B42318] bg-[#FEF2F2] px-3.5 py-2.5 text-sm text-[#991B1B] dark:border-[#E55A52] dark:bg-[#1E1010] dark:text-[#FCA5A5]"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="account-full-name"
              className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
            >
              Display name
            </label>
            <input
              id="account-full-name"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError(null);
              }}
              maxLength={120}
              required
              className="w-full h-10 bg-transparent border-b border-[#CFCBC0] px-0 text-sm text-[#141413] transition-colors focus:border-[#141413] focus:outline-none dark:border-[#2C2C29] dark:text-[#F2F1EC] dark:focus:border-[#F2F1EC]"
            />
          </div>

          <div>
            <label
              htmlFor="account-email"
              className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
            >
              Email address
            </label>
            <input
              id="account-email"
              type="email"
              value={profile.email}
              readOnly
              disabled
              className="w-full h-10 bg-transparent border-b border-[#E3E1D8] px-0 text-sm text-[#8B887F] cursor-not-allowed dark:border-[#1E1E1C] dark:text-[#6E6D66]"
            />
          </div>

          <div className="pt-1 pb-2 overflow-visible">
            <PullLampToggle variant="panel" />
          </div>

          <div className="flex items-center justify-between border-t border-[#DFDDD5] dark:border-[#20201E] pt-5 gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut || isSaving}
              className="btn-spring inline-flex h-10 items-center gap-2 rounded-full border border-[#DFDDD5] px-4 text-xs font-medium text-[#5E5B53] hover:border-[#B42318]/40 hover:bg-[#FEF2F2] hover:text-[#991B1B] disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-[#2C2C29] dark:text-[#A5A49D] dark:hover:border-[#E55A52]/40 dark:hover:bg-[#211212] dark:hover:text-[#FCA5A5]"
            >
              {isSigningOut ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Sign out</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={requestClose}
                disabled={isSaving || isSigningOut}
                className="btn-spring inline-flex h-10 items-center justify-center rounded-full border border-[#DFDDD5] px-4 text-sm font-medium text-[#5E5B53] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-[#2C2C29] dark:text-[#A5A49D] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isSigningOut || fullName.trim() === profile.fullName}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#141413] px-5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2A2A27] transition-colors disabled:opacity-45 whitespace-nowrap cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>Save</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
