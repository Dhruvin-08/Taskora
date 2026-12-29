import { useEffect, useState, type FormEvent } from 'react';
import { Loader2, LogOut, X } from 'lucide-react';
import type { UserProfileDTO } from '../shared/validation';
import { formatMemberDate, getInitials } from '../lib/date';

interface AccountModalProps {
  profile: UserProfileDTO;
  onSaveName: (fullName: string) => Promise<void>;
  onLogout: () => Promise<void>;
  onClose: () => void;
}

export function AccountModal({ profile, onSaveName, onLogout, onClose }: AccountModalProps) {
  const [fullName, setFullName] = useState(profile.fullName);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving && !isSigningOut) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSaving, isSigningOut, onClose]);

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
      onClose();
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving && !isSigningOut) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        className="w-full max-w-md rounded-2xl border border-[#E5E5DF] bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#ECECE6] bg-[#FAFAF8] px-6 py-4">
          <h2
            id="account-modal-title"
            className="font-display text-lg font-semibold tracking-tight text-[#171715]"
          >
            Your account
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || isSigningOut}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200/60 hover:text-stone-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#171715] font-display text-sm font-semibold text-white">
              {getInitials(profile.fullName)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#171715]">{profile.fullName}</p>
              <p className="truncate text-xs text-stone-500">{profile.email}</p>
              <p className="text-xs text-stone-400 mt-0.5 font-mono tabular-nums">
                Joined {formatMemberDate(profile.createdAt)}
              </p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="account-full-name" className="block text-sm font-medium text-stone-700 mb-1.5">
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
              className="w-full h-10 rounded-lg border border-[#D8D8D0] bg-white px-3 text-sm text-[#171715] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
            />
          </div>

          <div>
            <label htmlFor="account-email" className="block text-sm font-medium text-stone-700 mb-1.5">
              Email address
            </label>
            <input
              id="account-email"
              type="email"
              value={profile.email}
              readOnly
              disabled
              className="w-full h-10 rounded-lg border border-[#E5E5DF] bg-[#F7F7F4] px-3 text-sm text-stone-500 cursor-not-allowed"
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#ECECE6] pt-4 gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut || isSaving}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#E2E2DC] bg-white px-3.5 text-sm font-medium text-stone-700 hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isSigningOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Sign out</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving || isSigningOut}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E2E2DC] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || isSigningOut || fullName.trim() === profile.fullName}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#171715] px-4 text-sm font-semibold text-white hover:bg-[#2C2C28] transition-colors disabled:opacity-50 whitespace-nowrap"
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
