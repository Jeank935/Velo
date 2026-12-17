import { useUiStore } from '@/stores/useUiStore';
import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export function ToastHost() {
  const toasts = useUiStore((s) => s.toasts);
  const removeToast = useUiStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[110] grid max-w-[min(380px,calc(100vw-40px))] gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const bg =
          t.tone === 'good'
            ? 'bg-[#146344]'
            : t.tone === 'bad'
            ? 'bg-[#9F3441]'
            : 'bg-[#162D57]';
        const Icon = t.tone === 'good' ? CheckCircle2 : t.tone === 'bad' ? AlertTriangle : Info;
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 rounded-xl px-4 py-3 text-xs font-medium text-white shadow-xl ${bg}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => removeToast(t.id)}
              aria-label="Descartar notificación"
              className="rounded p-1 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
