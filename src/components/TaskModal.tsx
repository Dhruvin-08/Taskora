import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import {
  PRIORITY_LABELS,
  STATUS_LABELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskDTO,
  type TaskPriority,
  type TaskStatus,
} from '../shared/validation';
import type { CreateTaskInput } from '../lib/api';
import { HoldToDeleteButton } from './HoldToDeleteButton';

interface TaskModalProps {
  mode: 'create' | 'edit';
  initialTask?: TaskDTO | null;
  onSave: (input: CreateTaskInput) => Promise<void>;
  onDelete?: (task: TaskDTO) => Promise<void>;
  onClose: () => void;
}

const PRIORITY_DOT_CLASS: Record<TaskPriority, string> = {
  low: 'bg-[#A6A397] dark:bg-[#6E6D66]',
  medium: 'bg-[#9A5B13] dark:bg-[#DFA046]',
  high: 'bg-[#B42318] dark:bg-[#E55A52]',
};

export function TaskModal({ mode, initialTask, onSave, onDelete, onClose }: TaskModalProps) {
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? 'pending');
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const busy = isSaving || isDeleting;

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
      if (event.key === 'Escape' && !busy) {
        requestClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, requestClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Give your task a title so you can spot it later.');
      return;
    }
    if (trimmedTitle.length > 160) {
      setError('Task title must be 160 characters or fewer.');
      return;
    }
    if (description.trim().length > 2000) {
      setError('Description must be 2000 characters or fewer.');
      return;
    }

    setError(null);
    setIsSaving(true);
    try {
      await onSave({
        title: trimmedTitle,
        description: description.trim(),
        priority,
        status,
        dueDate: dueDate.trim() ? dueDate.trim() : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save task. Please try again.');
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!initialTask || !onDelete) return;
    setError(null);
    setIsDeleting(true);
    try {
      await onDelete(initialTask);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete task. Please try again.');
      setIsDeleting(false);
    }
  };

  return (
    <div
      className={`${
        isClosing ? 'animate-backdrop-exit pointer-events-none' : 'animate-backdrop-enter'
      } fixed inset-0 z-50 flex items-center justify-center bg-[#080808]/55 dark:bg-black/80 p-4 backdrop-blur-[4px] overflow-y-auto`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          requestClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-heading"
        className={`${
          isClosing ? 'animate-modal-exit' : 'animate-modal-enter'
        } my-auto w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-[#DFDDD5] bg-[#F5F4F0] shadow-2xl dark:border-[#262624] dark:bg-[#111110]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#DFDDD5] px-6 py-5 dark:border-[#20201E]">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8B887F] dark:text-[#6E6D66]">
              {mode === 'create' ? 'Add entry' : 'Edit entry'}
            </p>
            <h2
              id="task-modal-heading"
              className="mt-1 font-editorial text-3xl font-normal tracking-[-0.02em] leading-none text-[#141413] dark:text-[#F2F1EC]"
            >
              {mode === 'create' ? (
                <>
                  New <span className="italic">task</span>
                </>
              ) : (
                <>
                  Refine <span className="italic">task</span>
                </>
              )}
            </h2>
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={busy}
            aria-label="Close dialog"
            className="btn-spring inline-flex h-8.5 w-8.5 items-center justify-center rounded-full border border-[#DFDDD5] text-[#66635B] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 cursor-pointer dark:border-[#2A2A27] dark:text-[#989790] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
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
              htmlFor="task-title"
              className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C]"
            >
              Title <span className="text-[#B42318] dark:text-[#E55A52]">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="What needs your focus?"
              maxLength={160}
              required
              autoFocus
              className="w-full h-11 bg-transparent border-b border-[#CFCBC0] px-0 text-[16px] font-medium text-[#141413] placeholder:font-normal placeholder:text-[#96938A] transition-colors focus:border-[#141413] focus:outline-none dark:border-[#2C2C29] dark:text-[#F2F1EC] dark:placeholder:text-[#5F5E57] dark:focus:border-[#F2F1EC]"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C] mb-1.5"
            >
              Notes
            </label>
            <textarea
              id="task-description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, rough outline, or next step..."
              maxLength={2000}
              className="w-full rounded-xl border border-[#DFDDD5] bg-white/75 px-3.5 py-2.5 text-sm text-[#141413] placeholder:text-[#96938A] transition-colors focus:bg-white focus:border-[#141413] focus:outline-none resize-y dark:border-[#262624] dark:bg-[#0B0B0A] dark:text-[#F2F1EC] dark:placeholder:text-[#5F5E57] dark:focus:border-[#F2F1EC]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <fieldset>
              <legend className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C] mb-2">
                Priority
              </legend>
              <div className="grid grid-cols-3 gap-1 rounded-full border border-[#DFDDD5] bg-[#ECEAE2] p-0.5 dark:border-[#262624] dark:bg-[#0B0B0A]">
                {TASK_PRIORITIES.map((p) => {
                  const selected = priority === p;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPriority(p)}
                      aria-pressed={selected}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-white text-[#141413] shadow-xs dark:bg-[#232320] dark:text-[#F2F1EC]'
                          : 'text-[#6A675F] hover:text-[#141413] dark:text-[#8A8982] dark:hover:text-[#F2F1EC]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full shrink-0 ${PRIORITY_DOT_CLASS[p]}`}
                        aria-hidden="true"
                      />
                      <span>{PRIORITY_LABELS[p]}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="task-due-date"
                className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C] mb-2"
              >
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 rounded-full border border-[#DFDDD5] bg-white/75 px-3.5 text-xs text-[#141413] font-mono tabular-nums transition-colors focus:border-[#141413] focus:outline-none dark:border-[#262624] dark:bg-[#0B0B0A] dark:text-[#F2F1EC] dark:focus:border-[#F2F1EC]"
              />
            </div>
          </div>

          <fieldset>
            <legend className="block font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#7D7A71] dark:text-[#84837C] mb-2">
              Status
            </legend>
            <div className="grid grid-cols-3 gap-1 rounded-full border border-[#DFDDD5] bg-[#ECEAE2] p-0.5 dark:border-[#262624] dark:bg-[#0B0B0A]">
              {TASK_STATUSES.map((s) => {
                const selected = status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatus(s)}
                    aria-pressed={selected}
                    className={`inline-flex h-8 items-center justify-center rounded-full px-2 text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                      selected
                        ? 'bg-[#141413] text-[#F5F4F0] shadow-xs dark:bg-[#F2F1EC] dark:text-[#080808]'
                        : 'text-[#6A675F] hover:text-[#141413] dark:text-[#8A8982] dark:hover:text-[#F2F1EC]'
                    }`}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-start justify-between gap-3 border-t border-[#DFDDD5] dark:border-[#20201E] pt-5">
            {mode === 'edit' && initialTask && onDelete ? (
              <HoldToDeleteButton
                variant="modal"
                durationMs={3000}
                disabled={isSaving}
                isDeleting={isDeleting}
                label="Hold to delete"
                ariaLabel={`Hold for 3 seconds to delete "${initialTask.title}"`}
                onConfirm={handleDelete}
              />
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={requestClose}
                disabled={busy}
                className="btn-spring inline-flex h-10 items-center justify-center rounded-full border border-[#DFDDD5] px-4 text-sm font-medium text-[#5E5B53] hover:border-[#141413] hover:text-[#141413] disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-[#2C2C29] dark:text-[#A5A49D] dark:hover:border-[#F2F1EC] dark:hover:text-[#F2F1EC]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="btn-spring inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#141413] px-5 text-sm font-semibold text-[#F5F4F0] hover:bg-[#2A2A27] disabled:opacity-60 whitespace-nowrap cursor-pointer dark:bg-[#F2F1EC] dark:text-[#080808] dark:hover:bg-[#E1E0D9]"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {isSaving
                    ? mode === 'create'
                      ? 'Adding...'
                      : 'Saving...'
                    : mode === 'create'
                      ? 'Add task'
                      : 'Save changes'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
