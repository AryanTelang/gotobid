import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  tone: 'success' | 'info' | 'error';
  title: string;
  description?: string;
}

interface ToastBannerProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

/**
 * Accessible live-region toast banner for transient compliance and download notifications.
 */
export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? CheckCircle2
      : toast.tone === 'error'
        ? AlertCircle
        : Info;

  const borderClass =
    toast.tone === 'success'
      ? 'border-[#3B7A57]'
      : toast.tone === 'error'
        ? 'border-[#E53A3B]'
        : 'border-[#2B2B2B]';

  const iconClass =
    toast.tone === 'success'
      ? 'text-[#3B7A57]'
      : toast.tone === 'error'
        ? 'text-[#E53A3B]'
        : 'text-[#2B2B2B]';

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="toast-notification"
      className={`fixed top-20 right-4 sm:right-6 z-40 w-[calc(100%-2rem)] max-w-sm bg-[#FFFFFF] border ${borderClass} rounded-md p-4 shadow-lg flex items-start gap-3`}
    >
      <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconClass}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-sm font-semibold text-[#2B2B2B]">{toast.title}</p>
        {toast.description && (
          <p className="mt-0.5 text-xs text-[#5C5952] leading-relaxed">{toast.description}</p>
        )}
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="p-1 rounded text-[#5C5952] hover:text-[#2B2B2B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B7A57]"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}
