import { ReactNode } from 'react';

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'green' | 'red' | 'amber' | 'teal' | 'blue' | 'outline';
  className?: string;
}) {
  const tones: Record<string, string> = {
    neutral: 'bg-navy-800 text-slate-300 border-navy-700',
    green: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    red: 'bg-red-500/15 text-red-300 border-red-500/40',
    amber: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
    teal: 'bg-teal-500/15 text-teal-300 border-teal-500/40',
    blue: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
    outline: 'bg-transparent text-slate-400 border-navy-600',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-navy-800 bg-navy-900/70 shadow-sm ${className}`}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100">
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-sm text-slate-400">{subtitle}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Button({
  children,
  onClick,
  tone = 'default',
  size = 'md',
  disabled = false,
  className = '',
  type = 'button',
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: 'default' | 'primary' | 'danger' | 'success' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
}) {
  const tones: Record<string, string> = {
    default:
      'bg-navy-800 hover:bg-navy-700 text-slate-200 border border-navy-700',
    primary:
      'bg-teal-600 hover:bg-teal-500 text-white border border-teal-500/50',
    danger: 'bg-red-600 hover:bg-red-500 text-white border border-red-500/50',
    success:
      'bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500/50',
    ghost:
      'bg-transparent hover:bg-navy-800 text-slate-300 border border-transparent',
  };
  const sizes: Record<string, string> = {
    sm: 'px-2 py-1 text-xs',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-sm',
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center gap-1.5 rounded-md font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${tones[tone]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}

export function ScoreBar({
  value,
  tone,
}: {
  value: number;
  tone: 'high' | 'medium' | 'low' | 'ok' | 'warn' | 'bad';
}) {
  const tones: Record<string, string> = {
    high: 'bg-red-500',
    medium: 'bg-amber-500',
    low: 'bg-navy-400',
    ok: 'bg-emerald-500',
    warn: 'bg-amber-500',
    bad: 'bg-red-500',
  };
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
      <div
        className={`h-full rounded-full transition-all duration-500 ${tones[tone]}`}
        style={{ width: `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%` }}
      />
    </div>
  );
}

export function fmtTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function fmtAgo(ts: number, now: number): string {
  const mins = Math.max(0, Math.round((now - ts) / 60_000));
  if (mins < 1) return 'just now';
  if (mins === 1) return '1 min ago';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  return `${h} h ${mins % 60} min ago`;
}
