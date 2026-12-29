import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { HoldToDeleteButton } from './HoldToDeleteButton';

interface ConfirmDeleteModalProps {
  taskTitle: string;
  isDeleting: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDeleteModal({
  taskTitle,
  isDeleting,
  onConfirm,
  onCancel,
}: ConfirmDeleteModalProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isDeleting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDeleting, onCancel]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          onCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-task-title"
        aria-describedby="delete-task-desc"
        className="w-full max-w-md rounded-2xl border border-[#E5E5DF] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-600">
              <Trash2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2
              id="delete-task-title"
              className="font-display text-lg font-semibold tracking-tight text-[#171715]"
            >
              Remove this task?
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p id="delete-task-desc" className="mt-4 text-sm leading-relaxed text-stone-600">
          You&apos;re about to permanently remove{' '}
          <span className="font-semibold text-[#171715]">&ldquo;{taskTitle}&rdquo;</span> from
          your workspace. To make sure it&apos;s intentional, press and hold the button below for
          three full seconds.
        </p>

        <div className="mt-6 flex items-start justify-between gap-3 pt-4 border-t border-stone-100">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E2E2DC] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
          >
            Keep it
          </button>
          <HoldToDeleteButton
            variant="modal"
            durationMs={3000}
            isDeleting={isDeleting}
            label="Hold to delete"
            ariaLabel={`Hold for 3 seconds to permanently delete "${taskTitle}"`}
            onConfirm={onConfirm}
          />
        </div>
      </div>
    </div>
  );
}
