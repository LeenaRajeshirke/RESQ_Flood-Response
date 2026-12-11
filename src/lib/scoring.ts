// RESQ incident scoring — deterministic design formulas.
//
// UNVALIDATED DESIGN ASSUMPTIONS (not experimentally validated):
//   Urgency:      U = 0.40*S + 0.25*E + 0.25*V + 0.10*W
//   Reliability:  R = C * F
//   Freshness:    F = max(0.2, 1 - age/150)   (age in minutes)
// Thresholds (VERIFY NOW / VERIFY SOON) are also unvalidated design choices.

import type { Incident } from '@/types';

export const SCORING_ASSUMPTIONS = {
  weights: { S: 0.4, E: 0.25, V: 0.25, W: 0.1 },
  freshnessHalflifeMinutes: 150,
  freshnessFloor: 0.2,
  verifyNowReliability: 0.4,
  verifySoonReliability: 0.6,
  label: 'Unvalidated design assumptions',
} as const;

export interface IncidentScores {
  urgency: number; // 0..1
  reliability: number; // 0..1
  freshness: number; // 0..1 (>= 0.2)
  ageMinutes: number;
  verifyNow: boolean;
  verifySoon: boolean;
  hasMissingData: boolean;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Normalise exposed people count to 0..1 (50+ people saturates at 1). */
function normalisePeople(people: number | null): number {
  if (people === null || people <= 0) return 0;
  return clamp01(people / 50);
}

export function computeScores(
  incident: Incident,
  now: number,
): IncidentScores {
  const ageMinutes = Math.max(0, (now - incident.reportedAt) / 60_000);

  const S = clamp01(incident.severity / 5);
  const E = normalisePeople(incident.peopleAffected);
  const V = clamp01(incident.vulnerabilityScore);
  const W = clamp01(incident.weight);
  const C = clamp01(incident.confidence);

  const urgency =
    SCORING_ASSUMPTIONS.weights.S * S +
    SCORING_ASSUMPTIONS.weights.E * E +
    SCORING_ASSUMPTIONS.weights.V * V +
    SCORING_ASSUMPTIONS.weights.W * W;

  const freshness = Math.max(
    SCORING_ASSUMPTIONS.freshnessFloor,
    1 - ageMinutes / SCORING_ASSUMPTIONS.freshnessHalflifeMinutes,
  );

  const reliability = C * freshness;

  return {
    urgency,
    reliability,
    freshness,
    ageMinutes,
    verifyNow: reliability < SCORING_ASSUMPTIONS.verifyNowReliability,
    verifySoon:
      !(
        reliability < SCORING_ASSUMPTIONS.verifyNowReliability
      ) && reliability < SCORING_ASSUMPTIONS.verifySoonReliability,
    hasMissingData: incident.peopleAffected === null,
  };
}

export function urgencyBand(urgency: number): {
  label: string;
  tone: 'high' | 'medium' | 'low';
} {
  if (urgency >= 0.7) return { label: 'HIGH', tone: 'high' };
  if (urgency >= 0.4) return { label: 'MEDIUM', tone: 'medium' };
  return { label: 'LOW', tone: 'low' };
}

export function reliabilityBand(reliability: number): {
  label: string;
  tone: 'ok' | 'warn' | 'bad';
} {
  if (reliability >= SCORING_ASSUMPTIONS.verifySoonReliability)
    return { label: 'GOOD', tone: 'ok' };
  if (reliability >= SCORING_ASSUMPTIONS.verifyNowReliability)
    return { label: 'VERIFY SOON', tone: 'warn' };
  return { label: 'VERIFY NOW', tone: 'bad' };
}
