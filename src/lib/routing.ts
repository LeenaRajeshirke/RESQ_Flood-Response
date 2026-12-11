// RESQ routing engine — simulated road graph (clearly labelled as a prototype).
//
// The production system intends OSMnx + NetworkX routing on real
// OpenStreetMap data. For this concept prototype we run the same
// Dijkstra-style evidence-aware shortest-path logic over a small simulated
// graph built from synthetic road segments. Distances and travel times are
// SIMULATED VALUES only — they are not real-world safe routes.

import type { RoadSegment, RouteLeg } from '@/types';
import { ROAD_RULES, isExcludedFromRouting, isUnknownExpired } from './roads';

export interface GraphNode {
  id: string;
  lat: number;
  lng: number;
}

export interface RoutingResult {
  ok: boolean;
  legs: RouteLeg[];
  pathRoadIds: string[];
  totalDistanceKm: number;
  totalTravelMinutes: number;
  usesUnknown: boolean;
  unknownRoadIds: string[];
  rationale: string;
  warnings: string[];
}

function key(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

/** Build the simulated graph from road segments. Nodes are shared endpoints. */
export function buildGraph(roads: RoadSegment[]) {
  const nodes = new Map<string, GraphNode>();
  const adjacency = new Map<
    string,
    { roadId: string; toKey: string; distanceKm: number }[]
  >();

  for (const road of roads) {
    const coords = road.coordinates;
    for (let i = 0; i < coords.length; i++) {
      const k = key(coords[i][0], coords[i][1]);
      if (!nodes.has(k)) {
        nodes.set(k, { id: k, lat: coords[i][0], lng: coords[i][1] });
      }
      adjacency.set(k, adjacency.get(k) ?? []);
      if (i > 0) {
        const prevKey = key(coords[i - 1][0], coords[i - 1][1]);
        const prev = nodes.get(prevKey)!;
        const cur = { lat: coords[i][0], lng: coords[i][1] };
        const d = haversineKm(prev, cur);
        adjacency.get(k)!.push({ roadId: road.id, toKey: prevKey, distanceKm: d });
        adjacency.get(prevKey)!.push({ roadId: road.id, toKey: k, distanceKm: d });
      }
    }
  }
  return { nodes, adjacency };
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function nearestNodeKey(
  graph: ReturnType<typeof buildGraph>,
  point: { lat: number; lng: number },
): string | null {
  let best: string | null = null;
  let bestD = Infinity;
  for (const [k, node] of graph.nodes) {
    const d = haversineKm(point, node);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

function travelMinutes(
  road: RoadSegment,
  distanceKm: number,
  now: number,
): number {
  if (road.status === 'UNKNOWN' && !isUnknownExpired(road, now)) {
    return (
      road.baseTravelMinutes * ROAD_RULES.unknownPenaltyFactor +
      ROAD_RULES.unknownPenaltyMinutes
    );
  }
  if (road.status === 'UNKNOWN') {
    // Expired unknown: treated as UNKNOWN with maximum caution penalty.
    return (
      road.baseTravelMinutes * ROAD_RULES.unknownPenaltyFactor +
      ROAD_RULES.unknownPenaltyMinutes
    );
  }
  return road.baseTravelMinutes;
}

/**
 * Evidence-aware Dijkstra over the simulated graph.
 * - BLOCKED segments (per road ledger) are never traversed.
 * - UNKNOWN segments carry a penalty and produce a visible warning.
 * - Expired UNKNOWN evidence yields an extra expiry warning.
 */
export function routeWithEvidence(
  roads: RoadSegment[],
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  now: number,
): RoutingResult {
  const graph = buildGraph(roads);
  const roadById = new Map(roads.map((r) => [r.id, r]));

  const startKey = nearestNodeKey(graph, from);
  const endKey = nearestNodeKey(graph, to);
  if (!startKey || !endKey) {
    return noRoute('Map graph contains no usable nodes near the endpoints.');
  }

  // Dijkstra
  const dist = new Map<string, number>();
  const prev = new Map<string, { node: string; roadId: string }>();
  const visited = new Set<string>();
  dist.set(startKey, 0);

  while (true) {
    let current: string | null = null;
    let currentDist = Infinity;
    for (const [k, d] of dist) {
      if (!visited.has(k) && d < currentDist) {
        current = k;
        currentDist = d;
      }
    }
    if (current === null) break;
    if (current === endKey) break;
    visited.add(current);

    for (const edge of graph.adjacency.get(current) ?? []) {
      const road = roadById.get(edge.roadId);
      if (!road) continue;
      if (isExcludedFromRouting(road, now)) continue; // BLOCKED: never routed
      const t = travelMinutes(road, edge.distanceKm, now);
      const nd = currentDist + t;
      if (nd < (dist.get(edge.toKey) ?? Infinity)) {
        dist.set(edge.toKey, nd);
        prev.set(edge.toKey, { node: current, roadId: edge.roadId });
      }
    }
  }

  if (!dist.has(endKey) || !prev.has(endKey)) {
    return noRoute(
      'No acceptable route exists: all connecting segments are BLOCKED or lack valid evidence.',
    );
  }

  // Reconstruct path (ordered road ids, source -> destination)
  const roadPath: string[] = [];
  let cursor = endKey;
  while (cursor !== startKey) {
    const step = prev.get(cursor);
    if (!step) break;
    roadPath.unshift(step.roadId);
    cursor = step.node;
  }

  // Deduplicate consecutive repeats of the same road id
  const pathRoadIds = roadPath.filter((id, i) => id !== roadPath[i - 1]);

  const legs: RouteLeg[] = pathRoadIds.map((roadId) => {
    const road = roadById.get(roadId)!;
    return {
      fromNodeId: road.id,
      toNodeId: road.id,
      roadId: road.id,
      roadName: road.name,
      status: road.status,
      distanceKm: Number(road.baseTravelMinutes * 0.6),
      travelMinutes: road.baseTravelMinutes,
    };
  });

  const unknownRoadIds = pathRoadIds.filter((id) => {
    const road = roadById.get(id)!;
    return road.status === 'UNKNOWN';
  });
  const usesUnknown = unknownRoadIds.length > 0;

  const totalDistanceKm = Number(
    pathRoadIds.reduce(
      (sum, id) => sum + roadById.get(id)!.baseTravelMinutes * 0.6,
      0,
    ),
  );
  const totalTravelMinutes = pathRoadIds.reduce(
    (sum, id) => sum + roadById.get(id)!.baseTravelMinutes,
    0,
  );

  const warnings: string[] = [];
  if (usesUnknown) {
    warnings.push(
      `Route uses ${unknownRoadIds.length} UNKNOWN road segment(s): ${unknownRoadIds
        .map((id) => `${id} ${roadById.get(id)!.name}`)
        .join(', ')}. A routing penalty of +${ROAD_RULES.unknownPenaltyMinutes} min/segment has been applied. Field verification is required.`,
    );
  }
  const expiredUnknown = unknownRoadIds.filter((id) =>
    isUnknownExpired(roadById.get(id)!, now),
  );
  if (expiredUnknown.length > 0) {
    warnings.push(
      `UNKNOWN evidence has expired for: ${expiredUnknown.join(', ')}. No valid current evidence exists for these segments.`,
    );
  }

  const blockedOnRoute = pathRoadIds.filter((id) => {
    const road = roadById.get(id)!;
    return isExcludedFromRouting(road, now);
  });
  if (blockedOnRoute.length > 0) {
    warnings.push(`Route includes excluded segments: ${blockedOnRoute.join(', ')}.`);
  }

  const rationale = [
    `Routing over the SIMULATED road graph with evidence-aware rules.`,
    `BLOCKED segments excluded at query time.`,
    usesUnknown
      ? `UNKNOWN segments included with penalty; see warnings.`
      : `No UNKNOWN segments required; all segments have valid current evidence.`,
  ].join(' ');

  return {
    ok: true,
    legs,
    pathRoadIds,
    totalDistanceKm,
    totalTravelMinutes,
    usesUnknown,
    unknownRoadIds,
    rationale,
    warnings,
  };
}

function noRoute(reason: string): RoutingResult {
  return {
    ok: false,
    legs: [],
    pathRoadIds: [],
    totalDistanceKm: 0,
    totalTravelMinutes: 0,
    usesUnknown: false,
    unknownRoadIds: [],
    rationale: reason,
    warnings: ['NO ROUTE — no acceptable route could be computed.'],
  };
}

/** B1 baseline: arrival-ordered + standard routing that ignores closures. */
export function baselineRouteIgnoringClosures(
  roads: RoadSegment[],
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
): RoutingResult {
  const result = routeWithEvidence(roads, from, to, Date.now());
  if (!result.ok) return result;
  // Recompute pretending everything is open, to illustrate baseline.
  const fakeOpen = roads.map((r) => ({ ...r, status: 'OPEN' as const }));
  const baseline = routeWithEvidence(fakeOpen, from, to, Date.now());
  return {
    ...baseline,
    rationale:
      'B1 BASELINE: arrival-ordered list + standard routing that ignores road closures. Not evidence-aware. Simulated comparison only.',
  };
}
