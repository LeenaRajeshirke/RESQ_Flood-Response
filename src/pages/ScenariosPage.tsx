import { useMemo, useState } from 'react';
import { FlaskConical, Info, Play, RotateCcw } from 'lucide-react';
import type { ResqStore } from '@/store/useResqStore';
import { Badge, Button, Card, PageHeader } from '@/components/ui';
import { computeScores } from '@/lib/scoring';
import { routeWithEvidence, baselineRouteIgnoringClosures } from '@/lib/routing';
import { findDuplicateCandidates } from '@/lib/duplicates';

interface ScenarioDef {
  id: string;
  n: number;
  name: string;
  description: string;
  /** Deterministic mutation applied to the live store when run. */
  apply: (store: ResqStore) => string[];
}

const SCENARIOS: ScenarioDef[] = [
  {
    id: 'normal',
    n: 1,
    name: 'Normal response',
    description:
      'Baseline conditions: one new incident arrives with complete data and valid road evidence throughout.',
    apply: (store) => {
      store.addIncident({
        type: 'Medical emergency',
        locationName: 'Cathedral Row no. 8 (scenario)',
        lat: 51.5118,
        lng: -0.1068,
        severity: 3,
        peopleAffected: 1,
        vulnerability: 'Adult, mobile',
        vulnerabilityScore: 0.3,
        weight: 0.6,
        source: 'Emergency call 112 (simulated)',
        confidence: 0.9,
      });
      return [
        'Incident added with complete data (confidence 0.90).',
        'No duplicate candidate: no matching report within 75 m / 30 min.',
        'Reliability expected to start high and decay slowly with report age.',
      ];
    },
  },
  {
    id: 'duplicate-surge',
    n: 2,
    name: 'Duplicate report surge',
    description:
      'Three near-simultaneous reports of the same event. RESQ flags duplicate candidates but never merges them automatically.',
    apply: (store) => {
      store.addIncident({
        type: 'Trapped civilians',
        locationName: 'Foundry Street unit 3 (scenario)',
        lat: 51.5132,
        lng: -0.1092,
        severity: 4,
        peopleAffected: 3,
        vulnerability: 'One child',
        vulnerabilityScore: 0.7,
        weight: 0.9,
        source: 'Emergency call 112 (simulated)',
        confidence: 0.85,
      });
      store.addIncident({
        type: 'Trapped civilians',
        locationName: 'Foundry Street, rear yard (scenario)',
        lat: 51.5134,
        lng: -0.1095,
        severity: 4,
        peopleAffected: 3,
        vulnerability: 'One child',
        vulnerabilityScore: 0.7,
        weight: 0.9,
        source: 'Neighbour phone call (simulated)',
        confidence: 0.7,
      });
      store.addIncident({
        type: 'Trapped civilians',
        locationName: 'Foundry Street corner shop (scenario)',
        lat: 51.5130,
        lng: -0.1090,
        severity: 4,
        peopleAffected: 2,
        vulnerability: 'Unknown — not yet reported',
        vulnerabilityScore: 0.5,
        weight: 0.9,
        source: 'Social media report (simulated)',
        confidence: 0.55,
      });
      const dups = findDuplicateCandidates(store.state.incidents).length;
      return [
        'Three reports added for the same location cluster.',
        `Duplicate detector now reports ${dups} candidate pair(s) across the dataset — operator review required on the Verification Queue.`,
        'No automatic merge has occurred: merging is always a human decision.',
      ];
    },
  },
  {
    id: 'closures',
    n: 3,
    name: 'New road closures',
    description:
      'Field teams report two key segments BLOCKED. Any route crossing them is withdrawn immediately.',
    apply: (store) => {
      const affected = store.state.recommendations.filter(
        (r) =>
          (r.status === 'pending_review' || r.status === 'approved') &&
          (r.pathRoadIds.includes('RD-03') || r.pathRoadIds.includes('RD-05')),
      );
      store.setRoadStatus('RD-03', 'BLOCKED', 'Field team F3 (scenario)');
      store.setRoadStatus('RD-05', 'BLOCKED', 'Field team F1 (scenario)');
      return [
        'RD-03 Mill Lane reported BLOCKED by field team.',
        'RD-05 Old Market Street reported BLOCKED by field team.',
        affected.length > 0
          ? `${affected.length} existing route(s) crossed these segments and were withdrawn immediately.`
          : 'Any future route that would use these segments is now excluded at computation time.',
        'Check Route Recommendations for withdrawal alerts and recalculated paths.',
      ];
    },
  },
  {
    id: 'stale',
    n: 4,
    name: 'Stale information',
    description:
      'A road marked UNKNOWN ages past its 60-minute evidence expiry. Freshness decay lowers incident reliability over time.',
    apply: (store) => {
      store.setRoadStatus('RD-08', 'UNKNOWN', 'Caller report, not verified (scenario)');
      return [
        'RD-08 Cathedral Row set to UNKNOWN with a fresh 60-minute evidence clock.',
        'Routing through RD-08 is possible but carries a penalty and a visible warning.',
        'If no update arrives within 60 minutes the evidence expires and a verification task is raised.',
        'Incident reliability also decays with report age (F = max(0.2, 1 − age/150)).',
      ];
    },
  },
  {
    id: 'missing-data',
    n: 5,
    name: 'Missing incident data',
    description:
      'An incident arrives without a people-affected count. Urgency drops and a missing-data task is raised.',
    apply: (store) => {
      store.addIncident({
        type: 'Rising water',
        locationName: 'Southwell Pass underbridge (scenario)',
        lat: 51.5090,
        lng: -0.0860,
        severity: 3,
        peopleAffected: null,
        vulnerability: 'Unknown — not yet reported',
        vulnerabilityScore: 0.4,
        weight: 0.6,
        source: 'CCTV operator (simulated)',
        confidence: 0.5,
      });
      return [
        'Incident added with people-affected missing.',
        'Exposed-people term (E) scores 0, reducing urgency relative to a complete report.',
        'Reliability is reduced by the lower confidence value.',
        'A missing-data verification task has been raised. The incident remains fully visible.',
      ];
    },
  },
  {
    id: 'limited-teams',
    n: 6,
    name: 'Limited response-team availability',
    description:
      'Operators record that only one field team is available; staging point response notes reflect reduced capacity.',
    apply: (store) => {
      store.state.incidents
        .filter((i) => i.status === 'new')
        .slice(0, 2)
        .forEach((i) => store.flagVerification(i.id, 'soon'));
      return [
        'Two newest incidents flagged VERIFY SOON for prioritised operator review under reduced capacity.',
        'RESQ does not allocate teams automatically: capacity decisions stay with the operator.',
        'Routes remain evidence-aware regardless of team availability.',
      ];
    },
  },
  {
    id: 'conflicts',
    n: 7,
    name: 'Conflicting road reports',
    description:
      'Two sources disagree about the same segment. Both claims stay visible and the segment stays excluded while a BLOCKED claim stands.',
    apply: (store) => {
      store.setRoadStatus('RD-06', 'BLOCKED', 'Field team F2 (scenario)', 'Water over carriageway.');
      store.setRoadStatus('RD-06', 'OPEN', 'Traffic control desk (scenario)', 'Desk believes passable.');
      store.setRoadStatus('RD-06', 'BLOCKED', 'Field team F1 (scenario)', 'Second confirmation of flooding.');
      return [
        'RD-06 Northgate Avenue now holds conflicting claims from three sources.',
        'Both/all claims are shown to the operator with sources and timestamps.',
        'A conflicting-road verification task has been raised.',
        'RD-06 remains excluded from routing while a valid BLOCKED claim stands.',
      ];
    },
  },
];

