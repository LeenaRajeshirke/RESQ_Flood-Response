// RESQ application store — central simulated state with local persistence.
// All data is synthetic; persistence uses localStorage so the demo survives
// reloads. Organised so a FastAPI + SQLite backend can replace the seed
// and mutation layer later.

import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  DecisionLogEntry,
  Incident,
  Notification,
  OperatorDecision,
  Recommendation,
  RoadSegment,
  RoadStatus,
  VerificationTask,
} from '@/types';
import {
  buildInitialIncidents,
  buildInitialLog,
  buildInitialRoads,
  buildInitialVerificationTasks,
} from '@/data/seedData';
import { computeScores } from '@/lib/scoring';
import { findDuplicateCandidates } from '@/lib/duplicates';
import { findConflicts, isUnknownExpired } from '@/lib/roads';
import { routeWithEvidence } from '@/lib/routing';

const STORAGE_KEY = 'resq-demo-state-v1';

export interface PersistedState {
  incidents: Incident[];
  roads: RoadSegment[];
  tasks: VerificationTask[];
  log: DecisionLogEntry[];
  notifications: Notification[];
  recommendations: Recommendation[];
}

let counter = 1000;
const nextId = (prefix: string) => `${prefix}-${++counter}`;

function buildInitialState(): PersistedState {
  const now = Date.now();
  return {
    incidents: buildInitialIncidents(now),
    roads: buildInitialRoads(now),
    tasks: buildInitialVerificationTasks(),
    log: buildInitialLog(now),
    notifications: [
      {
        id: nextId('NT'),
        kind: 'info',
        title: 'RESQ demonstration session active',
        body: 'All figures, roads and routes are SIMULATED demonstration data. No live emergency feed is connected.',
        at: now,
        read: false,
      },
    ],
    recommendations: [],
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PersistedState;
  } catch {
    // fall through to fresh state
  }
  return buildInitialState();
}

export interface NewIncidentInput {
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
  confidence: number;
}

