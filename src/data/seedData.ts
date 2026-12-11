// Synthetic demonstration data for RESQ.
// All locations, incidents, roads and reports are illustrative only.

import type {
  DecisionLogEntry,
  Incident,
  RoadSegment,
  VerificationTask,
} from '@/types';

const MINUTE = 60_000;

// Synthetic city: "Riverton" (illustrative urban flood scene).
export const CITY_CENTER: [number, number] = [51.5074, -0.0985];

interface RoadSeed {
  id: string;
  name: string;
  status: RoadSegment['status'];
  source: string;
  minutesAgo: number;
  verification: RoadSegment['verification'];
  baseTravelMinutes: number;
  coords: [number, number][];
  claim?: { status: RoadSegment['status']; source: string; minutesAgo: number; note?: string };
}

const ROAD_SEEDS: RoadSeed[] = [
  {
    id: 'RD-01',
    name: 'Harbour Bridge Approach',
    status: 'BLOCKED',
    source: 'Field team F2',
    minutesAgo: 12,
    verification: 'confirmed',
    baseTravelMinutes: 4,
    coords: [
      [51.5045, -0.1055],
      [51.5064, -0.1026],
      [51.5088, -0.1005],
    ],
  },
  {
    id: 'RD-02',
    name: 'Riverside Drive',
    status: 'OPEN',
    source: 'Field team F1',
    minutesAgo: 8,
    verification: 'confirmed',
    baseTravelMinutes: 6,
    coords: [
      [51.5088, -0.1005],
      [51.5108, -0.0972],
      [51.5126, -0.0941],
    ],
  },
  {
    id: 'RD-03',
    name: 'Mill Lane',
    status: 'OPEN',
    source: 'CCTV operator',
    minutesAgo: 20,
    verification: 'confirmed',
    baseTravelMinutes: 3,
    coords: [
      [51.5126, -0.0941],
      [51.5142, -0.0905],
      [51.5158, -0.0871],
    ],
  },
  {
    id: 'RD-04',
    name: 'Kingsway Underpass',
    status: 'UNKNOWN',
    source: 'Social media photo (unverified)',
    minutesAgo: 42,
    verification: 'unverified',
    baseTravelMinutes: 5,
    coords: [
      [51.5088, -0.1005],
      [51.5072, -0.0968],
      [51.5058, -0.0929],
    ],
    claim: {
      status: 'OPEN',
      source: 'Traffic control desk',
      minutesAgo: 30,
      note: 'Claims passable as of last check; no field confirmation yet.',
    },
  },
  {
    id: 'RD-05',
    name: 'Old Market Street',
    status: 'OPEN',
    source: 'Field team F1',
    minutesAgo: 15,
    verification: 'confirmed',
    baseTravelMinutes: 7,
    coords: [
      [51.5058, -0.0929],
      [51.5066, -0.0891],
      [51.5082, -0.0852],
    ],
  },
  {
    id: 'RD-06',
    name: 'Northgate Avenue',
    status: 'OPEN',
    source: 'Operator entered',
    minutesAgo: 25,
    verification: 'confirmed',
    baseTravelMinutes: 5,
    coords: [
      [51.5126, -0.0941],
      [51.5120, -0.0998],
      [51.5106, -0.1042],
    ],
  },
  {
    id: 'RD-07',
    name: 'Docklands Road',
    status: 'UNKNOWN',
    source: 'Reported by caller (unverified)',
    minutesAgo: 75,
    verification: 'unverified',
    baseTravelMinutes: 6,
    coords: [
      [51.5106, -0.1042],
      [51.5088, -0.1005],
    ],
  },
  {
    id: 'RD-08',
    name: 'Cathedral Row',
    status: 'OPEN',
    source: 'CCTV operator',
    minutesAgo: 10,
    verification: 'confirmed',
    baseTravelMinutes: 4,
    coords: [
      [51.5106, -0.1042],
      [51.5118, -0.1068],
      [51.5132, -0.1092],
    ],
  },
  {
    id: 'RD-09',
    name: 'Foundry Street',
    status: 'OPEN',
    source: 'Field team F3',
    minutesAgo: 18,
    verification: 'confirmed',
    baseTravelMinutes: 5,
    coords: [
      [51.5132, -0.1092],
      [51.5126, -0.0941],
    ],
  },
  {
    id: 'RD-10',
    name: 'Southwell Pass',
    status: 'OPEN',
    source: 'Operator entered',
    minutesAgo: 6,
    verification: 'confirmed',
    baseTravelMinutes: 8,
    coords: [
      [51.5082, -0.0852],
      [51.5158, -0.0871],
    ],
  },
  {
    id: 'RD-11',
    name: 'Quayside Link',
    status: 'BLOCKED',
    source: 'Field team F3',
    minutesAgo: 22,
    verification: 'confirmed',
    baseTravelMinutes: 5,
    coords: [
      [51.5158, -0.0871],
      [51.5162, -0.0822],
    ],
  },
  {
    id: 'RD-12',
    name: 'Central Way',
    status: 'OPEN',
    source: 'Traffic control desk',
    minutesAgo: 9,
    verification: 'confirmed',
    baseTravelMinutes: 3,
    coords: [
      [51.5088, -0.1005],
      [51.5108, -0.0972],
    ],
  },
];

