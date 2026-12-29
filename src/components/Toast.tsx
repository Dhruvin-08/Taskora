import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        const borderClass = isError
          ? 'border-red-200'
          : isSuccess
            ? 'border-emerald-200'
            : 'border-[#E2E2DC]';
        const Icon = isError ? AlertCircle : isSuccess ? CheckCircle2 : Info;
        const iconClass = isError
          ? 'text-red-600'
          : isSuccess
            ? 'text-emerald-600'
            : 'text-stone-600';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border ${borderClass} bg-white px-4 py-3 shadow-lg text-sm text-[#171715] transition-opacity`}
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} aria-hidden="true" />
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="text-stone-400 hover:text-stone-700 transition-colors p-0.5 -m-0.5 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171715]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
