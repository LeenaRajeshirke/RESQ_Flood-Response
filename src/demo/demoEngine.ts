// RESQ live demonstration engine — runs the 8-step illustrative scenario.
// Every step is visible in the UI; steps 3 and 8 pause for a human decision.
// Deterministic only: no AI decides road status, merges, withdrawals or
// approvals.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ResqStore } from '@/store/useResqStore';
import { distanceMetres } from '@/lib/duplicates';

export type DemoStepStatus = 'pending' | 'running' | 'done' | 'awaiting_human' | 'complete';

export interface DemoStep {
  id: number;
  title: string;
  detail: string;
  status: DemoStepStatus;
  humanAction?: boolean;
  at?: number;
}

const INITIAL_STEPS: DemoStep[] = [
  { id: 1, title: 'Incident report arrives', detail: 'A new report of trapped civilians arrives via emergency call.', status: 'pending' },
  { id: 2, title: 'Second report arrives', detail: 'A second report of the same type arrives within 75 m and 30 min. RESQ identifies a duplicate candidate (deterministic rule match).', status: 'pending' },
  { id: 3, title: 'Operator reviews duplicate', detail: 'The operator confirms or rejects the merge. RESQ never merges automatically.', status: 'pending', humanAction: true },
  { id: 4, title: 'Initial route recommended', detail: 'RESQ computes an evidence-aware route to the incident over the simulated road graph.', status: 'pending' },
  { id: 5, title: 'Road report arrives: BLOCKED', detail: 'A field team reports a road on the recommended route as BLOCKED.', status: 'pending' },
  { id: 6, title: 'Route withdrawn', detail: 'RESQ immediately withdraws every affected route and raises a withdrawal alert.', status: 'pending' },
  { id: 7, title: 'Alternative route computed', detail: 'RESQ recalculates using remaining segments, applying penalties and warnings for any UNKNOWN roads.', status: 'pending' },
  { id: 8, title: 'Operator decides', detail: 'The operator approves, modifies or rejects the new recommendation. Every action requires human approval.', status: 'pending', humanAction: true },
];

const DEMO_ROAD_ID = 'RD-02'; // Riverside Drive — sits on the primary route

