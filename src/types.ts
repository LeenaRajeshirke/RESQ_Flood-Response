// RESQ shared type definitions.
// All data in this prototype is synthetic demonstration data.

export type IncidentType =
  | 'Trapped civilians'
  | 'Medical emergency'
  | 'Structural collapse'
  | 'Stranded vehicle'
  | 'Rising water'
  | 'Missing person';

export type IncidentStatus =
  | 'new'
  | 'in_progress'
  | 'resolved'
  | 'merged'
  | 'closed';

export type VerificationStatus =
  | 'not_verified'
  | 'flagged_verify_now'
  | 'flagged_verify_soon'
  | 'verified'
  | 'rejected';

export interface Incident {
  id: string;
  type: IncidentType;
  locationName: string;
  lat: number;
  lng: number;
  severity: number; // 1..5
  peopleAffected: number | null; // null = missing data
  vulnerability: string; // e.g. "elderly present", "children", "none known"
  vulnerabilityScore: number; // 0..1 (normalised)
  weight: number; // urgency weighting W, 0..1
  source: string;
  reportedAt: number; // epoch ms
  confidence: number; // 0..1
  status: IncidentStatus;
  verification: VerificationStatus;
  mergedIntoId?: string;
}

export type RoadStatus = 'OPEN' | 'BLOCKED' | 'UNKNOWN';

export type RoadVerification = 'unverified' | 'confirmed';

export interface RoadClaim {
  id: string;
  roadId: string;
  claimedStatus: RoadStatus;
  source: string;
  reportedAt: number;
  note?: string;
}

export interface RoadSegment {
  id: string;
  name: string;
  coordinates: [number, number][]; // [lat, lng] polyline
  status: RoadStatus;
  source: string;
  updatedAt: number;
  expiresAt: number;
  verification: RoadVerification;
  baseTravelMinutes: number;
  claims: RoadClaim[]; // conflicting claims history for this segment
}

export type RecommendationStatus =
  | 'pending_review'
  | 'withdrawn'
  | 'approved'
  | 'modified'
  | 'rejected'
  | 'superseded';

export type OperatorDecision = 'APPROVE' | 'MODIFY' | 'REJECT';

export interface RouteLeg {
  fromNodeId: string;
  toNodeId: string;
  roadId: string;
  roadName: string;
  status: RoadStatus;
  distanceKm: number;
  travelMinutes: number;
}

export interface Recommendation {
  id: string;
  createdAt: number;
  incidentId: string;
  pathRoadIds: string[]; // ordered road segment ids
  legs: RouteLeg[];
  totalDistanceKm: number;
  totalTravelMinutes: number;
  usesUnknown: boolean;
  unknownRoadIds: string[];
  warnings: string[];
  rationale: string;
  status: RecommendationStatus;
  decision: OperatorDecision | null;
  decisionAt: number | null;
  decisionNote: string;
  modifiedNote?: string;
  withdrawnReason?: string;
  supersededById?: string;
}

export interface VerificationTask {
  id: string;
  category:
    | 'duplicate'
    | 'conflicting_road'
    | 'missing_data'
    | 'expired_evidence'
    | 'low_reliability';
  title: string;
  reason: string;
  createdAt: number;
  refId: string; // incident id, road id, or merge-pair key
  resolved: boolean;
}

export interface Notification {
  id: string;
  kind: 'info' | 'warning' | 'critical' | 'success';
  title: string;
  body: string;
  at: number;
  read: boolean;
}

export interface DecisionLogEntry {
  id: string;
  at: number;
  actor: 'operator' | 'system';
  action: string;
  detail: string;
}