export function buildInitialRoads(now: number): RoadSegment[] {
  return ROAD_SEEDS.map((seed) => {
    const updatedAt = now - seed.minutesAgo * MINUTE;
    const claims = [
      {
        id: `CL-${seed.id}-${seed.minutesAgo}`,
        roadId: seed.id,
        claimedStatus: seed.status,
        source: seed.source,
        reportedAt: updatedAt,
      },
    ];
    if (seed.claim) {
      claims.push({
        id: `CL-${seed.id}-alt`,
        roadId: seed.id,
        claimedStatus: seed.claim.status,
        source: seed.claim.source,
        reportedAt: now - seed.claim.minutesAgo * MINUTE,
        note: seed.claim.note,
      });
    }
    return {
      id: seed.id,
      name: seed.name,
      coordinates: seed.coords,
      status: seed.status,
      source: seed.source,
      updatedAt,
      // UNKNOWN evidence expires after 60 minutes per design rules.
      expiresAt:
        seed.status === 'UNKNOWN'
          ? Math.min(updatedAt + 60 * MINUTE, now + 60 * MINUTE)
          : now + 24 * 60 * MINUTE,
      verification: seed.verification,
      baseTravelMinutes: seed.baseTravelMinutes,
      claims,
    };
  });
}

interface IncidentSeed {
  id: string;
  type: Incident['type'];
  locationName: string;
  lat: number;
  lng: number;
  severity: number;
  peopleAffected: number | null;
  vulnerability: string;
  vulnerabilityScore: number;
  weight: number;
  source: string;
  minutesAgo: number;
  confidence: number;
  status: Incident['status'];
  verification: Incident['verification'];
}

