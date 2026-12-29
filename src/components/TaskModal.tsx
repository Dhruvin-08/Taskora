import { useEffect, useState, type FormEvent } from 'react';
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

export function TaskModal({ mode, initialTask, onSave, onDelete, onClose }: TaskModalProps) {
  const [title, setTitle] = useState(initialTask?.title ?? '');
  const [description, setDescription] = useState(initialTask?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(initialTask?.priority ?? 'medium');
  const [status, setStatus] = useState<TaskStatus>(initialTask?.status ?? 'pending');
  const [dueDate, setDueDate] = useState(initialTask?.dueDate ?? '');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const busy = isSaving || isDeleting;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#171715]/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-heading"
        className="w-full max-w-lg rounded-2xl border border-[#E5E5DF] bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-[#ECECE6] px-6 py-4 bg-[#FAFAF8]">
          <div>
            <h2
              id="task-modal-heading"
              className="font-display text-lg font-semibold tracking-tight text-[#171715]"
            >
              {mode === 'create' ? 'New task' : 'Edit task'}
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {mode === 'create'
                ? 'Capture what needs doing, set a priority, and pick a due date.'
                : 'Update details or hold the delete button for 3s to remove it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close dialog"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200/60 hover:text-stone-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="block text-sm font-medium text-stone-700 mb-1.5"
            >
              Title <span className="text-red-600">*</span>
            </label>
            <input
              id="task-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Wrap up Q1 launch checklist"
              maxLength={160}
              required
              autoFocus
              className="w-full h-11 rounded-lg border border-[#D8D8D0] bg-white px-3.5 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
            />
          </div>

          <div>
            <label
              htmlFor="task-description"
              className="block text-sm font-medium text-stone-700 mb-1.5"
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
              className="w-full rounded-lg border border-[#D8D8D0] bg-white px-3.5 py-2.5 text-sm text-[#171715] placeholder:text-stone-400 focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10 resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label
                htmlFor="task-priority"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Priority
              </label>
              <select
                id="task-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full h-10 rounded-lg border border-[#D8D8D0] bg-white px-3 text-sm text-[#171715] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-status"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full h-10 rounded-lg border border-[#D8D8D0] bg-white px-3 text-sm text-[#171715] focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-due-date"
                className="block text-sm font-medium text-stone-700 mb-1.5"
              >
                Due date
              </label>
              <input
                id="task-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 rounded-lg border border-[#D8D8D0] bg-white px-3 text-sm text-[#171715] font-mono tabular-nums focus:border-[#171715] focus:outline-none focus:ring-2 focus:ring-[#171715]/10"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-3 border-t border-[#ECECE6] pt-4">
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
                onClick={onClose}
                disabled={busy}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#E2E2DC] bg-white px-4 text-sm font-medium text-stone-700 hover:bg-stone-50 transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#171715] px-5 text-sm font-semibold text-white hover:bg-[#2C2C28] transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>
                  {isSaving
                    ? mode === 'create'
                      ? 'Adding...'
                      : 'Saving...'
                    : mode === 'create'
                      ? 'Add Task'
                      : 'Save Changes'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
