import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast } from '../../hooks/useToast';

const STYLES = {
  success: {
    icon: CheckCircle2,
    classes: 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-emerald-300',
    iconClass: 'text-emerald-500',
  },
  error: {
    icon: AlertTriangle,
    classes: 'border-rose-200 bg-white text-rose-800 dark:border-rose-900/60 dark:bg-slate-900 dark:text-rose-300',
    iconClass: 'text-rose-500',
  },
  warning: {
    icon: AlertTriangle,
    classes: 'border-amber-200 bg-white text-amber-800 dark:border-amber-900/60 dark:bg-slate-900 dark:text-amber-300',
    iconClass: 'text-amber-500',
  },
  info: {
    icon: Info,
    classes: 'border-blue-200 bg-white text-slate-800 dark:border-blue-900/60 dark:bg-slate-900 dark:text-slate-200',
    iconClass: 'text-brand-500',
  },
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0">
      {toasts.map((item) => {
        const cfg = STYLES[item.type] || STYLES.info;
        const Icon = cfg.icon;
        return (
          <div
            key={item.id}
            className={`flex animate-slide-in items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-soft ${cfg.classes}`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${cfg.iconClass}`} />
            <p className="flex-1 leading-snug">{item.message}</p>
            <button
              type="button"
              onClick={() => removeToast(item.id)}
              className="rounded p-0.5 opacity-60 transition hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
