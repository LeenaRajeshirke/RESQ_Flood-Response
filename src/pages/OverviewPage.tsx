import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CircleHelp,
  Copy,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import type { ResqStore } from '@/store/useResqStore';
import { Badge, Card, PageHeader, ScoreBar, fmtAgo, fmtTime } from '@/components/ui';
import { computeScores, reliabilityBand, urgencyBand } from '@/lib/scoring';
import type { PageId } from '@/components/Layout';

export function OverviewPage({
  store,
  onNavigate,
}: {
  store: ResqStore;
  onNavigate: (p: PageId) => void;
}) {
  const { stats, now, state } = store;

  const cards = [
    {
      label: 'Active incidents',
      value: stats.totalIncidents,
      icon: AlertTriangle,
      tone: 'text-sky-400',
      page: 'incidents' as PageId,
    },
    {
      label: 'High priority (urgency ≥ 0.70)',
      value: stats.highPriority,
      icon: ShieldAlert,
      tone: 'text-red-400',
      page: 'incidents' as PageId,
    },
    {
      label: 'Awaiting verification',
      value: stats.awaitingVerification,
      icon: CircleHelp,
      tone: 'text-amber-400',
      page: 'verification' as PageId,
    },
    {
      label: 'Duplicate candidates',
      value: stats.duplicateCandidates,
      icon: Copy,
      tone: 'text-orange-400',
      page: 'verification' as PageId,
    },
  ];

  const roadCards = [
    { label: 'OPEN', value: stats.open, color: 'text-emerald-400 border-emerald-500/30' },
    { label: 'BLOCKED', value: stats.blocked, color: 'text-red-400 border-red-500/30' },
    { label: 'UNKNOWN', value: stats.unknown, color: 'text-amber-400 border-amber-500/30' },
  ];

  return (
    <div>
      <PageHeader
        title="Operational Overview"
        subtitle="All figures are derived from the current simulated dataset. No live feeds are connected."
      />

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.label}
            onClick={() => onNavigate(c.page)}
            className="group rounded-lg border border-navy-800 bg-navy-900/70 p-4 text-left transition hover:border-navy-600"
          >
            <div className="flex items-center justify-between">
              <c.icon className={`h-5 w-5 ${c.tone}`} />
              <ArrowRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-slate-400" />
            </div>
            <p className="mt-3 text-3xl font-semibold text-slate-100">
              {c.value}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{c.label}</p>
          </button>
        ))}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        {roadCards.map((r) => (
          <button
            key={r.label}
            onClick={() => onNavigate('roads')}
            className={`rounded-lg border bg-navy-900/70 p-4 text-left transition hover:border-navy-500 ${r.color}`}
          >
            <div className="flex items-center gap-2">
              {r.label === 'BLOCKED' ? (
                <Ban className="h-4 w-4" />
              ) : r.label === 'OPEN' ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <CircleHelp className="h-4 w-4" />
              )}
              <span className="text-xs font-semibold uppercase tracking-wide">
                {r.label}
              </span>
            </div>
            <p className="mt-2 text-2xl font-semibold">{r.value}</p>
            <p className="text-[10px] uppercase tracking-wide text-slate-600">
              road segments
            </p>
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="border-b border-navy-800 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Recently updated incidents
            </h2>
          </div>
          <div className="divide-y divide-navy-800/60">
            {stats.recentlyUpdated.map((inc) => {
              const scores = computeScores(inc, now);
              const ub = urgencyBand(scores.urgency);
              const rb = reliabilityBand(scores.reliability);
              return (
                <div
                  key={inc.id}
                  className="flex items-center gap-3 px-4 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-500">
                        {inc.id}
                      </span>
                      <span className="truncate text-sm text-slate-200">
                        {inc.type}
                      </span>
                    </div>
                    <p className="truncate text-xs text-slate-500">
                      {inc.locationName} · {fmtAgo(inc.reportedAt, now)}
                    </p>
                  </div>
                  <div className="w-24 shrink-0">
                    <div className="flex items-baseline justify-between text-[10px] text-slate-500">
                      <span>URG</span>
                      <span>{scores.urgency.toFixed(2)}</span>
                    </div>
                    <ScoreBar value={scores.urgency} tone={ub.tone} />
                    <div className="mt-1 flex items-baseline justify-between text-[10px] text-slate-500">
                      <span>REL</span>
                      <span>{scores.reliability.toFixed(2)}</span>
                    </div>
                    <ScoreBar value={scores.reliability} tone={rb.tone} />
                  </div>
                  <Badge
                    tone={
                      ub.tone === 'high'
                        ? 'red'
                        : ub.tone === 'medium'
                          ? 'amber'
                          : 'neutral'
                    }
                  >
                    {ub.label}
                  </Badge>
                </div>
              );
            })}
            {stats.recentlyUpdated.length === 0 && (
              <p className="px-4 py-6 text-center text-sm text-slate-500">
                No active incidents.
              </p>
            )}
          </div>
        </Card>

        <Card>
          <div className="border-b border-navy-800 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-100">
              Latest route &amp; decision activity
            </h2>
          </div>
          <div className="thin-scroll max-h-80 divide-y divide-navy-800/60 overflow-y-auto">
            {state.recommendations.slice(0, 5).map((rec) => (
              <div key={rec.id} className="px-4 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-slate-400">
                    {rec.id} → {rec.incidentId}
                  </span>
                  <Badge
                    tone={
                      rec.status === 'withdrawn'
                        ? 'red'
                        : rec.status === 'approved'
                          ? 'green'
                          : rec.status === 'pending_review'
                            ? 'amber'
                            : 'neutral'
                    }
                  >
                    {rec.status.replace('_', ' ')}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {fmtTime(rec.createdAt)} · {rec.totalDistanceKm.toFixed(1)} km
                  sim · {rec.totalTravelMinutes} min sim
                  {rec.status === 'withdrawn' && rec.withdrawnReason
                    ? ` · ${rec.withdrawnReason}`
                    : ''}
                </p>
              </div>
            ))}
            {stats.recentLog
              .filter(
                (l) => !state.recommendations.some((r) => l.detail.includes(r.id)),
              )
              .slice(0, 4)
              .map((l) => (
                <div key={l.id} className="px-4 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-400">
                      {l.action}
                    </span>
                    <span className="text-[10px] text-slate-600">
                      {fmtTime(l.at)}
                    </span>
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                    {l.detail}
                  </p>
                </div>
              ))}
            {state.recommendations.length === 0 && stats.recentLog.length <= 1 && (
              <p className="px-4 py-6 text-center text-sm text-slate-500">
                No route activity yet.
              </p>
            )}
          </div>
        </Card>
      </div>

      <p className="mt-4 rounded border border-amber-500/25 bg-amber-500/5 px-3 py-2 text-[11px] leading-relaxed text-amber-200/80">
        Scoring weights, freshness decay and thresholds shown throughout RESQ
        are unvalidated design assumptions, not experimentally validated
        parameters. Urgency and reliability are always displayed separately and
        are never combined into a single score.
      </p>
    </div>
  );
}
