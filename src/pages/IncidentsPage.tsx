import { useMemo, useState } from 'react';
import { Eye, Plus, Search } from 'lucide-react';
import type { Incident, IncidentStatus, IncidentType } from '@/types';
import type { ResqStore } from '@/store/useResqStore';
import {
  Badge,
  Button,
  Card,
  PageHeader,
  ScoreBar,
  fmtAgo,
  fmtTime,
} from '@/components/ui';
import { computeScores, reliabilityBand, urgencyBand } from '@/lib/scoring';
import { findDuplicateCandidates } from '@/lib/duplicates';

const INCIDENT_TYPES: IncidentType[] = [
  'Trapped civilians',
  'Medical emergency',
  'Structural collapse',
  'Stranded vehicle',
  'Rising water',
  'Missing person',
];

const STATUS_LABELS: Record<IncidentStatus, string> = {
  new: 'NEW',
  in_progress: 'IN PROGRESS',
  resolved: 'RESOLVED',
  merged: 'MERGED',
  closed: 'CLOSED',
};

function verificationBadge(v: Incident['verification']) {
  switch (v) {
    case 'verified':
      return <Badge tone="green">Verified</Badge>;
    case 'flagged_verify_now':
      return <Badge tone="red">Verify now</Badge>;
    case 'flagged_verify_soon':
      return <Badge tone="amber">Verify soon</Badge>;
    case 'rejected':
      return <Badge tone="neutral">Rejected</Badge>;
    default:
      return <Badge tone="outline">Not verified</Badge>;
  }
}