export function useResqStore() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [now, setNow] = useState(() => Date.now());

  // Ticking clock so freshness, expiry and timestamps stay current.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // persistence is best-effort in the demo
    }
  }, [state]);

  const pushLog = (
    log: DecisionLogEntry[],
    actor: DecisionLogEntry['actor'],
    action: string,
    detail: string,
  ): DecisionLogEntry[] => [
    {
      id: nextId('LOG'),
      at: Date.now(),
      actor,
      action,
      detail,
    },
    ...log,
  ];

  const pushNotification = (
    notifications: Notification[],
    kind: Notification['kind'],
    title: string,
    body: string,
  ): Notification[] => [
    {
      id: nextId('NT'),
      kind,
      title,
      body,
      at: Date.now(),
      read: false,
    },
    ...notifications,
  ];

  const resetDemo = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setState(buildInitialState());
  }, []);

  // ---- derived data ------------------------------------------------------

  const duplicateCandidates = useMemo(
    () => findDuplicateCandidates(state.incidents),
    [state.incidents],
  );

  const roadConflicts = useMemo(() => findConflicts(state.roads, now), [state.roads, now]);

  const expiredUnknownRoads = useMemo(
    () => state.roads.filter((r) => isUnknownExpired(r, now)),
    [state.roads, now],
  );

  // ---- incident actions --------------------------------------------------

  const addIncident = useCallback((input: NewIncidentInput) => {
    setState((s) => {
      const incident: Incident = {
        id: nextId('INC'),
        type: input.type,
        locationName: input.locationName,
        lat: input.lat,
        lng: input.lng,
        severity: input.severity,
        peopleAffected: input.peopleAffected,
        vulnerability: input.vulnerability,
        vulnerabilityScore: input.vulnerabilityScore,
        weight: input.weight,
        source: input.source,
        reportedAt: Date.now(),
        confidence: input.confidence,
        status: 'new',
        verification: 'not_verified',
      };
      return {
        ...s,
        incidents: [incident, ...s.incidents],
        log: pushLog(
          s.log,
          'operator',
          'INCIDENT_ADDED',
          `New incident ${incident.id} added via operator form (source: ${incident.source}).`,
        ),
        notifications: pushNotification(
          s.notifications,
          'info',
          `New incident ${incident.id}`,
          `${incident.type} at ${incident.locationName}. Awaiting verification.`,
        ),
      };
    });
  }, []);

  const flagVerification = useCallback((incidentId: string, level: 'now' | 'soon') => {
    setState((s) => ({
      ...s,
      incidents: s.incidents.map((i) =>
        i.id === incidentId
          ? {
              ...i,
              verification: level === 'now' ? 'flagged_verify_now' : 'flagged_verify_soon',
            }
          : i,
      ),
      log: pushLog(
        s.log,
        'operator',
        'VERIFY_FLAG',
        `Incident ${incidentId} flagged VERIFY ${level === 'now' ? 'NOW' : 'SOON'} by operator.`,
      ),
    }));
  }, []);

  const markVerified = useCallback((incidentId: string) => {
    setState((s) => ({
      ...s,
      incidents: s.incidents.map((i) =>
        i.id === incidentId ? { ...i, verification: 'verified' } : i,
      ),
      tasks: s.tasks.map((t) =>
        t.refId === incidentId && !t.resolved
          ? { ...t, resolved: true }
          : t,
      ),
      log: pushLog(
        s.log,
        'operator',
        'INCIDENT_VERIFIED',
        `Incident ${incidentId} marked verified by operator.`,
      ),
    }));
  }, []);

  const updateIncidentStatus = useCallback(
    (incidentId: string, status: Incident['status']) => {
      setState((s) => ({
        ...s,
        incidents: s.incidents.map((i) =>
          i.id === incidentId ? { ...i, status } : i,
        ),
        log: pushLog(
          s.log,
          'operator',
          'INCIDENT_STATUS',
          `Incident ${incidentId} status changed to ${status.toUpperCase()} by operator.`,
        ),
      }));
    },
    [],
  );

  const confirmMerge = useCallback(
    (olderId: string, newerId: string) => {
      setState((s) => {
        const older = s.incidents.find((i) => i.id === olderId);
        if (!older) return s;
        return {
          ...s,
          incidents: s.incidents.map((i) => {
            if (i.id === newerId) {
              return { ...i, status: 'merged', mergedIntoId: olderId };
            }
            if (i.id === olderId) {
              return {
                ...i,
                peopleAffected:
                  (i.peopleAffected ?? 0) +
                  (s.incidents.find((x) => x.id === newerId)?.peopleAffected ?? 0),
              };
            }
            return i;
          }),
          tasks: s.tasks.map((t) =>
            t.refId === `${olderId}|${newerId}` ? { ...t, resolved: true } : t,
          ),
          log: pushLog(
            s.log,
            'operator',
            'DUPLICATE_MERGED',
            `Operator confirmed merge: ${newerId} merged into ${olderId}. People counts combined.`,
          ),
          notifications: pushNotification(
            s.notifications,
            'success',
            'Duplicate merged',
            `${newerId} merged into ${olderId} following operator confirmation.`,
          ),
        };
      });
    },
    [],
  );

  const rejectMerge = useCallback((olderId: string, newerId: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.refId === `${olderId}|${newerId}` ? { ...t, resolved: true } : t,
      ),
      log: pushLog(
        s.log,
        'operator',
        'DUPLICATE_REJECTED',
        `Operator rejected merge of ${olderId} / ${newerId}. Both reports kept separate.`,
      ),
    }));
  }, []);

  // ---- road actions ------------------------------------------------------

  const setRoadStatus = useCallback(
    (roadId: string, status: RoadStatus, source: string, note?: string) => {
      setState((s) => {
        const nowTs = Date.now();
        const road = s.roads.find((r) => r.id === roadId);
        if (!road) return s;

        const roads = s.roads.map((r) =>
          r.id === roadId
            ? {
                ...r,
                status,
                source,
                updatedAt: nowTs,
                expiresAt:
                  status === 'UNKNOWN'
                    ? nowTs + 60 * 60_000
                    : nowTs + 24 * 60 * 60_000,
                verification:
                  status === 'OPEN' ? ('confirmed' as const) : r.verification,
                claims: [
                  ...r.claims,
                  {
                    id: nextId('CL'),
                    roadId,
                    claimedStatus: status,
                    source,
                    reportedAt: nowTs,
                    note,
                  },
                ],
              }
            : r,
        );

        // Change-responsive routing: any route touching this road must be
        // withdrawn immediately when it becomes BLOCKED.
        let notifications = s.notifications;
        let recommendations = s.recommendations;
        let tasks = s.tasks;
        let log = s.log;

        if (status === 'BLOCKED') {
          const affected = recommendations.filter(
            (rec) =>
              (rec.status === 'pending_review' || rec.status === 'approved') &&
              rec.pathRoadIds.includes(roadId),
          );
          if (affected.length > 0) {
            recommendations = recommendations.map((rec) =>
              affected.some((a) => a.id === rec.id) &&
              (rec.status === 'pending_review' || rec.status === 'approved')
                ? {
                    ...rec,
                    status: 'withdrawn',
                    withdrawnReason: `Road ${roadId} ${road.name} reported BLOCKED — route withdrawn immediately.`,
                  }
                : rec,
            );
            notifications = pushNotification(
              notifications,
              'critical',
              'ROUTE WITHDRAWN',
              `${affected.length} route(s) affected by BLOCKED report on ${road.name} (${roadId}). Recalculation required.`,
            );
          }
          // Conflicting claims? Create a verification task.
          const updatedRoad = roads.find((r) => r.id === roadId)!;
          const statuses = new Set(updatedRoad.claims.map((c) => c.claimedStatus));
          if (statuses.size > 1) {
            const exists = tasks.some(
              (t) => t.refId === roadId && t.category === 'conflicting_road' && !t.resolved,
            );
            if (!exists) {
              tasks = [
                {
                  id: nextId('VT'),
                  category: 'conflicting_road',
                  title: `${roadId} ${road.name} — conflicting claims`,
                  reason: `A BLOCKED claim from "${source}" conflicts with existing claims. Road stays excluded while a valid BLOCKED claim stands.`,
                  createdAt: nowTs,
                  refId: roadId,
                  resolved: false,
                },
                ...tasks,
              ];
            }
          }
        }

        log = pushLog(
          log,
          'operator',
          'ROAD_STATUS_UPDATE',
          `Road ${roadId} (${road.name}) set to ${status} by operator. Source: ${source}.`,
        );

        return { ...s, roads, recommendations, notifications, tasks, log };
      });
    },
    [],
  );

  const resolveRoadConflict = useCallback((roadId: string, status: RoadStatus, source: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.refId === roadId && t.category === 'conflicting_road'
          ? { ...t, resolved: true }
          : t,
      ),
      log: pushLog(
        s.log,
        'operator',
        'ROAD_CONFLICT_RESOLVED',
        `Operator resolved conflict on ${roadId}: status set to ${status} (source: ${source}).`,
      ),
    }));
    setRoadStatus(roadId, status, source, 'Conflict resolution by operator');
  }, [setRoadStatus]);

  // ---- recommendations ---------------------------------------------------

  const createRecommendation = useCallback((incidentId: string) => {
    setState((s) => {
      const incident = s.incidents.find((i) => i.id === incidentId);
      if (!incident) return s;
      const result = routeWithEvidence(
        s.roads,
        { lat: 51.5095, lng: -0.1045 }, // simulated staging point (fire station)
        { lat: incident.lat, lng: incident.lng },
        Date.now(),
      );
      const rec: Recommendation = {
        id: nextId('REC'),
        createdAt: Date.now(),
        incidentId,
        pathRoadIds: result.pathRoadIds,
        legs: result.legs,
        totalDistanceKm: result.totalDistanceKm,
        totalTravelMinutes: result.totalTravelMinutes,
        usesUnknown: result.usesUnknown,
        unknownRoadIds: result.unknownRoadIds,
        warnings: result.warnings,
        rationale: result.rationale,
        status: result.ok ? 'pending_review' : 'rejected',
        decision: null,
        decisionAt: null,
        decisionNote: result.ok ? '' : 'NO ROUTE — no acceptable route computed.',
      };
      return {
        ...s,
        recommendations: [rec, ...s.recommendations],
        log: pushLog(
          s.log,
          'system',
          'ROUTE_RECOMMENDED',
          result.ok
            ? `Route ${rec.id} recommended for ${incidentId}: ${result.pathRoadIds.join(' -> ')}. ${result.warnings.join(' ')}`
            : `NO ROUTE for ${incidentId}: ${result.rationale}`,
        ),
        notifications: result.ok
          ? pushNotification(
              s.notifications,
              result.usesUnknown ? 'warning' : 'info',
              `Route ${rec.id} ready for review`,
              result.usesUnknown
                ? 'Route includes UNKNOWN segments — see warnings before approving.'
                : `Route for ${incidentId} awaits operator decision.`,
            )
          : pushNotification(
              s.notifications,
              'critical',
              'NO ROUTE',
              `No acceptable route for ${incidentId}: ${result.rationale}`,
            ),
      };
    });
  }, []);

  const decideRecommendation = useCallback(
    (recId: string, decision: OperatorDecision, note: string) => {
      setState((s) => ({
        ...s,
        recommendations: s.recommendations.map((r) =>
          r.id === recId
            ? {
                ...r,
                status:
                  decision === 'APPROVE'
                    ? 'approved'
                    : decision === 'MODIFY'
                      ? 'modified'
                      : 'rejected',
                decision,
                decisionAt: Date.now(),
                decisionNote: note,
                modifiedNote:
                  decision === 'MODIFY' ? note : r.modifiedNote,
              }
            : r,
        ),
        log: pushLog(
          s.log,
          'operator',
          `ROUTE_${decision}`,
          `Operator ${decision}ED route ${recId}. Note: ${note || '(none)'}`,
        ),
      }));
    },
    [],
  );

  // ---- verification tasks ------------------------------------------------

  const resolveTask = useCallback((taskId: string) => {
    setState((s) => ({
      ...s,
      tasks: s.tasks.map((t) =>
        t.id === taskId ? { ...t, resolved: true } : t,
      ),
      log: pushLog(
        s.log,
        'operator',
        'TASK_RESOLVED',
        `Verification task ${taskId} marked resolved by operator.`,
      ),
    }));
  }, []);

  const addTask = useCallback(
    (task: Omit<VerificationTask, 'id' | 'createdAt' | 'resolved'>) => {
      setState((s) => ({
        ...s,
        tasks: [
          {
            ...task,
            id: nextId('VT'),
            createdAt: Date.now(),
            resolved: false,
          },
          ...s.tasks,
        ],
      }));
    },
    [],
  );

  const markNotificationsRead = useCallback(() => {
    setState((s) => ({
      ...s,
      notifications: s.notifications.map((n) => ({ ...n, read: true })),
    }));
  }, []);

  const refreshExpiryTasks = useCallback(() => {
    setState((s) => {
      const nowTs = Date.now();
      const newExpired = s.roads.filter(
        (r) => isUnknownExpired(r, nowTs),
      );
      const newTasks = [...s.tasks];
      for (const road of newExpired) {
        const exists = newTasks.some(
          (t) => t.refId === road.id && t.category === 'expired_evidence',
        );
        if (!exists) {
          newTasks.unshift({
            id: nextId('VT'),
            category: 'expired_evidence',
            title: `${road.id} ${road.name} — evidence expired`,
            reason:
              'UNKNOWN road information expired after 60 minutes. No valid current evidence exists.',
            createdAt: nowTs,
            refId: road.id,
            resolved: false,
          });
        }
      }
      return { ...s, tasks: newTasks, now: nowTs } as PersistedState & { now: number };
    });
  }, []);

  // ---- overview stats ----------------------------------------------------

  const stats = useMemo(() => {
    const activeIncidents = state.incidents.filter(
      (i) => i.status !== 'merged' && i.status !== 'closed',
    );
    const highPriority = activeIncidents.filter((i) => {
      const s = computeScores(i, now);
      return s.urgency >= 0.7;
    });
    const awaitingVerification = activeIncidents.filter(
      (i) => i.verification === 'not_verified' || i.verification === 'flagged_verify_now' || i.verification === 'flagged_verify_soon',
    );
    return {
      totalIncidents: activeIncidents.length,
      highPriority: highPriority.length,
      awaitingVerification: awaitingVerification.length,
      duplicateCandidates: duplicateCandidates.length,
      open: state.roads.filter((r) => r.status === 'OPEN').length,
      blocked: state.roads.filter((r) => r.status === 'BLOCKED').length,
      unknown: state.roads.filter((r) => r.status === 'UNKNOWN').length,
      openTasks: state.tasks.filter((t) => !t.resolved).length,
      activeRecommendations: state.recommendations.filter(
        (r) => r.status === 'pending_review' || r.status === 'approved',
      ).length,
      withdrawnRecommendations: state.recommendations.filter(
        (r) => r.status === 'withdrawn',
      ).length,
      recentlyUpdated: [...activeIncidents]
        .sort((a, b) => b.reportedAt - a.reportedAt)
        .slice(0, 5),
      recentLog: state.log.slice(0, 8),
    };
  }, [state, now, duplicateCandidates]);

  return {
    state,
    now,
    stats,
    duplicateCandidates,
    roadConflicts,
    expiredUnknownRoads,
    addIncident,
    flagVerification,
    markVerified,
    updateIncidentStatus,
    confirmMerge,
    rejectMerge,
    setRoadStatus,
    resolveRoadConflict,
    createRecommendation,
    decideRecommendation,
    resolveTask,
    addTask,
    markNotificationsRead,
    refreshExpiryTasks,
    resetDemo,
  };
}

export type ResqStore = ReturnType<typeof useResqStore>;
