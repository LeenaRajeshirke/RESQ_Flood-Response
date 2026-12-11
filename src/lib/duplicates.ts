// RESQ duplicate detection — deterministic rule-based candidate matching.
// A duplicate candidate requires ALL of:
//   - same incident type
//   - locations within 75 metres
//   - report times within 30 minutes
// Candidates are never auto-merged; an operator must confirm.

import type { Incident } from '@/types';

export const DUPLICATE_RULES = {
  maxDistanceMetres: 75,
  maxTimeDeltaMinutes: 30,
} as const;

export interface DuplicateCandidate {
  key: string; // "olderId|newerId"
  older: Incident;
  newer: Incident;
  distanceM: number;
  timeDeltaMinutes: number;
}

/** Haversine distance in metres. */
export function distanceMetres(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function findDuplicateCandidates(
  incidents: Incident[],
): DuplicateCandidate[] {
  const active = incidents.filter(
    (i) => i.status !== 'merged' && i.status !== 'closed' && i.status !== 'resolved',
  );
  const candidates: DuplicateCandidate[] = [];
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.type !== b.type) continue;
      const older = a.reportedAt <= b.reportedAt ? a : b;
      const newer = a.reportedAt <= b.reportedAt ? b : a;
      const timeDeltaMinutes = (newer.reportedAt - older.reportedAt) / 60_000;
      if (timeDeltaMinutes > DUPLICATE_RULES.maxTimeDeltaMinutes) continue;
      const distanceM = distanceMetres(a, b);
      if (distanceM > DUPLICATE_RULES.maxDistanceMetres) continue;
      candidates.push({
        key: `${older.id}|${newer.id}`,
        older,
        newer,
        distanceM,
        timeDeltaMinutes,
      });
    }
  }
  return candidates;
}
