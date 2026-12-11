// RESQ road ledger — evidence rules for road status and expiry.
//
// Rules (deterministic, no AI involvement):
//   - OPEN requires field or operator confirmation.
//   - BLOCKED segments are immediately excluded from recommended routes.
//   - UNKNOWN means no valid current evidence; usable only with routing
//     penalty and a visible warning, and evidence expires after 60 minutes.
//   - Conflicting claims stay visible; the road stays excluded while a valid
//     BLOCKED claim stands.

import type { RoadSegment, RoadStatus } from '@/types';

export const ROAD_RULES = {
  unknownExpiryMinutes: 60,
  unknownPenaltyMinutes: 10, // routing penalty per UNKNOWN segment
  unknownPenaltyFactor: 2.0, // travel-time multiplier on UNKNOWN segments
} as const;

export interface RoadConflict {
  roadId: string;
  claims: RoadSegment['claims'];
  blockingClaimSource: string;
}

export function isUnknownExpired(road: RoadSegment, now: number): boolean {
  return road.status === 'UNKNOWN' && now >= road.expiresAt;
}

/** Roads with a standing BLOCKED claim — excluded from routing. */
export function isExcludedFromRouting(
  road: RoadSegment,
  now: number,
): boolean {
  if (road.status === 'BLOCKED') return true;
  // A valid (unexpired) BLOCKED claim keeps the road excluded even if the
  // nominal ledger status is UNKNOWN, until an operator resolves the conflict.
  const hasValidBlockedClaim = road.claims.some(
    (c) =>
      c.claimedStatus === 'BLOCKED' &&
      now - c.reportedAt <= ROAD_RULES.unknownExpiryMinutes * 2 * 60_000,
  );
  return hasValidBlockedClaim;
}

export function findConflicts(
  roads: RoadSegment[],
  now: number,
): RoadConflict[] {
  const conflicts: RoadConflict[] = [];
  for (const road of roads) {
    const statuses = new Set(road.claims.map((c) => c.claimedStatus));
    if (statuses.size > 1) {
      const blockedClaim = road.claims
        .filter((c) => c.claimedStatus === 'BLOCKED')
        .sort((a, b) => b.reportedAt - a.reportedAt)[0];
      conflicts.push({
        roadId: road.id,
        claims: [...road.claims].sort((a, b) => b.reportedAt - a.reportedAt),
        blockingClaimSource: blockedClaim
          ? blockedClaim.source
          : 'multiple sources',
      });
    }
  }
  return conflicts;
}

export const ROAD_STATUS_META: Record<
  RoadStatus,
  { color: string; label: string }
> = {
  OPEN: { color: '#10b981', label: 'OPEN' },
  BLOCKED: { color: '#ef4444', label: 'BLOCKED' },
  UNKNOWN: { color: '#f59e0b', label: 'UNKNOWN' },
};
