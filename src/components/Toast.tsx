import { AlertCircle, Check, Info, X } from 'lucide-react';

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
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 w-full max-w-xs sm:max-w-sm px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isSuccess = toast.type === 'success';
        const surfaceClass = isError
          ? 'border-[#B42318]/30 bg-[#FEF2F2] text-[#991B1B] dark:border-[#E55A52]/40 dark:bg-[#1E1010] dark:text-[#FCA5A5]'
          : isSuccess
            ? 'border-[#141413] bg-[#141413] text-[#F5F4F0] dark:border-[#F2F1EC] dark:bg-[#F2F1EC] dark:text-[#080808]'
            : 'border-[#DFDDD5] bg-[#FFFFFF] text-[#141413] dark:border-[#2C2C29] dark:bg-[#151513] dark:text-[#F2F1EC]';

        return (
          <div
            key={toast.id}
            role={isError ? 'alert' : 'status'}
            className={`animate-toast-enter pointer-events-auto flex items-center gap-3 rounded-full border px-4 py-2.5 shadow-xl text-[13px] transition-colors ${surfaceClass}`}
          >
            {isError ? (
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : isSuccess ? (
              <span className="inline-flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#F5F4F0] text-[#141413] dark:bg-[#080808] dark:text-[#F2F1EC]">
                <Check className="h-2.5 w-2.5 stroke-[3]" aria-hidden="true" />
              </span>
            ) : (
              <Info className="w-4 h-4 shrink-0 opacity-70" aria-hidden="true" />
            )}
            <p className="flex-1 leading-snug font-medium">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-55 hover:opacity-100 transition-opacity p-0.5 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
