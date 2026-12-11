import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileWarning,
  GitMerge,
  ShieldCheck,
  TimerReset,
} from 'lucide-react';
import type { ResqStore } from '@/store/useResqStore';
import { Badge, Button, Card, PageHeader, fmtAgo, fmtTime } from '@/components/ui';
import type { VerificationTask } from '@/types';

const CATEGORY_META: Record<
  VerificationTask['category'],
  { label: string; icon: typeof Copy; tone: 'red' | 'amber' | 'teal' | 'blue' | 'neutral' }
> = {
  duplicate: { label: 'Duplicate candidate', icon: Copy, tone: 'amber' },
  conflicting_road: { label: 'Conflicting road claims', icon: GitMerge, tone: 'red' },
  missing_data: { label: 'Missing incident data', icon: FileWarning, tone: 'blue' },
  expired_evidence: { label: 'Expired road evidence', icon: TimerReset, tone: 'amber' },
  low_reliability: { label: 'Low-reliability report', icon: ShieldCheck, tone: 'neutral' },
};

export function VerificationPage({ store }: { store: ResqStore }) {
  const [showResolved, setShowResolved] = useState(false);
  const open = store.state.tasks.filter((t) => !t.resolved);
  const resolved = store.state.tasks.filter((t) => t.resolved);
  const visible = showResolved ? [...open, ...resolved] : open;

  return (
    <div>
      <PageHeader
        title="Verification Queue"
        subtitle="Every item shows why it needs verification and what the operator can do. Low reliability never hides an incident — it routes it here."
      >
        <Button size="sm" onClick={() => setShowResolved(!showResolved)}>
          {showResolved ? 'Hide resolved' : `Show resolved (${resolved.length})`}
        </Button>
      </PageHeader>

      <div className="space-y-3">
        {visible.map((task) => {
          const meta = CATEGORY_META[task.category];
          const Icon = meta.icon;
          const [aId, bId] = task.refId.includes('|')
            ? task.refId.split('|')
            : [task.refId, null];

          const incidentA = store.state.incidents.find((i) => i.id === aId);
          const incidentB = store.state.incidents.find((i) => i.id === bId);
          const road = store.state.roads.find((r) => r.id === task.refId);

          return (
            <Card key={task.id} className={task.resolved ? 'opacity-50' : ''}>
              <div className="flex flex-wrap items-start gap-3 p-4">
                <div className="mt-0.5 rounded-md bg-navy-800 p-2">
                  <Icon className="h-4 w-4 text-teal-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    {task.resolved && <Badge tone="green">Resolved</Badge>}
                    <span className="text-xs text-slate-600">
                      {fmtTime(task.createdAt)} · {fmtAgo(task.createdAt, store.now)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-100">
                    {task.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                    <span className="font-semibold text-slate-500">
                      Reason:{}
                    </span>{' '}
                    {task.reason}
                  </p>

                  {/* Duplicate pair detail */}
                  {task.category === 'duplicate' && incidentA && (
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {[incidentA, incidentB].map(
                        (inc) =>
                          inc && (
                            <div
                              key={inc.id}
                              className="rounded border border-navy-700 bg-navy-800/40 p-2.5 text-xs"
                            >
                              <p className="font-mono text-slate-400">{inc.id}</p>
                              <p className="text-slate-200">{inc.type}</p>
                              <p className="text-slate-500">{inc.locationName}</p>
                              <p className="mt-1 text-slate-400">
                                {inc.peopleAffected ?? '?'} people · conf{' '}
                                {inc.confidence.toFixed(2)} · severity{' '}
                                {inc.severity}/5
                              </p>
                            </div>
                          ),
                      )}
                    </div>
                  )}

                  {/* Road conflict detail */}
                  {task.category === 'conflicting_road' && road && (
                    <div className="mt-3 rounded border border-navy-700 bg-navy-800/40 p-2.5">
                      <p className="text-xs font-semibold text-slate-200">
                        {road.id} — {road.name}
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {[...road.claims]
                          .sort((a, b) => b.reportedAt - a.reportedAt)
                          .map((c) => (
                            <li key={c.id} className="flex items-center gap-2 text-xs">
                              <Badge
                                tone={
                                  c.claimedStatus === 'OPEN'
                                    ? 'green'
                                    : c.claimedStatus === 'BLOCKED'
                                      ? 'red'
                                      : 'amber'
                                }
                              >
                                {c.claimedStatus}
                              </Badge>
                              <span className="text-slate-400">{c.source}</span>
                              <span className="text-slate-600">
                                {fmtTime(c.reportedAt)}
                              </span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Operator actions */}
                {!task.resolved && (
                  <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-col">
                    {task.category === 'duplicate' && aId && bId && (
                      <>
                        <Button
                          size="sm"
                          tone="success"
                          onClick={() => store.confirmMerge(aId, bId)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Merge
                        </Button>
                        <Button size="sm" onClick={() => store.rejectMerge(aId, bId)}>
                          Reject Merge
                        </Button>
                      </>
                    )}
                    {task.category === 'conflicting_road' && road && (
                      <>
                        <Button
                          size="sm"
                          tone="success"
                          onClick={() =>
                            store.resolveRoadConflict(road.id, 'OPEN', 'Field team F1 (operator resolution)')
                          }
                        >
                          Resolve OPEN
                        </Button>
                        <Button
                          size="sm"
                          tone="danger"
                          onClick={() =>
                            store.resolveRoadConflict(road.id, 'BLOCKED', 'Field team F2 (operator resolution)')
                          }
                        >
                          Resolve BLOCKED
                        </Button>
                        <Button
                          size="sm"
                          onClick={() =>
                            store.resolveRoadConflict(road.id, 'UNKNOWN', 'Pending field verification')
                          }
                        >
                          Mark UNKNOWN
                        </Button>
                      </>
                    )}
                    {task.category === 'missing_data' && incidentA && (
                      <Button
                        size="sm"
                        tone="primary"
                        onClick={() => {
                          store.markVerified(incidentA.id);
                        }}
                      >
                        Mark Reviewed
                      </Button>
                    )}
                    {task.category === 'low_reliability' && incidentA && (
                      <>
                        <Button
                          size="sm"
                          tone="danger"
                          onClick={() => store.flagVerification(incidentA.id, 'now')}
                        >
                          Verify Now
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => store.flagVerification(incidentA.id, 'soon')}
                        >
                          Verify Soon
                        </Button>
                        <Button
                          size="sm"
                          tone="success"
                          onClick={() => store.markVerified(incidentA.id)}
                        >
                          Mark Verified
                        </Button>
                      </>
                    )}
                    {task.category === 'expired_evidence' && road && (
                      <>
                        <Button
                          size="sm"
                          tone="success"
                          onClick={() =>
                            store.resolveRoadConflict(road.id, 'OPEN', 'Field team F1 (refresh)')
                          }
                        >
                          Refresh as OPEN
                        </Button>
                        <Button
                          size="sm"
                          tone="danger"
                          onClick={() =>
                            store.resolveRoadConflict(road.id, 'BLOCKED', 'Field team F2 (refresh)')
                          }
                        >
                          Refresh as BLOCKED
                        </Button>
                      </>
                    )}
                    <Button size="sm" tone="ghost" onClick={() => store.resolveTask(task.id)}>
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
        {visible.length === 0 && (
          <Card className="p-10 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
            <p className="mt-3 text-sm text-slate-400">
              Verification queue is clear.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
