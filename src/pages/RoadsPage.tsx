import { useMemo, useState } from 'react';
import { MapContainer, Polyline, Popup, TileLayer, Marker, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { AlertTriangle, Clock, RefreshCw } from 'lucide-react';
import type { RoadSegment, RoadStatus } from '@/types';
import type { ResqStore } from '@/store/useResqStore';
import { Badge, Button, Card, PageHeader, fmtAgo, fmtTime } from '@/components/ui';
import { CITY_CENTER } from '@/data/seedData';
import { ROAD_STATUS_META, ROAD_RULES, isUnknownExpired } from '@/lib/roads';

const SOURCES = [
  'Field team F1',
  'Field team F2',
  'Field team F3',
  'CCTV operator',
  'Traffic control desk',
  'Operator entered',
];

export function RoadsPage({ store }: { store: ResqStore }) {
  const [selectedRoadId, setSelectedRoadId] = useState<string | null>(null);

  const selected = store.state.roads.find((r) => r.id === selectedRoadId) ?? null;

  return (
    <div>
      <PageHeader
        title="Road Intelligence"
        subtitle="Evidence ledger for road segments. BLOCKED roads are excluded from routes immediately. UNKNOWN means no valid current evidence and expires after 60 minutes."
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <div className="relative">
            <MapContainer
              center={CITY_CENTER}
              zoom={14}
              className="h-[560px] w-full"
              scrollWheelZoom
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {store.state.roads.map((road) => {
                const expired = isUnknownExpired(road, store.now);
                const color = road.status === 'OPEN' ? ROAD_STATUS_META.OPEN.color : road.status === 'BLOCKED' ? ROAD_STATUS_META.BLOCKED.color : ROAD_STATUS_META.UNKNOWN.color;
                return (
                  <Polyline
                    key={`${road.id}-${road.status}-${road.updatedAt}`}
                    positions={road.coordinates}
                    pathOptions={{
                      color,
                      weight: road.id === selectedRoadId ? 8 : 5,
                      opacity: expired ? 0.45 : 0.9,
                      dashArray: road.status === 'UNKNOWN' ? '8 8' : undefined,
                    }}
                    eventHandlers={{
                      click: () => setSelectedRoadId(road.id),
                    }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <p className="font-semibold">{road.id} — {road.name}</p>
                        <p className="mt-1">
                          Status: <strong>{road.status}</strong>
                          {expired ? ' (EVIDENCE EXPIRED)' : ''}
                        </p>
                        <p>Source: {road.source}</p>
                        <p>Updated: {fmtAgo(road.updatedAt, store.now)}</p>
                        <p className="mt-1 text-slate-400">
                          Click the segment, then use the ledger panel to update status.
                        </p>
                      </div>
                    </Popup>
                  </Polyline>
                );
              })}
              {/* Incident markers */}
              {store.state.incidents
                .filter((i) => i.status !== 'merged' && i.status !== 'closed')
                .map((inc) => (
                  <CircleMarker
                    key={inc.id}
                    center={[inc.lat, inc.lng]}
                    radius={7}
                    pathOptions={{
                      color: '#f8fafc',
                      weight: 1.5,
                      fillColor: '#38bdf8',
                      fillOpacity: 0.9,
                    }}
                  >
                    <Popup>
                      <div className="text-xs">
                        <p className="font-semibold">{inc.id}</p>
                        <p>{inc.type}</p>
                        <p>{inc.locationName}</p>
                      </div>
                    </Popup>
                  </CircleMarker>
                ))}
            </MapContainer>
            <div className="pointer-events-none absolute bottom-3 left-3 z-[1000] rounded bg-navy-950/85 px-3 py-2 text-[10px] leading-relaxed text-slate-300 ring-1 ring-navy-700">
              <p className="font-semibold uppercase tracking-wide text-slate-200">
                Simulated road network
              </p>
              <p>Illustrative segments — not real navigation data.</p>
              <p className="mt-1">
                <span className="mr-1 inline-block h-2 w-4 rounded bg-emerald-500 align-middle" /> OPEN
                <span className="mx-1 inline-block h-2 w-4 rounded bg-red-500 align-middle" /> BLOCKED
                <span className="mx-1 inline-block h-2 w-4 rounded bg-amber-500 align-middle" /> UNKNOWN
                <span className="ml-1">(dashed)</span>
              </p>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          <RoadLedger
            store={store}
            selected={selected}
            onSelect={setSelectedRoadId}
          />
          {selected && (
            <RoadUpdateForm store={store} road={selected} />
          )}
        </div>
      </div>
    </div>
  );
}

function RoadLedger({
  store,
  selected,
  onSelect,
}: {
  store: ResqStore;
  selected: RoadSegment | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-100">Road evidence ledger</h2>
        <Badge tone="teal">{store.state.roads.length} segments</Badge>
      </div>
      <div className="thin-scroll max-h-[460px] divide-y divide-navy-800/60 overflow-y-auto">
        {store.state.roads.map((road) => {
          const expired = isUnknownExpired(road, store.now);
          const conflict = new Set(road.claims.map((c) => c.claimedStatus)).size > 1;
          return (
            <button
              key={road.id}
              onClick={() => onSelect(road.id)}
              className={`block w-full px-4 py-2.5 text-left transition hover:bg-navy-800/40 ${
                selected?.id === road.id ? 'bg-navy-800/60' : ''
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-slate-500">{road.id}</span>
                <div className="flex items-center gap-1">
                  {conflict && <Badge tone="red">Conflict</Badge>}
                  {expired && <Badge tone="amber">Expired</Badge>}
                  <Badge
                    tone={
                      road.status === 'OPEN'
                        ? 'green'
                        : road.status === 'BLOCKED'
                          ? 'red'
                          : 'amber'
                    }
                  >
                    {road.status}
                  </Badge>
                </div>
              </div>
              <p className="mt-0.5 text-sm text-slate-200">{road.name}</p>
              <p className="text-xs text-slate-500">
                {road.source} · updated {fmtAgo(road.updatedAt, store.now)}
                {road.status === 'UNKNOWN' && !expired && (
                  <> · expires {fmtAgo(road.expiresAt, store.now) === 'just now' ? 'now' : `in ${Math.max(0, Math.round((road.expiresAt - store.now) / 60000))} min`}</>
                )}
              </p>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

function RoadUpdateForm({ store, road }: { store: ResqStore; road: RoadSegment }) {
  const [status, setStatus] = useState<RoadStatus>(road.status);
  const [source, setSource] = useState(road.source);
  const conflict = new Set(road.claims.map((c) => c.claimedStatus)).size > 1;

  return (
    <Card className="p-4">
      <h3 className="text-sm font-semibold text-slate-100">
        Update {road.id} — {road.name}
      </h3>

      {conflict && (
        <div className="mt-3 rounded border border-red-500/40 bg-red-500/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
            <AlertTriangle className="h-3.5 w-3.5" /> Conflicting claims visible
          </p>
          <ul className="mt-2 space-y-1.5">
            {[...road.claims]
              .sort((a, b) => b.reportedAt - a.reportedAt)
              .map((c) => (
                <li key={c.id} className="text-xs text-slate-300">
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
                  </Badge>{' '}
                  <span className="text-slate-400">{c.source}</span> ·{' '}
                  {fmtTime(c.reportedAt)}
                  {c.note && <p className="ml-1 text-slate-500">{c.note}</p>}
                </li>
              ))}
          </ul>
          <p className="mt-2 text-[11px] text-red-300/80">
            Road stays excluded from routing while a valid BLOCKED claim stands.
            Operator resolution required.
          </p>
          <div className="mt-2 flex gap-2">
            <Button
              size="sm"
              tone="success"
              onClick={() => {
                store.resolveRoadConflict(road.id, 'OPEN', 'Operator conflict resolution');
              }}
            >
              Resolve as OPEN
            </Button>
            <Button
              size="sm"
              tone="danger"
              onClick={() => {
                store.resolveRoadConflict(road.id, 'BLOCKED', 'Operator conflict resolution');
              }}
            >
              Resolve as BLOCKED
            </Button>
          </div>
        </div>
      )}

      <div className="mt-3 space-y-3">
        <label className="block">
          <span className="mb-1 block text-[10px] uppercase tracking-wide text-slate-500">
            Status
          </span>
          <div className="flex gap-1.5">
            {(['OPEN', 'BLOCKED', 'UNKNOWN'] as RoadStatus[]).map((st) => (
              <button
                key={st}
                onClick={() => setStatus(st)}
                className={`flex-1 rounded border px-2 py-1.5 text-xs font-semibold transition ${
                  status === st
                    ? st === 'OPEN'
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : st === 'BLOCKED'
                        ? 'border-red-500 bg-red-500/15 text-red-300'
                        : 'border-amber-500 bg-amber-500/15 text-amber-300'
                    : 'border-navy-700 text-slate-400 hover:border-navy-600'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </label>
        <label className="block">
          <span className="mb-1 flex items-center gap-1 text-[10px] uppercase tracking-wide text-slate-500">
            <RefreshCw className="h-3 w-3" /> Information source
          </span>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-slate-200"
          >
            {SOURCES.map((src) => (
              <option key={src}>{src}</option>
            ))}
            {!SOURCES.includes(road.source) && <option>{road.source}</option>}
          </select>
        </label>
        <Button
          tone="primary"
          className="w-full justify-center"
          onClick={() => store.setRoadStatus(road.id, status, source)}
        >
          <Clock className="h-4 w-4" /> Apply Update
        </Button>
        {status === 'OPEN' && (
          <p className="text-[11px] text-slate-500">
            OPEN will be recorded as operator-confirmed evidence.
          </p>
        )}
        {status === 'BLOCKED' && (
          <p className="text-[11px] text-red-300/90">
            Setting BLOCKED immediately withdraws any route that uses this
            segment and triggers recalculation.
          </p>
        )}
        {status === 'UNKNOWN' && (
          <p className="text-[11px] text-amber-300/90">
            UNKNOWN resets the 60-minute evidence expiry clock. Routing through
            UNKNOWN segments carries a penalty of +{ROAD_RULES.unknownPenaltyMinutes}{' '}
            min and a visible warning.
          </p>
        )}
      </div>
    </Card>
  );
}
