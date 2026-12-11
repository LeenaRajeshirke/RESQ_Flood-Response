import { useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  FileText,
  MapPin,
  Pencil,
  Siren,
  XCircle,
} from 'lucide-react';
import type { OperatorDecision, Recommendation } from '@/types';
import type { ResqStore } from '@/store/useResqStore';
import { Badge, Button, Card, PageHeader, fmtAgo, fmtTime } from '@/components/ui';
import { computeScores, urgencyBand } from '@/lib/scoring';

export function RoutesPage({ store }: { store: ResqStore }) {
  const recs = store.state.recommendations;
  const activeIncidents = store.state.incidents.filter(
    (i) => i.status !== 'merged' && i.status !== 'closed',
  );

  return (
    <div>
      <PageHeader
        title="Route Recommendations"
        subtitle="Evidence-aware routing over a SIMULATED road graph. Production intent: OSMnx + NetworkX on OpenStreetMap data. Every recommendation requires an operator decision."
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Siren className="h-5 w-5 text-teal-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-slate-200">
              Request a new route recommendation
            </p>
            <p className="text-xs text-slate-500">
              Generates an evidence-aware route from the simulated staging point
              to the incident, avoiding BLOCKED segments and penalising UNKNOWN ones.
            </p>
          </div>
          <select
            defaultValue=""
            id="rec-incident-select"
            className="rounded border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-slate-200"
          >
            <option value="" disabled>
              Select incident…
            </option>
            {activeIncidents.map((i) => (
              <option key={i.id} value={i.id}>
                {i.id} — {i.type} ({i.locationName})
              </option>
            ))}
          </select>
          <Button
            tone="primary"
            onClick={() => {
              const el = document.getElementById('rec-incident-select') as HTMLSelectElement | null;
              const id = el?.value;
              if (id) store.createRecommendation(id);
            }}
          >
            Generate Route
          </Button>
        </div>
      </Card>

      {recs.length === 0 && (
        <Card className="p-10 text-center">
          <RouteIcon />
          <p className="mt-3 text-sm text-slate-400">
            No route recommendations yet. Generate one above, or run the RESQ
            demonstration from the sidebar.
          </p>
        </Card>
      )}

      <div className="space-y-4">
        {recs.map((rec) => (
          <RecommendationCard key={rec.id} rec={rec} store={store} />
        ))}
      </div>
    </div>
  );
}

function RouteIcon() {
  return <MapPin className="mx-auto h-8 w-8 text-slate-600" />;
}

