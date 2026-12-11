import { useEffect, useRef } from 'react';
import { Bell, CheckCheck, X } from 'lucide-react';
import type { Notification } from '@/types';
import { fmtAgo } from './ui';

export function NotificationPanel({
  notifications,
  now,
  open,
  onClose,
  onMarkRead,
}: {
  notifications: Notification[];
  now: number;
  open: boolean;
  onClose: () => void;
  onMarkRead: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    if (open) {
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [open, onClose]);

  if (!open) return null;

  const kindStyles: Record<Notification['kind'], string> = {
    info: 'border-l-sky-500',
    warning: 'border-l-amber-500',
    critical: 'border-l-red-500',
    success: 'border-l-emerald-500',
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/40"
        onClick={onClose}
        aria-hidden
      />
      <div
        ref={ref}
        className="fixed right-0 top-0 z-50 flex h-full w-full max-w-sm flex-col border-l border-navy-700 bg-navy-950 shadow-2xl"
        role="dialog"
        aria-label="Notifications"
      >
        <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-teal-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Alerts &amp; Updates
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onMarkRead}
              className="rounded p-1.5 text-slate-400 hover:bg-navy-800 hover:text-slate-200"
              title="Mark all as read"
            >
              <CheckCheck className="h-4 w-4" />
            </button>
            <button
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-navy-800 hover:text-slate-200"
              title="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto">
          {notifications.length === 0 && (
            <p className="p-6 text-center text-sm text-slate-500">
              No notifications yet.
            </p>
          )}
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`border-b border-navy-800/70 border-l-2 px-4 py-3 ${kindStyles[n.kind]} ${
                n.read ? 'opacity-60' : ''
              }`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-slate-100">{n.title}</p>
                <span className="whitespace-nowrap text-[10px] text-slate-500">
                  {fmtAgo(n.at, now)}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {n.body}
              </p>
            </div>
          ))}
        </div>
        <div className="border-t border-navy-800 px-4 py-2">
          <p className="text-[10px] uppercase tracking-wide text-slate-600">
            Simulated demo notifications — not live emergency alerts
          </p>
        </div>
      </div>
    </>
  );
}
