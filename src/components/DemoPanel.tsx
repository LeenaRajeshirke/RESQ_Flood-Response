import { useState } from 'react';
import { CheckCircle2, Circle, Loader2, UserCheck, XCircle } from 'lucide-react';
import type { ResqStore } from '@/store/useResqStore';
import type { DemoStep } from '@/demo/demoEngine';
import { Badge, Button, Card } from '@/components/ui';

export function DemoPanel({
  store,
  steps,
  running,
  onContinueAfterMerge,
  onFinishStep8,
}: {
  store: ResqStore;
  steps: DemoStep[];
  running: boolean;
  onContinueAfterMerge: () => void;
  onFinishStep8: () => void;
}) {
  const active = steps.some((s) => s.status !== 'pending');
  if (!active) return null;

  const mergeStep = steps.find((s) => s.id === 3 && s.status === 'awaiting_human');
  const decideStep = steps.find((s) => s.id === 8 && s.status === 'awaiting_human');
  const pendingRec = store.state.recommendations.find(
    (r) => r.status === 'pending_review' && r.decision === null,
  );

  const duplicatePair = store.duplicateCandidates[0];

  const [note, setNote] = useState('');
  const [decision, setDecision] = useState<'APPROVE' | 'MODIFY' | 'REJECT' | null>(null);

  return (
    <Card className="fixed bottom-4 right-4 z-30 w-96 border-teal-500/40 shadow-2xl shadow-black/50">
      <div className="border-b border-navy-800 px-4 py-2.5">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-sm font-semibold text-teal-300">
            <Loader2
              className={`h-4 w-4 ${running ? 'animate-spin' : 'hidden'}`}
            />
            RESQ Demonstration — scripted scenario
          </p>
          <Badge tone="amber">Simulated</Badge>
        </div>
      </div>
      <ol className="thin-scroll max-h-64 space-y-1.5 overflow-y-auto px-4 py-3">
        {steps.map((s) => (
          <li key={s.id} className="flex items-start gap-2">
            {s.status === 'done' || s.status === 'complete' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            ) : s.status === 'running' ? (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-teal-400" />
            ) : s.status === 'awaiting_human' ? (
              <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-navy-600" />
            )}
            <div>
              <p
                className={`text-xs font-medium ${
                  s.status === 'pending' ? 'text-slate-600' : 'text-slate-200'
                }`}
              >
                Step {s.id}: {s.title}
              </p>
              {s.status !== 'pending' && (
                <p className="text-[11px] leading-snug text-slate-500">
                  {s.detail}
                </p>
              )}
            </div>
          </li>
        ))}
      </ol>

      {/* Human decision: merge */}
      {mergeStep && (
        <div className="border-t border-navy-800 bg-amber-500/5 px-4 py-3">
          <p className="text-xs font-semibold text-amber-300">
            Operator action required — duplicate review
          </p>
          {duplicatePair ? (
            <>
              <p className="mt-1 text-xs text-slate-300">
                {duplicatePair.older.id} and {duplicatePair.newer.id}: same type,{' '}
                {Math.round(duplicatePair.distanceM)} m apart,{' '}
                {Math.round(duplicatePair.timeDeltaMinutes)} min apart.
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  size="sm"
                  tone="success"
                  onClick={() => {
                    store.confirmMerge(duplicatePair.older.id, duplicatePair.newer.id);
                    onContinueAfterMerge();
                  }}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" /> Confirm Merge
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    store.rejectMerge(duplicatePair.older.id, duplicatePair.newer.id);
                    onContinueAfterMerge();
                  }}
                >
                  Reject Merge
                </Button>
              </div>
            </>
          ) : (
            <Button size="sm" className="mt-2" onClick={onContinueAfterMerge}>
              Continue
            </Button>
          )}
        </div>
      )}

      {/* Human decision: final route */}
      {decideStep && (
        <div className="border-t border-navy-800 bg-teal-500/5 px-4 py-3">
          <p className="text-xs font-semibold text-teal-300">
            Operator action required — route decision
          </p>
          {pendingRec ? (
            <>
              {!decision && (
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Button
                    size="sm"
                    tone="success"
                    onClick={() => {
                      store.decideRecommendation(pendingRec.id, 'APPROVE', 'Approved after withdrawal review (demo).');
                      onFinishStep8();
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setDecision('MODIFY')}
                  >
                    Modify
                  </Button>
                  <Button
                    size="sm"
                    tone="danger"
                    onClick={() => setDecision('REJECT')}
                  >
                    Reject
                  </Button>
                </div>
              )}
              {decision && (
                <div className="mt-2 space-y-2">
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder={`Describe the ${decision.toLowerCase()} (required)`}
                    className="w-full rounded border border-navy-700 bg-navy-900 px-2 py-1.5 text-xs text-slate-200 placeholder:text-slate-600"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      tone={decision === 'REJECT' ? 'danger' : 'primary'}
                      onClick={() => {
                        if (!note.trim()) return;
                        store.decideRecommendation(pendingRec.id, decision, note.trim());
                        setDecision(null);
                        setNote('');
                        onFinishStep8();
                      }}
                    >
                      Confirm {decision}
                    </Button>
                    <Button size="sm" tone="ghost" onClick={() => setDecision(null)}>
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </Button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <Button size="sm" className="mt-2" onClick={onFinishStep8}>
              Complete Demonstration
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