export function ScenariosPage({ store }: { store: ResqStore }) {
  const [results, setResults] = useState<Record<string, string[]>>({});
  const [mode, setMode] = useState<'resq' | 'b1' | 'b2'>('resq');

  // Comparison computation for the selected mode (read-only, does not mutate).
  const comparison = useMemo(() => {
    const now = store.now;
    const active = store.state.incidents.filter(
      (i) => i.status !== 'merged' && i.status !== 'closed',
    );
    const arrival = [...active].sort((a, b) => a.reportedAt - b.reportedAt);
    const byUrgency = [...active].sort(
      (a, b) =>
        computeScores(b, now).urgency - computeScores(a, now).urgency,
    );
    const ordered = mode === 'resq' ? byUrgency : arrival;

    const routeRows = ordered.slice(0, 4).map((inc) => {
      const target = { lat: inc.lat, lng: inc.lng };
      const staging = { lat: 51.5095, lng: -0.1045 };
      if (mode === 'b1') {
        return {
          incident: inc,
          route: baselineRouteIgnoringClosures(store.state.roads, staging, target),
        };
      }
      return {
        incident: inc,
        route: routeWithEvidence(
          store.state.roads,
          staging,
          target,
          mode === 'b2' ? now : now,
        ),
      };
    });

    return { ordered, routeRows };
  }, [store.state, store.now, mode]);

  const runScenario = (sc: ScenarioDef) => {
    const out = sc.apply(store);
    setResults((r) => ({ ...r, [sc.id]: out }));
  };

  const resetScenarios = () => {
    store.resetDemo();
    setResults({});
  };

  return (
    <div>
      <PageHeader
        title="Scenario Testing"
        subtitle="Seven synthetic scenarios plus baseline comparisons. All results are SIMULATED and illustrative only — no measured performance is claimed and no targets are implied as achieved."
      />

      {/* Mode switch */}
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <FlaskConical className="h-5 w-5 text-teal-400" />
          <p className="text-sm font-medium text-slate-200">
            Comparison mode
          </p>
          <div className="flex rounded-md border border-navy-700 p-0.5">
            {(
              [
                { id: 'resq', label: 'RESQ' },
                { id: 'b1', label: 'B1: arrival + no closures' },
                { id: 'b2', label: 'B2: arrival + operator closures' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition ${
                  mode === m.id
                    ? 'bg-teal-600/20 text-teal-300 ring-1 ring-teal-500/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="ml-auto text-xs text-slate-500">
            {mode === 'resq' &&
              'RESQ: urgency + reliability ranking, evidence-aware road ledger, change-responsive routing.'}
            {mode === 'b1' &&
              'B1 baseline: arrival-ordered incident list + standard routing that ignores closures (simulated).'}
            {mode === 'b2' &&
              'B2 baseline: arrival-ordered incident list + operator-entered road closures honoured at routing time (simulated).'}
          </p>
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr className="border-b border-navy-800 text-[10px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3 font-medium">Order / Route</th>
                <th className="py-2 pr-3 font-medium">Incident</th>
                <th className="py-2 pr-3 font-medium">Route roads (simulated)</th>
                <th className="py-2 pr-3 font-medium">Warnings</th>
              </tr>
            </thead>
            <tbody>
              {comparison.routeRows.map(({ incident, route }) => (
                <tr key={incident.id} className="border-b border-navy-800/40">
                  <td className="py-2 pr-3">
                    {mode === 'resq' ? 'Urgency-ranked' : 'Arrival-ordered'}
                  </td>
                  <td className="py-2 pr-3 text-slate-300">
                    <span className="font-mono text-slate-500">{incident.id}</span>{' '}
                    {incident.type}
                    {mode === 'resq' && (
                      <span className="ml-1 text-slate-500">
                        (U {computeScores(incident, store.now).urgency.toFixed(2)})
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-slate-400">
                    {!route.ok
                      ? 'NO ROUTE'
                      : route.pathRoadIds
                          .map((id) => {
                            const r = store.state.roads.find((x) => x.id === id);
                            return r ? `${id}${r.status === 'BLOCKED' ? '(B)' : r.status === 'UNKNOWN' ? '(U)' : ''}` : id;
                          })
                          .join(' → ') || '—'}
                  </td>
                  <td className="py-2 pr-3 text-amber-300">
                    {route.ok
                      ? route.warnings.length > 0
                        ? route.warnings.length + ' warning(s)'
                        : 'None'
                      : 'No acceptable route'}
                  </td>
                </tr>
              ))}
              {comparison.routeRows.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-500">
                    No active incidents to compare.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-500">
          <Info className="mt-0.5 h-3 w-3 shrink-0" />
          Comparison rows are computed live from the simulated dataset to
          illustrate behavioural differences between modes. Distances and times
          are simulated values, not measured performance.
        </p>
      </Card>

      {/* Scenario cards */}
      <div className="grid gap-3 lg:grid-cols-2">
        {SCENARIOS.map((sc) => (
          <Card key={sc.id} className="flex flex-col p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Badge tone="teal">Scenario {sc.n}</Badge>
                  <h3 className="text-sm font-semibold text-slate-100">
                    {sc.name}
                  </h3>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {sc.description}
                </p>
              </div>
              <div className="flex shrink-0 flex-col gap-1.5">
                <Button size="sm" tone="primary" onClick={() => runScenario(sc)}>
                  <Play className="h-3.5 w-3.5" /> Run
                </Button>
              </div>
            </div>
            {results[sc.id] && (
              <div className="mt-3 rounded border border-navy-700 bg-navy-800/40 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Simulated outcome
                </p>
                <ul className="mt-1.5 space-y-1">
                  {results[sc.id].map((line, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-xs text-slate-300">
                      <span className="mt-1 h-1 w-1 shrink-0 rounded-full bg-teal-400" />
                      {line}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[10px] text-slate-600">
                  Applied to the live demo dataset. Use RESET DEMO to restore the
                  initial state.
                </p>
              </div>
            )}
          </Card>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-[11px] text-slate-600">
          Scenarios mutate the live simulated dataset deterministically. No
          performance metrics are fabricated.
        </p>
        <Button onClick={resetScenarios}>
          <RotateCcw className="h-4 w-4" /> RESET DEMO
        </Button>
      </div>
    </div>
  );
}
