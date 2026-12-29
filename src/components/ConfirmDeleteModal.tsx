import { useCallback, useEffect, useRef, useState } from 'react';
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
  const [isClosing, setIsClosing] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const requestCancel = useCallback(() => {
    if (isClosing) return;
    setIsClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      onCancel();
    }, 175);
  }, [isClosing, onCancel]);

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
      if (event.key === 'Escape' && !isDeleting) {
        requestCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDeleting, requestCancel]);

  return (
    <div
      className={`${
        isClosing ? 'animate-backdrop-exit pointer-events-none' : 'animate-backdrop-enter'
      } fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/55 dark:bg-black/80 p-4 backdrop-blur-[4px] overflow-y-auto`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isDeleting) {
          requestCancel();
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-task-title"
        aria-describedby="delete-task-desc"
        className={`${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } my-auto w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl border border-[#DFDDD5] bg-[#F5F4F0] p-6 shadow-2xl dark:border-[#262624] dark:bg-[#111110]`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#B42318]/25 bg-[#FEF2F2] text-[#B42318] dark:border-[#E55A52]/35 dark:bg-[#211212] dark:text-[#F49A95]">
              <Trash2 className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <h2
              id="delete-task-title"
              className="font-editorial text-2xl font-normal tracking-[-0.02em] text-[#141413] dark:text-[#F2F1EC]"
            >
              Remove <span className="italic">this task?</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={requestCancel}
            disabled={isDeleting}
            aria-label="Close dialog"
            className="btn-spring inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-[#DFDDD5] text-[#66635B] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 cursor-pointer dark:border-[#2A2A27] dark:text-[#989790] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p
          id="delete-task-desc"
          className="mt-4 text-sm leading-relaxed text-[#5E5B53] dark:text-[#989790]"
        >
          You&apos;re about to permanently remove{' '}
          <span className="font-semibold text-[#141413] dark:text-[#F2F1EC]">
            &ldquo;{taskTitle}&rdquo;
          </span>
          . Press and hold the button below for three full seconds to confirm.
        </p>

        <div className="mt-6 flex items-start justify-between gap-3 pt-4 border-t border-[#DFDDD5] dark:border-[#20201E]">
          <button
            type="button"
            onClick={requestCancel}
            disabled={isDeleting}
            className="btn-spring inline-flex h-10 items-center justify-center rounded-full border border-[#DFDDD5] px-4 text-sm font-medium text-[#5E5B53] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-[#2C2C29] dark:text-[#A5A49D] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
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