function RecommendationCard({
  rec,
  store,
}: {
  rec: Recommendation;
  store: ResqStore;
}) {
  const incident = store.state.incidents.find((i) => i.id === rec.incidentId);
  const [note, setNote] = useState('');
  const [showDecide, setShowDecide] = useState<OperatorDecision | null>(null);

  const statusMeta: Record<
    Recommendation['status'],
    { tone: 'green' | 'red' | 'amber' | 'neutral' | 'blue'; label: string }
  > = {
    pending_review: { tone: 'amber', label: 'PENDING OPERATOR REVIEW' },
    withdrawn: { tone: 'red', label: 'WITHDRAWN' },
    approved: { tone: 'green', label: 'APPROVED' },
    modified: { tone: 'blue', label: 'MODIFIED' },
    rejected: { tone: 'neutral', label: 'REJECTED' },
    superseded: { tone: 'neutral', label: 'SUPERSEDED' },
  };
  const sm = statusMeta[rec.status];

  return (
    <Card
      className={`overflow-hidden ${
        rec.status === 'withdrawn' ? 'border-red-500/50 ring-1 ring-red-500/30' : ''
      }`}
    >
      {rec.status === 'withdrawn' && (
        <div className="flex items-center gap-2 bg-red-500/15 px-4 py-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <div>
            <p className="text-sm font-semibold text-red-300">
              ROUTE WITHDRAWN — operator review required
            </p>
            <p className="text-xs text-red-200/80">{rec.withdrawnReason}</p>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-navy-800 px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm text-slate-300">{rec.id}</span>
            <Badge tone={sm.tone}>{sm.label}</Badge>
            {rec.usesUnknown && <Badge tone="amber">Uses UNKNOWN road</Badge>}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Created {fmtTime(rec.createdAt)} ({fmtAgo(rec.createdAt, store.now)}) ·
            for incident {rec.incidentId}
            {incident ? ` — ${incident.type}, ${incident.locationName}` : ''}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm font-semibold text-slate-200">
            {rec.status === 'rejected' && rec.decisionNote.startsWith('NO ROUTE')
              ? 'NO ROUTE'
              : `${rec.totalDistanceKm.toFixed(1)} km · ~${rec.totalTravelMinutes} min`}
          </p>
          <p className="text-[10px] uppercase tracking-wide text-slate-600">
            simulated values
          </p>
        </div>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-[1fr_320px]">
        <div>
          {/* Route path */}
          {rec.legs.length > 0 ? (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Route path (simulated graph)
              </p>
              <ol className="space-y-1.5">
                <li className="flex items-center gap-2 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-sky-400" />
                  Staging point (simulated fire station)
                </li>
                {rec.legs.map((leg) => (
                  <li key={leg.roadId} className="flex items-center gap-2 text-sm">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        leg.status === 'OPEN'
                          ? 'bg-emerald-500'
                          : leg.status === 'BLOCKED'
                            ? 'bg-red-500'
                            : 'bg-amber-500'
                      }`}
                    />
                    <span className="text-slate-200">{leg.roadName}</span>
                    <span className="font-mono text-xs text-slate-500">
                      {leg.roadId}
                    </span>
                    <Badge
                      tone={
                        leg.status === 'OPEN'
                          ? 'green'
                          : leg.status === 'BLOCKED'
                            ? 'red'
                            : 'amber'
                      }
                    >
                      {leg.status}
                    </Badge>
                    <span className="ml-auto text-xs text-slate-500">
                      ~{leg.travelMinutes} min
                    </span>
                  </li>
                ))}
                <li className="flex items-center gap-2 text-xs text-slate-400">
                  <MapPin className="h-3.5 w-3.5 text-teal-400" />
                  Incident location
                </li>
              </ol>
            </div>
          ) : (
            <div className="rounded border border-red-500/40 bg-red-500/10 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-red-300">
                <Ban className="h-4 w-4" /> NO ROUTE
              </p>
              <p className="mt-1 text-xs text-red-200/80">{rec.rationale}</p>
            </div>
          )}

          {/* Warnings */}
          {rec.warnings.length > 0 && (
            <div className="mt-3 space-y-1.5">
              {rec.warnings.map((w, i) => (
                <p
                  key={i}
                  className="flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {w}
                </p>
              ))}
            </div>
          )}

          {/* Rationale */}
          <div className="mt-3 rounded border border-navy-700 bg-navy-800/40 p-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <FileText className="h-3.5 w-3.5" /> Why this route
            </p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              {rec.rationale}
            </p>
          </div>
        </div>

        {/* Evidence + decision panel */}
        <div className="space-y-3">
          {incident && (
            <div className="rounded border border-navy-700 bg-navy-800/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Supporting incident evidence
              </p>
              <p className="mt-1 text-sm text-slate-200">
                {incident.id} · {incident.type}
              </p>
              <p className="text-xs text-slate-400">{incident.locationName}</p>
              <p className="mt-1 text-xs text-slate-400">
                Severity {incident.severity}/5 · {incident.peopleAffected ?? 'unknown'}{' '}
                people · source: {incident.source}
              </p>
              {(() => {
                const s = computeScores(incident, store.now);
                return (
                  <p className="mt-1 text-xs">
                    <span className="text-slate-400">
                      Urgency {s.urgency.toFixed(2)} ({urgencyBand(s.urgency).label})
                    </span>
                    <span className="ml-2 text-slate-400">
                      Reliability {s.reliability.toFixed(2)}
                    </span>
                  </p>
                );
              })()}
            </div>
          )}

          {/* Operator decision block */}
          {rec.status === 'pending_review' && rec.decision === null && (
            <div className="rounded border border-teal-500/40 bg-teal-500/5 p-3">
              <p className="text-xs font-semibold text-teal-300">
                Operator decision required
              </p>
              {!showDecide && (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Button size="sm" tone="success" onClick={() => setShowDecide('APPROVE')}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </Button>
                  <Button size="sm" onClick={() => setShowDecide('MODIFY')}>
                    <Pencil className="h-3.5 w-3.5" /> Modify
                  </Button>
                  <Button size="sm" tone="danger" onClick={() => setShowDecide('REJECT')}>
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </Button>
                </div>
              )}
              {showDecide && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-slate-400">
                    {showDecide === 'APPROVE' &&
                      'Confirm this route as approved for the operational record.'}
                    {showDecide === 'MODIFY' &&
                      'Record the modification the operator made to this route.'}
                    {showDecide === 'REJECT' &&
                      'Reject this recommendation and record why.'}
                  </p>
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Decision note (required for MODIFY and REJECT)"
                    rows={2}
                    className="w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-teal-500 focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      tone={showDecide === 'REJECT' ? 'danger' : showDecide === 'APPROVE' ? 'success' : 'primary'}
                      onClick={() => {
                        if (
                          (showDecide === 'MODIFY' || showDecide === 'REJECT') &&
                          !note.trim()
                        ) {
                          setNote(' ');
                          return;
                        }
                        store.decideRecommendation(rec.id, showDecide, note.trim());
                        setShowDecide(null);
                        setNote('');
                      }}
                    >
                      Confirm {showDecide}
                    </Button>
                    <Button size="sm" tone="ghost" onClick={() => setShowDecide(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Withdrawn: offer re-request */}
          {rec.status === 'withdrawn' && incident && (
            <div className="rounded border border-red-500/40 bg-red-500/5 p-3">
              <p className="text-xs font-semibold text-red-300">
                Recalculate after withdrawal
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Request a fresh evidence-aware route that excludes the newly
                blocked segment.
              </p>
              <Button
                size="sm"
                tone="primary"
                className="mt-2"
                onClick={() => store.createRecommendation(incident.id)}
              >
                Recalculate Route
              </Button>
            </div>
          )}

          {/* Recorded decision */}
          {(rec.decision || rec.decisionNote) && rec.status !== 'pending_review' && (
            <div className="rounded border border-navy-700 bg-navy-800/40 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Operator decision
              </p>
              {rec.decision && (
                <p className="mt-1 text-sm font-semibold text-slate-200">
                  {rec.decision}
                  {rec.decisionAt && (
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {fmtTime(rec.decisionAt)} · {fmtAgo(rec.decisionAt, store.now)}
                    </span>
                  )}
                </p>
              )}
              {rec.decisionNote && (
                <p className="mt-1 text-xs text-slate-400">{rec.decisionNote}</p>
              )}
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}
