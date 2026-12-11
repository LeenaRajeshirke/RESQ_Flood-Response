import { ReactNode } from 'react';
import {
  LayoutDashboard,
  AlertTriangle,
  Route,
  ShieldCheck,
  FlaskConical,
  Siren,
  Bell,
  Play,
  RotateCcw,
} from 'lucide-react';
import type { ResqStore } from '@/store/useResqStore';
import type { DemoStep } from '@/demo/demoEngine';
import { NotificationPanel } from './NotificationPanel';

export type PageId =
  | 'overview'
  | 'incidents'
  | 'roads'
  | 'routes'
  | 'verification'
  | 'scenarios';

const NAV: { id: PageId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'incidents', label: 'Incident Management', icon: AlertTriangle },
  { id: 'roads', label: 'Road Intelligence', icon: Route },
  { id: 'routes', label: 'Route Recommendations', icon: Siren },
  { id: 'verification', label: 'Verification Queue', icon: ShieldCheck },
  { id: 'scenarios', label: 'Scenario Testing', icon: FlaskConical },
];

export function Layout({
  page,
  onNavigate,
  store,
  notifOpen,
  setNotifOpen,
  demoRunning,
  demoSteps,
  onRunDemo,
  onResetDemo,
  children,
}: {
  page: PageId;
  onNavigate: (p: PageId) => void;
  store: ResqStore;
  notifOpen: boolean;
  setNotifOpen: (v: boolean) => void;
  demoRunning: boolean;
  demoSteps: DemoStep[];
  onRunDemo: () => void;
  onResetDemo: () => void;
  children: ReactNode;
}) {
  const unread = store.state.notifications.filter((n) => !n.read).length;
  const openTasks = store.stats.openTasks;
  const demoActive = demoSteps.some(
    (s) => s.status !== 'pending' && s.status !== 'complete',
  );

  return (
    <div className="flex min-h-screen bg-navy-950">
      {/* Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r border-navy-800 bg-navy-900/80 backdrop-blur">
        <div className="flex items-center gap-2.5 border-b border-navy-800 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal-600/20 ring-1 ring-teal-500/40">
            <Siren className="h-5 w-5 text-teal-400" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-widest text-slate-100">
              RESQ
            </p>
            <p className="text-[10px] leading-tight text-slate-500">
              Response Engine for Situational
              <br />
              Intelligence &amp; Quick Rescue
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-0.5 px-2 py-3">
          {NAV.map(({ id, label, icon: Icon }) => {
            const active = page === id;
            return (
              <button
                key={id}
                onClick={() => onNavigate(id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  active
                    ? 'bg-teal-600/15 text-teal-300 ring-1 ring-teal-500/30'
                    : 'text-slate-400 hover:bg-navy-800 hover:text-slate-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{label}</span>
                {id === 'verification' && openTasks > 0 && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 text-[10px] font-semibold text-amber-300">
                    {openTasks}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-navy-800 p-3">
          <button
            onClick={onRunDemo}
            disabled={demoRunning || demoActive}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-teal-600 px-3 py-2.5 text-sm font-semibold text-white shadow-lg shadow-teal-900/40 transition hover:bg-teal-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play className="h-4 w-4" />
            RUN RESQ DEMONSTRATION
          </button>
          <button
            onClick={onResetDemo}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-navy-700 bg-navy-800 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-navy-700"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RESET DEMO
          </button>
        </div>

        <div className="border-t border-navy-800 px-4 py-3">
          <p className="text-[10px] leading-relaxed text-slate-600">
            Concept prototype (TRL 2). Synthetic data only. Human operator
            approval required for every action.
          </p>
        </div>
      </aside>

      {/* Main column */}
      <div className="ml-60 flex min-h-screen flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-navy-800 bg-navy-950/90 px-6 py-3 backdrop-blur">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-amber-300">
              <span className="h-1.5 w-1.5 animate-pulse-slow rounded-full bg-amber-400" />
              Demo Mode
            </span>
            <span className="hidden text-xs text-slate-500 md:inline">
              Simulated data — not connected to any live emergency system
            </span>
          </div>
          <button
            onClick={() => setNotifOpen(true)}
            className="relative rounded-md p-2 text-slate-400 transition hover:bg-navy-800 hover:text-slate-200"
            aria-label="Open notifications"
          >
            <Bell className="h-5 w-5" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
        </header>

        <main className="flex-1 p-6">{children}</main>

        <footer className="border-t border-navy-800 px-6 py-3">
          <p className="text-[10px] text-slate-600">
            RESQ concept prototype — simulated demonstration environment. No
            live emergency feeds, no autonomous dispatch. All routing runs on a
            small simulated road graph; production system intends OSMnx +
            NetworkX on OpenStreetMap data.
          </p>
        </footer>
      </div>

      <NotificationPanel
        notifications={store.state.notifications}
        now={store.now}
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        onMarkRead={store.markNotificationsRead}
      />
    </div>
  );
}