export function useDemoEngine(store: ResqStore) {
  const [steps, setSteps] = useState<DemoStep[]>(INITIAL_STEPS);
  const [running, setRunning] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const storeRef = useRef(store);
  storeRef.current = store;

  const demoIncidentIds = useRef<{ primary: string; duplicate: string } | null>(null);

  const setStep = useCallback((id: number, status: DemoStepStatus) => {
    setSteps((ss) =>
      ss.map((s) => (s.id === id ? { ...s, status, at: Date.now() } : s)),
    );
  }, []);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const resetDemo = useCallback(() => {
    clearTimers();
    demoIncidentIds.current = null;
    setSteps(INITIAL_STEPS);
    setRunning(false);
    storeRef.current.resetDemo();
  }, [clearTimers]);

  const run = useCallback(() => {
    if (running) return;
    clearTimers();
    setRunning(true);
    setSteps(INITIAL_STEPS.map((s) => ({ ...s })));

    const later = (fn: () => void, ms: number) => {
      timers.current.push(setTimeout(fn, ms));
    };

    // ---- Step 1: first incident arrives
    setStep(1, 'running');
    later(() => {
      const s1 = storeRef.current;
      s1.addIncident({
        type: 'Trapped civilians',
        locationName: 'Elm Terrace basement flat (demo)',
        lat: 51.5158,
        lng: -0.0871,
        severity: 5,
        peopleAffected: 6,
        vulnerability: 'Two elderly residents, one child',
        vulnerabilityScore: 0.9,
        weight: 1.0,
        source: 'Emergency call 112 (simulated)',
        confidence: 0.9,
      });
      // capture the newly created id
      const created = s1.state.incidents[0]?.id;
      demoIncidentIds.current = { primary: created ?? 'INC-DEMO-1', duplicate: '' };
      setStep(1, 'done');

      // ---- Step 2: near-duplicate arrives
      later(() => {
        const s2 = storeRef.current;
        s2.addIncident({
          type: 'Trapped civilians',
          locationName: 'Elm Terrace, rear annex (demo)',
          lat: 51.5161,
          lng: -0.0866,
          severity: 5,
          peopleAffected: 4,
          vulnerability: 'Elderly resident',
          vulnerabilityScore: 0.9,
          weight: 1.0,
          source: 'Neighbour phone call (simulated)',
          confidence: 0.75,
        });
        const created2 = s2.state.incidents[0]?.id ?? 'INC-DEMO-2';
        demoIncidentIds.current = {
          primary: demoIncidentIds.current?.primary ?? created2,
          duplicate: created2,
        };
        const dist = distanceMetres(
          { lat: 51.5158, lng: -0.0871 },
          { lat: 51.5161, lng: -0.0866 },
        );
        s2.addTask({
          category: 'duplicate',
          title: `${demoIncidentIds.current.primary} / ${created2} — duplicate candidate (demo)`,
          reason: `Same incident type, ${Math.round(dist)} m apart, reports within 30 minutes. Operator merge confirmation required.`,
          refId: `${demoIncidentIds.current.primary}|${created2}`,
        });
        setStep(2, 'done');

        // ---- Step 3: pause for human decision on the merge
        setStep(3, 'awaiting_human');
        setRunning(false);
      }, 2500);
    }, 1500);

    // ---- Steps 4-7 run when the operator resolves the merge
    // (see continueAfterMerge below)
  }, [running, clearTimers, setStep]);

  /** Called by the UI after the merge decision (confirm or reject). */
  const continueAfterMerge = useCallback(() => {
    setStep(3, 'done');
    setRunning(true);

    const later = (fn: () => void, ms: number) => {
      timers.current.push(setTimeout(fn, ms));
    };

    // ---- Step 4: initial route recommendation
    setStep(4, 'running');
    later(() => {
      const s = storeRef.current;
      const primary = demoIncidentIds.current?.primary;
      const incident = s.state.incidents.find((i) => i.locationName.includes('basement flat (demo)'));
      const targetId = primary ?? incident?.id;
      if (targetId) s.createRecommendation(targetId);
      setStep(4, 'done');

      // ---- Step 5: BLOCKED report arrives for a road on the route
      later(() => {
        const s5 = storeRef.current;
        setStep(5, 'running');
        s5.setRoadStatus(
          DEMO_ROAD_ID,
          'BLOCKED',
          'Field team F2 (simulated report)',
          'Riverside flooded to kerb height, vehicle stuck mid-span.',
        );
        setStep(5, 'done');

        // ---- Step 6: withdrawal happens automatically in the store
        setStep(6, 'done');

        // ---- Step 7: recalculate alternative route
        later(() => {
          const s7 = storeRef.current;
          setStep(7, 'running');
          const primary7 = demoIncidentIds.current?.primary;
          const fallback = s7.state.incidents.find((i) =>
            i.locationName.includes('basement flat (demo)'),
          );
          const targetId7 = primary7 ?? fallback?.id;
          if (targetId7) s7.createRecommendation(targetId7);
          setStep(7, 'done');
          setStep(8, 'awaiting_human');
          setRunning(false);
        }, 2500);
      }, 3000);
    }, 1500);
  }, [setStep]);

  const finishStep8 = useCallback(() => {
    setStep(8, 'done');
    setSteps((ss) => ss.map((s) => (s.status === 'done' ? { ...s, status: 'complete' as const } : s)));
  }, [setStep]);

  return {
    steps,
    running,
    run,
    resetDemo,
    continueAfterMerge,
    finishStep8,
    demoRoadId: DEMO_ROAD_ID,
  };
}