const INCIDENT_SEEDS: IncidentSeed[] = [
  {
    id: 'INC-001',
    type: 'Trapped civilians',
    locationName: 'Elm Terrace basement flat',
    lat: 51.5158,
    lng: -0.0871,
    severity: 5,
    peopleAffected: 6,
    vulnerability: 'Two elderly residents, one child',
    vulnerabilityScore: 0.9,
    weight: 1.0,
    source: 'Emergency call 112',
    minutesAgo: 25,
    confidence: 0.9,
    status: 'in_progress',
    verification: 'verified',
  },
  {
    id: 'INC-002',
    type: 'Medical emergency',
    locationName: 'Riverside Drive no. 42',
    lat: 51.5108,
    lng: -0.0972,
    severity: 4,
    peopleAffected: 1,
    vulnerability: 'Dialysis patient, needs transport',
    vulnerabilityScore: 0.7,
    weight: 0.9,
    source: 'Emergency call 112',
    minutesAgo: 14,
    confidence: 0.85,
    status: 'new',
    verification: 'not_verified',
  },
  {
    id: 'INC-003',
    type: 'Stranded vehicle',
    locationName: 'Kingsway Underpass',
    lat: 51.5072,
    lng: -0.0968,
    severity: 2,
    peopleAffected: 2,
    vulnerability: 'None known',
    vulnerabilityScore: 0.2,
    weight: 0.5,
    source: 'Social media report',
    minutesAgo: 55,
    confidence: 0.5,
    status: 'new',
    verification: 'flagged_verify_soon',
  },
  {
    id: 'INC-004',
    type: 'Rising water',
    locationName: 'Mill Lane shops',
    lat: 51.5142,
    lng: -0.0905,
    severity: 3,
    peopleAffected: null,
    vulnerability: 'Unknown — not yet reported',
    vulnerabilityScore: 0.4,
    weight: 0.6,
    source: 'CCTV operator',
    minutesAgo: 33,
    confidence: 0.6,
    status: 'new',
    verification: 'flagged_verify_now',
  },
  {
    id: 'INC-005',
    type: 'Trapped civilians',
    locationName: 'Elm Terrace, rear annex',
    lat: 51.5161,
    lng: -0.0866,
    severity: 5,
    peopleAffected: 4,
    vulnerability: 'Elderly resident',
    vulnerabilityScore: 0.9,
    weight: 1.0,
    source: 'Neighbour phone call',
    minutesAgo: 9,
    confidence: 0.75,
    status: 'new',
    verification: 'not_verified',
  },
  {
    id: 'INC-006',
    type: 'Missing person',
    locationName: 'Docklands Road near pier',
    lat: 51.5096,
    lng: -0.1030,
    severity: 4,
    peopleAffected: 1,
    vulnerability: 'Adult, last seen on foot',
    vulnerabilityScore: 0.6,
    weight: 0.9,
    source: 'Emergency call 112',
    minutesAgo: 47,
    confidence: 0.7,
    status: 'new',
    verification: 'not_verified',
  },
];

export function buildInitialIncidents(now: number): Incident[] {
  return INCIDENT_SEEDS.map((seed) => ({
    ...seed,
    reportedAt: now - seed.minutesAgo * MINUTE,
  }));
}

export function buildInitialVerificationTasks(): VerificationTask[] {
  return [
    {
      id: 'VT-001',
      category: 'duplicate',
      title: 'INC-001 / INC-005 — possible duplicate reports',
      reason:
        'Same incident type, locations within 75 m, report times within 30 min. Merge requires operator confirmation.',
      createdAt: Date.now() - 9 * MINUTE,
      refId: 'INC-001|INC-005',
      resolved: false,
    },
    {
      id: 'VT-002',
      category: 'conflicting_road',
      title: 'RD-04 Kingsway Underpass — conflicting claims',
      reason:
        'Unverified social-media claim (status unclear) conflicts with traffic control desk claim of OPEN. Road remains excluded while a valid BLOCKED claim stands.',
      createdAt: Date.now() - 40 * MINUTE,
      refId: 'RD-04',
      resolved: false,
    },
    {
      id: 'VT-003',
      category: 'missing_data',
      title: 'INC-004 — people affected not reported',
      reason:
        'Number of people affected is missing, which reduces confidence in the urgency calculation.',
      createdAt: Date.now() - 33 * MINUTE,
      refId: 'INC-004',
      resolved: false,
    },
    {
      id: 'VT-004',
      category: 'low_reliability',
      title: 'INC-003 — low reliability score',
      reason:
        'Old social-media report with low confidence. Reliability is below threshold: verify soon. The incident is never hidden automatically.',
      createdAt: Date.now() - 55 * MINUTE,
      refId: 'INC-003',
      resolved: false,
    },
    {
      id: 'VT-005',
      category: 'expired_evidence',
      title: 'RD-07 Docklands Road — evidence expired',
      reason:
        'UNKNOWN road information expires after 60 minutes. No valid current evidence exists for this segment.',
      createdAt: Date.now() - 15 * MINUTE,
      refId: 'RD-07',
      resolved: false,
    },
  ];
}

export function buildInitialLog(now: number): DecisionLogEntry[] {
  return [
    {
      id: 'LOG-0001',
      at: now - 30 * MINUTE,
      actor: 'operator',
      action: 'SESSION_START',
      detail: 'RESQ demonstration session started with synthetic dataset v1.',
    },
  ];
}