export function IncidentsPage({ store }: { store: ResqStore }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'all'>('active');
  const [selected, setSelected] = useState<Incident | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const incidents = useMemo(() => {
    let list = [...store.state.incidents];
    if (statusFilter === 'active') {
      list = list.filter(
        (i) => i.status !== 'merged' && i.status !== 'closed',
      );
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (i) =>
          i.id.toLowerCase().includes(q) ||
          i.type.toLowerCase().includes(q) ||
          i.locationName.toLowerCase().includes(q),
      );
    }
    return list.sort((a, b) => {
      const sa = computeScores(a, store.now);
      const sb = computeScores(b, store.now);
      return sb.urgency - sa.urgency || sb.reliability - sa.reliability;
    });
  }, [store.state.incidents, store.now, query, statusFilter]);

  const dupKeys = useMemo(
    () => new Set(findDuplicateCandidates(store.state.incidents).map((c) => c.key)),
    [store.state.incidents],
  );

  return (
    <div>
      <PageHeader
        title="Incident Management"
        subtitle="Urgency and reliability are scored separately using unvalidated design assumptions. Low reliability flags verification — it never hides an incident."
      >
        <Button tone="primary" onClick={() => setShowAdd(true)}>
          <Plus className="h-4 w-4" /> Add Incident
        </Button>
      </PageHeader>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, type, location…"
            className="w-64 rounded-md border border-navy-700 bg-navy-900 py-1.5 pl-8 pr-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-teal-500 focus:outline-none"
          />
        </div>
        <div className="flex rounded-md border border-navy-700 p-0.5">
          {(['active', 'all'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              className={`rounded px-2.5 py-1 text-xs capitalize ${
                statusFilter === f
                  ? 'bg-navy-700 text-slate-100'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {f === 'all' ? 'All incl. merged' : 'Active'}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-slate-500">
          Sorted by urgency (descending) · {incidents.length} shown
        </span>
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[1000px] text-left text-sm">
          <thead>
            <tr className="border-b border-navy-800 text-[10px] uppercase tracking-wider text-slate-500">
              <th className="px-3 py-2.5 font-medium">ID</th>
              <th className="px-3 py-2.5 font-medium">Type / Location</th>
              <th className="px-3 py-2.5 font-medium">Sev</th>
              <th className="px-3 py-2.5 font-medium">People</th>
              <th className="px-3 py-2.5 font-medium">Vulnerability</th>
              <th className="px-3 py-2.5 font-medium">Source</th>
              <th className="px-3 py-2.5 font-medium">Reported</th>
              <th className="px-3 py-2.5 font-medium">Conf</th>
              <th className="px-3 py-2.5 font-medium">Urgency</th>
              <th className="px-3 py-2.5 font-medium">Reliability</th>
              <th className="px-3 py-2.5 font-medium">Verification</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-3 py-2.5 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {incidents.map((inc) => {
              const s = computeScores(inc, store.now);
              const ub = urgencyBand(s.urgency);
              const rb = reliabilityBand(s.reliability);
              const dup =
                dupKeys.has(`${inc.id}|x`) ||
                [...dupKeys].some((k) => k.split('|').includes(inc.id));
              return (
                <tr
                  key={inc.id}
                  className="border-b border-navy-800/50 transition hover:bg-navy-800/30"
                >
                  <td className="px-3 py-2.5">
                    <span className="font-mono text-xs text-slate-400">
                      {inc.id}
                    </span>
                    {dup && <Badge tone="orange" className="ml-1">DUP?</Badge>}
                    {(inc.status === 'merged') && (
                      <Badge tone="neutral" className="ml-1">
                        merged → {inc.mergedIntoId}
                      </Badge>
                    )}
                  </td>
                  <td className="max-w-52 px-3 py-2.5">
                    <p className="truncate text-slate-200">{inc.type}</p>
                    <p className="truncate text-xs text-slate-500">
                      {inc.locationName}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-slate-300">{inc.severity}/5</td>
                  <td className="px-3 py-2.5">
                    {inc.peopleAffected === null ? (
                      <Badge tone="amber">Missing</Badge>
                    ) : (
                      <span className="text-slate-300">{inc.peopleAffected}</span>
                    )}
                  </td>
                  <td className="max-w-40 px-3 py-2.5">
                    <p className="truncate text-xs text-slate-400">
                      {inc.vulnerability}
                    </p>
                  </td>
                  <td className="max-w-40 px-3 py-2.5">
                    <p className="truncate text-xs text-slate-400">{inc.source}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-xs text-slate-400">
                    {fmtTime(inc.reportedAt)}
                    <span className="block text-slate-600">
                      {fmtAgo(inc.reportedAt, store.now)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-300">
                    {inc.confidence.toFixed(2)}
                  </td>
                  <td className="w-24 px-3 py-2.5">
                    <span className="text-xs text-slate-300">
                      {s.urgency.toFixed(2)}
                    </span>
                    <ScoreBar value={s.urgency} tone={ub.tone} />
                    <span className="mt-0.5 block text-[9px] uppercase text-slate-600">
                      {ub.label}
                    </span>
                  </td>
                  <td className="w-24 px-3 py-2.5">
                    <span className="text-xs text-slate-300">
                      {s.reliability.toFixed(2)}
                    </span>
                    <ScoreBar value={s.reliability} tone={rb.tone} />
                    <span
                      className={`mt-0.5 block text-[9px] uppercase ${
                        rb.tone === 'bad'
                          ? 'text-red-400'
                          : rb.tone === 'warn'
                            ? 'text-amber-400'
                            : 'text-emerald-500'
                      }`}
                    >
                      {rb.label}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{verificationBadge(inc.verification)}</td>
                  <td className="px-3 py-2.5">
                    <Badge tone={inc.status === 'new' ? 'blue' : 'neutral'}>
                      {STATUS_LABELS[inc.status]}
                    </Badge>
                  </td>
                  <td className="px-3 py-2.5">
                    <Button size="sm" tone="ghost" onClick={() => setSelected(inc)}>
                      <Eye className="h-3.5 w-3.5" /> View
                    </Button>
                  </td>
                </tr>
              );
            })}
            {incidents.length === 0 && (
              <tr>
                <td colSpan={13} className="px-4 py-8 text-center text-slate-500">
                  No incidents match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>

      <p className="mt-3 text-[11px] text-slate-600">
        Duplicates (same type, ≤ 75 m, ≤ 30 min) are flagged for review on the
        Verification Queue — never auto-merged.
      </p>

      {selected && (
        <IncidentDetail
          incident={selected}
          store={store}
          onClose={() => setSelected(null)}
        />
      )}
      {showAdd && <AddIncidentForm store={store} onClose={() => setShowAdd(false)} />}
    </div>
  );
}

function IncidentDetail({
  incident,
  store,
  onClose,
}: {
  incident: Incident;
  store: ResqStore;
  onClose: () => void;
}) {
  const s = computeScores(incident, store.now);
  const ub = urgencyBand(s.urgency);
  const rb = reliabilityBand(s.reliability);
  const [status, setStatus] = useState<IncidentStatus>(incident.status);

  return (
    <Drawer title={`Incident ${incident.id}`} onClose={onClose}>
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <Field label="Type" value={incident.type} />
        <Field label="Status" value={STATUS_LABELS[incident.status]} />
        <Field label="Location" value={incident.locationName} />
        <Field
          label="Coordinates (simulated)"
          value={`${incident.lat.toFixed(4)}, ${incident.lng.toFixed(4)}`}
        />
        <Field label="Severity" value={`${incident.severity} of 5`} />
        <Field
          label="People affected"
          value={
            incident.peopleAffected === null
              ? 'Missing — needs verification'
              : String(incident.peopleAffected)
          }
        />
        <Field label="Vulnerability" value={incident.vulnerability} />
        <Field label="Source" value={incident.source} />
        <Field
          label="Reported"
          value={`${fmtTime(incident.reportedAt)} (${fmtAgo(incident.reportedAt, store.now)})`}
        />
        <Field label="Confidence" value={incident.confidence.toFixed(2)} />
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div className="rounded-md border border-navy-700 bg-navy-800/40 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Urgency score
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-100">
            {s.urgency.toFixed(2)}
          </p>
          <ScoreBar value={s.urgency} tone={ub.tone} />
          <p className="mt-1 text-[10px] text-slate-500">
            U = 0.40·S + 0.25·E + 0.25·V + 0.10·W (unvalidated design assumption)
          </p>
        </div>
        <div className="rounded-md border border-navy-700 bg-navy-800/40 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Reliability score
          </p>
          <p className="mt-1 text-2xl font-semibold text-slate-100">
            {s.reliability.toFixed(2)}
          </p>
          <ScoreBar value={s.reliability} tone={rb.tone} />
          <p className="mt-1 text-[10px] text-slate-500">
            R = C × F, F = max(0.2, 1 − age/150) (unvalidated design assumption)
          </p>
        </div>
      </div>

      {s.hasMissingData && (
        <p className="mt-3 rounded border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          Missing data: number of people affected is not reported. This lowers
          confidence and reliability. Verification recommended.
        </p>
      )}

      <div className="mt-4">
        <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Operator actions
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" tone="danger" onClick={() => store.flagVerification(incident.id, 'now')}>
            Verify Now
          </Button>
          <Button size="sm" onClick={() => store.flagVerification(incident.id, 'soon')}>
            Verify Soon
          </Button>
          <Button size="sm" tone="success" onClick={() => store.markVerified(incident.id)}>
            Mark Verified
          </Button>
          <Button size="sm" tone="primary" onClick={() => store.createRecommendation(incident.id)}>
            Recommend Route
          </Button>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <label className="text-xs text-slate-400">Update status:</label>
          <select
            value={status}
            onChange={(e) => {
              const v = e.target.value as IncidentStatus;
              setStatus(v);
              store.updateIncidentStatus(incident.id, v);
            }}
            className="rounded border border-navy-700 bg-navy-900 px-2 py-1 text-xs text-slate-200"
          >
            {(Object.keys(STATUS_LABELS) as IncidentStatus[]).map((k) => (
              <option key={k} value={k}>
                {STATUS_LABELS[k]}
              </option>
            ))}
          </select>
        </div>
      </div>
    </Drawer>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="text-sm text-slate-200">{value}</dd>
    </div>
  );
}

function Drawer({
  title,
  children,
  onClose,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="absolute right-0 top-0 flex h-full w-full max-w-lg flex-col border-l border-navy-700 bg-navy-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3">
          <h2 className="font-semibold text-slate-100">{title}</h2>
          <Button tone="ghost" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
        <div className="thin-scroll flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

function AddIncidentForm({
  store,
  onClose,
}: {
  store: ResqStore;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    type: 'Trapped civilians' as IncidentType,
    locationName: '',
    lat: '51.5100',
    lng: '-0.0950',
    severity: '3',
    peopleAffected: '',
    vulnerability: 'None known',
    vulnerabilityScore: '0.2',
    weight: '0.6',
    source: '',
    confidence: '0.8',
  });
  const [errors, setErrors] = useState<string[]>([]);

  const submit = () => {
    const errs: string[] = [];
    if (!form.locationName.trim()) errs.push('Location description is required.');
    if (!form.source.trim()) errs.push('Report source is required.');
    const lat = parseFloat(form.lat);
    const lng = parseFloat(form.lng);
    if (Number.isNaN(lat) || lat < -90 || lat > 90) errs.push('Latitude must be a number between -90 and 90.');
    if (Number.isNaN(lng) || lng < -180 || lng > 180) errs.push('Longitude must be a number between -180 and 180.');
    const sev = parseInt(form.severity, 10);
    if (Number.isNaN(sev) || sev < 1 || sev > 5) errs.push('Severity must be 1–5.');
    const people = form.peopleAffected.trim() === '' ? null : parseInt(form.peopleAffected, 10);
    if (people !== null && (Number.isNaN(people) || people < 0)) errs.push('People affected must be a non-negative number.');
    const conf = parseFloat(form.confidence);
    if (Number.isNaN(conf) || conf < 0 || conf > 1) errs.push('Confidence must be between 0 and 1.');
    const vuln = parseFloat(form.vulnerabilityScore);
    if (Number.isNaN(vuln) || vuln < 0 || vuln > 1) errs.push('Vulnerability score must be between 0 and 1.');
    const w = parseFloat(form.weight);
    if (Number.isNaN(w) || w < 0 || w > 1) errs.push('Urgency weighting must be between 0 and 1.');
    setErrors(errs);
    if (errs.length > 0) return;

    store.addIncident({
      type: form.type,
      locationName: form.locationName.trim(),
      lat,
      lng,
      severity: sev,
      peopleAffected: people,
      vulnerability: form.vulnerability.trim() || 'None known',
      vulnerabilityScore: vuln,
      weight: w,
      source: form.source.trim(),
      confidence: conf,
    });
    onClose();
  };

  const inputCls =
    'w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-slate-200 placeholder:text-slate-600 focus:border-teal-500 focus:outline-none';

  return (
    <Drawer title="Add New Incident" onClose={onClose}>
      {errors.length > 0 && (
        <div className="mb-3 rounded border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
          <ul className="list-disc space-y-0.5 pl-4">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="space-y-3">
        <Labeled label="Incident type">
          <select
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value as IncidentType })}
            className={inputCls}
          >
            {INCIDENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Labeled>
        <Labeled label="Location description *">
          <input
            className={inputCls}
            value={form.locationName}
            onChange={(e) => setForm({ ...form, locationName: e.target.value })}
            placeholder="e.g. Elm Terrace basement flat"
          />
        </Labeled>
        <div className="grid grid-cols-2 gap-3">
          <Labeled label="Latitude *">
            <input className={inputCls} value={form.lat} onChange={(e) => setForm({ ...form, lat: e.target.value })} />
          </Labeled>
          <Labeled label="Longitude *">
            <input className={inputCls} value={form.lng} onChange={(e) => setForm({ ...form, lng: e.target.value })} />
          </Labeled>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Labeled label="Severity (1–5) *">
            <input className={inputCls} value={form.severity} onChange={(e) => setForm({ ...form, severity: e.target.value })} />
          </Labeled>
          <Labeled label="People affected (blank if unknown)">
            <input
              className={inputCls}
              value={form.peopleAffected}
              onChange={(e) => setForm({ ...form, peopleAffected: e.target.value })}
              placeholder="Unknown"
            />
          </Labeled>
        </div>
        <Labeled label="Vulnerability notes">
          <input
            className={inputCls}
            value={form.vulnerability}
            onChange={(e) => setForm({ ...form, vulnerability: e.target.value })}
          />
        </Labeled>
        <div className="grid grid-cols-3 gap-3">
          <Labeled label="Vulnerability score 0–1">
            <input className={inputCls} value={form.vulnerabilityScore} onChange={(e) => setForm({ ...form, vulnerabilityScore: e.target.value })} />
          </Labeled>
          <Labeled label="Urgency weight 0–1">
            <input className={inputCls} value={form.weight} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
          </Labeled>
          <Labeled label="Confidence 0–1">
            <input className={inputCls} value={form.confidence} onChange={(e) => setForm({ ...form, confidence: e.target.value })} />
          </Labeled>
        </div>
        <Labeled label="Report source *">
          <input
            className={inputCls}
            value={form.source}
            onChange={(e) => setForm({ ...form, source: e.target.value })}
            placeholder="e.g. Emergency call 112"
          />
        </Labeled>
        <div className="flex justify-end gap-2 pt-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button tone="primary" onClick={submit}>
            Add Incident
          </Button>
        </div>
      </div>
    </Drawer>
  );
}

function Labeled({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] uppercase tracking-wide text-slate-500">
        {label}
      </span>
      {children}
    </label>
  );
}
