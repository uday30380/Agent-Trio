import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import AgentCard from '../components/AgentCard.jsx';
import StoryScene3D from '../components/StoryScene3D.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useAgentConfig } from '../context/AgentConfigContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { runOrchestration } from '../agents/orchestrator.js';
import { summarizeProblemPillars } from '../agents/validators.js';
import { AGENT_META, PLAN_STATUS } from '../utils/constants.js';
import { formatDate, formatINR, shiftIsoDate } from '../utils/formatters.js';
import {
  createPlan,
  getTemplateByType,
  recordIssueStats,
  updatePlan,
} from '../firebase/db.js';

const STEPS = [
  { key: 'planning', label: '1. Planning' },
  { key: 'building', label: '2. Building' },
  { key: 'reviewing', label: '3. Reviewing' },
  { key: 'fixing', label: '4. Fixing' },
  { key: 'approved', label: '5. Approved' },
];

const STAGE_ORDER = {
  planning: 0,
  building: 1,
  reviewing: 2,
  fixing: 3,
  approved: 4,
  approved_with_warnings: 4,
};

const offsetDate = shiftIsoDate;

/**
 * Transparent local simulation fallback client used ONLY when the user explicitly clicks
 * "Run Demo Preview" after an offline/unconfigured AI service error.
 */
function createDemoPreviewClient(eventInput, template) {
  let budgetCalls = 0;
  return async ({ prompt }) => {
    await new Promise((r) => setTimeout(r, 450));

    if (prompt.includes('Decompose this event')) {
      return {
        data: {
          summary: `Decomposed ${eventInput.name} into 4 dependency-ordered steps within ${formatINR(eventInput.budget)}.`,
          steps: [
            { id: 'step-schedule', title: 'Build Event Schedule', assignedTo: 'workhorse', instructions: 'Build non-overlapping flow.', dependsOn: [] },
            { id: 'step-budget', title: 'Allocate INR Budget', assignedTo: 'workhorse', instructions: 'Split budget within ceiling.', dependsOn: ['step-schedule'] },
            { id: 'step-checklist', title: 'Build Phased Checklist', assignedTo: 'workhorse', instructions: 'Create before/day/after tasks.', dependsOn: ['step-schedule', 'step-budget'] },
            { id: 'step-logistics', title: 'Vendor & Safety Notes', assignedTo: 'workhorse', instructions: 'Add backup power & venue notes.', dependsOn: ['step-checklist'] },
          ],
        },
      };
    }

    if (prompt.includes('Step Output Domain: schedule')) {
      return {
        data: {
          summary: `Built 4 non-overlapping blocks between ${eventInput.startTime} and ${eventInput.endTime}.`,
          schedule: [
            { start: eventInput.startTime, end: '10:00', activity: 'Arrival, Setup & Registration Check-in', owner: 'Operations Lead', notes: `${eventInput.guests} expected guests` },
            { start: '10:15', end: '13:00', activity: `${eventInput.eventType} Core Program Session`, owner: 'Program Lead', notes: 'Includes 15m AV soundcheck buffer' },
            { start: '13:15', end: '14:30', activity: 'Catering & Networking Break', owner: 'Hospitality Lead', notes: eventInput.requirements || 'Staggered counters' },
            { start: '14:45', end: eventInput.endTime, activity: 'Closing Highlights & Wrap-up', owner: 'Event Host', notes: 'Backup power & exit marshals active' },
          ],
        },
      };
    }

    if (prompt.includes('Step Output Domain: budget')) {
      budgetCalls += 1;
      const entries = Object.entries(template?.budgetSplit || { Venue: 35, Food: 35, Logistics: 25, 'Contingency Buffer': 5 });
      const cap = Number(eventInput.budget);
      if (budgetCalls === 1) {
        // Deliberately demonstrate Devil's Advocate catching an overrun in Round 1
        const overrun = Math.round(cap * 0.06);
        const rows = entries.map(([cat, pct], idx) => ({
          category: cat,
          percentage: pct,
          amount: Math.round((cap * pct) / 100) + (idx === 0 ? overrun : 0),
          notes: /food|cater/i.test(cat) ? `${eventInput.guests} guests catered` : 'Initial vendor estimate',
        }));
        return {
          data: {
            summary: `Initial draft totaled ${formatINR(cap + overrun)} across ${rows.length} lines.`,
            budget: rows,
          },
        };
      }
      let allocated = 0;
      const fixedRows = entries.map(([cat, pct], idx) => {
        const amt = idx === entries.length - 1 ? cap - allocated : Math.round((cap * pct) / 100);
        allocated += amt;
        return {
          category: cat,
          percentage: pct,
          amount: amt,
          notes: /food|cater/i.test(cat)
            ? `${Math.max(1, Math.round(amt / eventInput.guests))}/guest × ${eventInput.guests} guests`
            : 'Rebalanced within ceiling in Round 2',
        };
      });
      return {
        data: {
          summary: `Trimmed overrun and balanced exact ${formatINR(cap)} ceiling.`,
          budget: fixedRows,
        },
      };
    }

    if (prompt.includes('Step Output Domain: checklist')) {
      return {
        data: {
          summary: `Created phased tasks with due dates strictly before ${eventInput.date}.`,
          checklist: [
            { task: `Confirm ${eventInput.venueType} venue permission & security clearance`, phase: 'before', priority: 'High', dueDate: offsetDate(eventInput.date, -5) },
            { task: `Finalize food & catering menu for ${eventInput.guests} guests`, phase: 'before', priority: 'High', dueDate: offsetDate(eventInput.date, -4) },
            { task: 'Book silent generator backup, AV adapters & cake/materials', phase: 'before', priority: 'Med', dueDate: offsetDate(eventInput.date, -2) },
            { task: 'Run morning AV soundcheck, registration & first-aid station setup', phase: 'day', priority: 'High', dueDate: eventInput.date },
            { task: 'Settle final vendor invoices & archive feedback', phase: 'after', priority: 'Low', dueDate: offsetDate(eventInput.date, 2) },
          ],
        },
      };
    }

    if (prompt.includes('Step Output Domain: logistics')) {
      return {
        data: {
          summary: 'Verified vendor lead times, backup power, and venue contingencies.',
          vendorNotes: [
            `Venue mode is ${eventInput.venueType}: maintain weather/rain canopy fallback if outdoor areas are used.`,
            `Keep 5% contingency reserve liquid until post-event vendor settlement.`,
          ],
          extraChecklist: [],
        },
      };
    }

    const hasErrors = prompt.includes('Overspending') || prompt.includes('Budget Under-allocation');
    return {
      data: {
        verdict: hasErrors ? 'REJECTED' : 'APPROVED',
        summary: hasErrors
          ? 'Deterministic validator caught overspending above stated budget cap.'
          : 'All budget totals, timings, guest assumptions, and safety checks passed.',
        issues: [],
      },
    };
  };
}

export default function AgentWorkspace() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { agentConfig, loading: configLoading } = useAgentConfig();
  const toast = useToast();

  const eventInput = location.state?.eventInput;
  const regeneratePlanId = location.state?.regeneratePlanId || null;

  const [stage, setStage] = useState('planning');
  const [round, setRound] = useState(1);
  const [maxRounds, setMaxRounds] = useState(agentConfig?.maxRounds || 3);
  const [statusMessage, setStatusMessage] = useState('Assembling your AI event trio…');
  const [agentStatus, setAgentStatus] = useState({
    mastermind: 'idle',
    workhorse: 'idle',
    devilsAdvocate: 'idle',
  });
  const [steps, setSteps] = useState([]);
  const [draft, setDraft] = useState({ schedule: [], budget: [], checklist: [] });
  const [agentLog, setAgentLog] = useState([]);
  const [risks, setRisks] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [savedPlanId, setSavedPlanId] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [usedDemoMode, setUsedDemoMode] = useState(false);

  const hasStartedRef = useRef(false);
  const navTimerRef = useRef(null);

  useEffect(() => {
    if (!isRunning) return undefined;
    const started = Date.now();
    const id = setInterval(() => {
      setElapsedMs(Date.now() - started);
    }, 100);
    return () => clearInterval(id);
  }, [isRunning]);

  const startRun = useCallback(
    async ({ demoFallback = false } = {}) => {
      if (!eventInput || !user) return;
      if (navTimerRef.current) {
        clearTimeout(navTimerRef.current);
        navTimerRef.current = null;
      }

      setErrorMsg('');
      setSavedPlanId(null);
      setAgentLog([]);
      setRisks([]);
      setSteps([]);
      setDraft({ schedule: [], budget: [], checklist: [] });
      setStage('planning');
      setRound(1);
      setElapsedMs(0);
      setUsedDemoMode(demoFallback);
      setMaxRounds(agentConfig?.maxRounds || 3);
      setStatusMessage(
        demoFallback
          ? 'Running deterministic demo preview…'
          : 'Mastermind is mapping out your event steps…'
      );
      setAgentStatus({ mastermind: 'working', workhorse: 'idle', devilsAdvocate: 'idle' });
      setIsRunning(true);

      try {
        const template = await getTemplateByType(eventInput.eventType);
        const aiClient = demoFallback ? createDemoPreviewClient(eventInput, template) : undefined;

        const result = await runOrchestration({
          eventInput,
          template,
          agentConfig,
          ...(aiClient ? { aiClient } : {}),
          onRecordIssueStats: (issues, eventType) => recordIssueStats(issues, eventType),
          onEvent: (evt) => {
            if (evt.stage) setStage(evt.stage);
            if (evt.round) setRound(evt.round);
            if (evt.maxRounds) setMaxRounds(evt.maxRounds);
            if (evt.statusMessage) setStatusMessage(evt.statusMessage);
            if (evt.agentStatus) setAgentStatus(evt.agentStatus);
            if (evt.steps) setSteps(evt.steps);
            if (evt.draft) setDraft(evt.draft);
            if (evt.agentLog) setAgentLog(evt.agentLog);
            if (evt.risks) setRisks(evt.risks);
          },
        });

        const sanitizedInput = {
          ...eventInput,
          budget: Number(eventInput.budget) || 0,
          guests: Math.max(1, Math.round(Number(eventInput.guests) || 1)),
        };

        const planPayload = {
          userId: user.uid,
          userName: user.displayName || user.email || 'Organizer',
          input: sanitizedInput,
          schedule: (result.schedule || []).slice(0, 100),
          budget: (result.budget || []).slice(0, 50),
          checklist: (result.checklist || []).slice(0, 150),
          vendorNotes: result.vendorNotes || [],
          risks: (result.risks || []).slice(0, 100),
          status: result.status,
          revisionRounds: Math.max(0, Math.min(10, Math.round(Number(result.revisionRounds) || 1))),
          agentLog: (result.agentLog || []).slice(0, 200),
        };

        let targetPlanId = regeneratePlanId;
        if (regeneratePlanId) {
          await updatePlan(regeneratePlanId, planPayload);
        } else {
          targetPlanId = await createPlan(planPayload);
        }

        setSavedPlanId(targetPlanId);
        setIsRunning(false);

        if (result.status === PLAN_STATUS.APPROVED) {
          toast.success(`Plan approved after ${result.revisionRounds} round(s)!`);
        } else {
          toast.warning('Plan saved with warnings. Review the Risk Report for details.');
        }

        navTimerRef.current = setTimeout(() => {
          navigate(`/plan/${targetPlanId}`, { replace: true });
        }, 1600);
      } catch (err) {
        console.error('Orchestration error:', err);
        setIsRunning(false);
        setStage('error');
        setAgentStatus((prev) => ({
          mastermind: prev.mastermind === 'working' ? 'error' : prev.mastermind,
          workhorse: prev.workhorse === 'working' ? 'error' : prev.workhorse,
          devilsAdvocate: prev.devilsAdvocate === 'working' ? 'error' : prev.devilsAdvocate,
        }));
        const friendly =
          err?.message ||
          'We hit an error while running the AI agents. Please retry or run a Demo Preview.';
        setErrorMsg(friendly);
        toast.error(friendly);
      }
    },
    [agentConfig, eventInput, navigate, regeneratePlanId, toast, user]
  );

  useEffect(() => {
    if (!eventInput || configLoading) return undefined;
    if (!hasStartedRef.current) {
      hasStartedRef.current = true;
      startRun();
    }
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, [eventInput, configLoading, startRun]);

  const allocatedTotal = useMemo(
    () => (draft?.budget || []).reduce((acc, row) => acc + (Number(row.amount) || 0), 0),
    [draft?.budget]
  );

  const pillarStats = useMemo(() => summarizeProblemPillars(risks), [risks]);

  if (!eventInput) {
    return (
      <AppShell breadcrumb="Workspace / Live Agent Studio">
        <div className="flex-1 flex items-center justify-center p-gutter-lg">
          <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">event_note</span>
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">No event brief loaded</h1>
            <p className="font-body text-body-md text-on-surface-variant">
              Start by entering your event type, budget, guest count, and timings so the trio can assemble your plan.
            </p>
            <Link
              to="/plan"
              className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
            >
              Go to Plan Event
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const currentStageIndex = STAGE_ORDER[stage] ?? 0;
  const latestByAgent = {
    mastermind: [...agentLog].reverse().find((l) => l.agent === 'mastermind')?.message,
    workhorse: [...agentLog].reverse().find((l) => l.agent === 'workhorse')?.message,
    devilsAdvocate: [...agentLog].reverse().find((l) => l.agent === 'devilsAdvocate')?.message,
  };

  return (
    <AppShell
      agentStatus={agentStatus}
      breadcrumb={`Workspace / ${eventInput.name}`}
      rightSlot={
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline font-mono text-mono-md text-on-surface-variant tabular-nums">
            {(elapsedMs / 1000).toFixed(1)}s
          </span>
          <span className="font-label text-label-md bg-primary-container text-on-primary-container px-gutter-md py-gutter-xs rounded-full tabular-nums">
            Round {round} / {maxRounds}
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        {/* Title + Status Pill */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-headline-lg text-on-surface">
                {stage === 'approved'
                  ? 'Plan approved and ready'
                  : stage === 'approved_with_warnings'
                  ? 'Plan ready with risk warnings'
                  : stage === 'error'
                  ? 'Agent collaboration paused'
                  : 'Your agents are collaborating'}
              </h1>
              {usedDemoMode && (
                <span className="font-mono text-label-sm bg-warning-container text-on-warning-container px-2 py-0.5 rounded-full">
                  Demo Preview Mode
                </span>
              )}
            </div>
            <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs tabular-nums">
              {eventInput.name} · {formatDate(eventInput.date, { includeYear: false })} · {formatINR(eventInput.budget)} ·{' '}
              {Number(eventInput.guests).toLocaleString('en-IN')} guests · Engine: Gemini Flash
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {stage === 'approved' ? (
              <StatusBadge status="approved" labelOverride={`Approved after ${round} round${round > 1 ? 's' : ''}`} />
            ) : stage === 'approved_with_warnings' ? (
              <StatusBadge status="approved_with_warnings" labelOverride={`Saved with warnings (${round} rounds)`} />
            ) : stage === 'error' ? (
              <StatusBadge status="needs_fix" labelOverride="Error encountered" />
            ) : (
              <StatusBadge status="reviewing" labelOverride={statusMessage} />
            )}

            {savedPlanId && (
              <Link
                to={`/plan/${savedPlanId}`}
                className="inline-flex items-center gap-1 px-gutter-md py-gutter-xs rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95"
              >
                <span>Open Final Plan</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">arrow_forward</span>
              </Link>
            )}
          </div>
        </div>

        {/* Friendly Error Banner + Retry / Demo Preview Fallback */}
        {errorMsg && (
          <div
            role="alert"
            className="bg-surface-container-lowest border border-risk rounded-lg p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"
          >
            <div className="flex items-start gap-gutter-sm">
              <span className="w-9 h-9 rounded-full bg-error-container text-on-error-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">error</span>
              </span>
              <div>
                <p className="font-title text-title-md text-on-surface">Could not complete live Gemini generation</p>
                <p className="font-body text-body-md text-on-surface-variant mt-0.5">{errorMsg}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
              <Link
                to="/plan"
                state={{ prefill: eventInput }}
                className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low"
              >
                Edit brief
              </Link>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => startRun({ demoFallback: true })}
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-primary bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">play_circle</span>
                Run Demo Preview
              </button>
              <button
                type="button"
                disabled={isRunning}
                onClick={() => startRun({ demoFallback: false })}
                className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">refresh</span>
                Retry Gemini
              </button>
            </div>
          </div>
        )}

        {/* 5-Step Progress Stepper */}
        <section
          aria-label="Workflow progress"
          className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md card-shadow"
        >
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
            {STEPS.map((step, idx) => {
              const isCompleted =
                stage === 'approved' ||
                stage === 'approved_with_warnings' ||
                idx < currentStageIndex;
              const isCurrent =
                stage !== 'approved' &&
                stage !== 'approved_with_warnings' &&
                stage !== 'error' &&
                idx === currentStageIndex;
              const isFinalApproved = idx === 4 && stage === 'approved';
              const isFinalWarn = idx === 4 && stage === 'approved_with_warnings';

              let boxClass = 'bg-surface-container-low text-on-surface-variant';
              let icon = 'radio_button_unchecked';
              if (isFinalApproved) {
                boxClass = 'bg-approved text-on-approved';
                icon = 'verified';
              } else if (isFinalWarn) {
                boxClass = 'bg-warning-container text-on-warning-container';
                icon = 'warning';
              } else if (isCompleted) {
                boxClass = 'bg-success-container/60 text-on-success-container';
                icon = 'check_circle';
              } else if (isCurrent) {
                boxClass = 'bg-primary-container text-on-primary-container border border-primary/40';
                icon = 'autorenew';
              }

              return (
                <div
                  key={step.key}
                  className={`flex items-center gap-gutter-sm p-gutter-sm rounded ${boxClass} ${
                    idx === 4 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <span
                    className={`material-symbols-outlined text-title-md ${isCurrent ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  >
                    {icon}
                  </span>
                  <span className="font-label text-label-md">
                    {isFinalWarn ? '5. Warnings' : step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Live 3D Story Venue Twin + Three Agent Panels */}
        <section aria-label="Live 3D venue twin" className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-stretch">
          <div className="xl:col-span-7">
            <StoryScene3D
              storyPhase={stage === 'error' ? 'reviewing' : stage}
              venueType={eventInput.venueType}
              guests={eventInput.guests}
              eventName={eventInput.name}
              heightClass="h-[290px] sm:h-[320px]"
            />
          </div>
          <div className="xl:col-span-5 flex flex-col gap-gutter-md justify-between">
            <AgentCard
              agentKey="mastermind"
              status={agentStatus.mastermind}
              activeMessage={latestByAgent.mastermind}
              summary="Breaks the event brief and template into dependency-ordered workstreams."
            />
            <AgentCard
              agentKey="workhorse"
              status={agentStatus.workhorse}
              activeMessage={latestByAgent.workhorse}
              summary="Builds the exact schedule, INR budget split, and phased preparation checklist."
            />
            <AgentCard
              agentKey="devilsAdvocate"
              status={agentStatus.devilsAdvocate}
              activeMessage={latestByAgent.devilsAdvocate}
              summary="Audits deterministic constraints and hunts down hidden safety, timing, and budget risks."
            />
          </div>
        </section>

        {/* Live Telemetry + 3-Pillar Audit Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
            <p className="font-label text-label-md text-on-surface-variant">Schedule blocks</p>
            <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
              {draft?.schedule?.length || 0}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
            <p className="font-label text-label-md text-on-surface-variant">Allocated / Cap</p>
            <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
              {formatINR(allocatedTotal)} / {formatINR(eventInput.budget)}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
            <p className="font-label text-label-md text-on-surface-variant">Checklist tasks</p>
            <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
              {draft?.checklist?.length || 0}
            </p>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
            <p className="font-label text-label-md text-on-surface-variant">Audit pillars (Open / Fixed)</p>
            <p className="font-mono text-[13px] text-on-surface tabular-nums mt-1">
              ₹ {pillarStats.overspending.open}/{pillarStats.overspending.resolved} · Time {pillarStats.clashingTimings.open}/{pillarStats.clashingTimings.resolved} · Items {pillarStats.forgottenItems.open}/{pillarStats.forgottenItems.resolved}
            </p>
          </div>
        </section>

        {steps.length > 0 && (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md card-shadow">
            <p className="font-label text-label-md text-on-surface-variant mb-gutter-sm">
              Mastermind Execution Graph ({steps.length} dependency-ordered steps)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
              {steps.map((s, idx) => {
                const done = agentLog.some(
                  (l) => l.agent === 'workhorse' && l.message.includes(`[${s.title}]`)
                );
                return (
                  <div
                    key={s.id}
                    className={`p-gutter-sm rounded border flex flex-col gap-1 ${
                      done
                        ? 'bg-success-container/35 border-approved/60'
                        : 'bg-surface-container-low border-outline-variant'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-primary">
                        {idx + 1}. {s.id}
                      </span>
                      <span className="material-symbols-outlined text-title-md text-on-success-container" aria-hidden="true">
                        {done ? 'check_circle' : 'schedule'}
                      </span>
                    </div>
                    <p className="font-label text-label-md text-on-surface truncate">{s.title}</p>
                    <p className="font-mono text-[11px] text-on-surface-variant truncate">
                      dependsOn: {s.dependsOn?.length ? s.dependsOn.join(', ') : 'none'}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Conversation Feed + Collapsible Issues Found */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Agent Conversation Feed */}
          <section className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-surface">Agent Conversation Feed</h2>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                {agentLog.length} event{agentLog.length === 1 ? '' : 's'}
              </span>
            </header>

            {agentLog.length === 0 ? (
              <div className="p-gutter-lg rounded-md bg-surface-container-low text-center">
                <p className="font-body text-body-md text-on-surface-variant">
                  Waiting for Mastermind to post the initial breakdown…
                </p>
              </div>
            ) : (
              <ol className="flex flex-col gap-gutter-md">
                {agentLog.map((entry) => {
                  const meta = AGENT_META[entry.agent] || AGENT_META.mastermind;
                  let rowTone = `${meta.softBgClass} border-outline-variant`;
                  let nameColor =
                    meta.containerClass.split(' ').find((c) => c.startsWith('text-')) || 'text-on-surface';

                  if (entry.status === 'rejected') {
                    rowTone = 'bg-error-container/50 border-risk';
                    nameColor = 'text-on-error-container';
                  } else if (entry.status === 'approved') {
                    rowTone = 'bg-success-container/60 border-approved';
                    nameColor = 'text-on-success-container';
                  }

                  return (
                    <li
                      key={entry.id}
                      className={`flex items-start gap-gutter-sm p-gutter-md rounded-md border ${rowTone}`}
                    >
                      <span
                        className={`w-8 h-8 rounded-full ${meta.bgClass} text-on-primary flex items-center justify-center shrink-0`}
                      >
                        <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                          {meta.icon}
                        </span>
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className={`font-label text-label-lg ${nameColor}`}>
                            {meta.name} · Round {entry.round}
                          </span>
                          <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                        <p className="font-body text-body-md text-on-surface mt-gutter-xs">
                          {entry.message}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Collapsible Issues Found Panel */}
          <aside className="lg:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
            <details open className="group">
              <summary className="flex items-center justify-between cursor-pointer list-none">
                <span className="font-headline text-headline-md text-on-surface">
                  Issues found ({risks.length})
                </span>
                <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
                  expand_more
                </span>
              </summary>
              <div className="mt-gutter-md flex flex-col gap-gutter-sm">
                {risks.length === 0 ? (
                  <p className="font-body text-body-md text-on-surface-variant">
                    No issues flagged yet. Devil&apos;s Advocate checks deterministic rules and qualitative risks after Workhorse finishes.
                  </p>
                ) : (
                  risks.map((issue, idx) => {
                    const isHigh = issue.severity === 'high';
                    const isResolved = Boolean(issue.resolved);
                    return (
                      <div
                        key={`${issue.category}-${idx}`}
                        className={`p-gutter-md rounded-md border flex flex-col gap-gutter-xs ${
                          isHigh
                            ? 'bg-error-container/50 border-risk'
                            : 'bg-warning-container/50 border-warning'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-label text-label-md ${
                              isHigh ? 'text-on-error-container' : 'text-on-warning-container'
                            }`}
                          >
                            {isResolved ? 'Resolved' : 'Open'} · {issue.category}
                          </span>
                          <span className="font-mono text-[11px] bg-surface-container-lowest px-1.5 py-0.5 rounded border border-outline-variant text-on-surface-variant">
                            {issue.source === 'deterministic' ? 'Layer A · Code' : 'Layer B · AI'}
                          </span>
                        </div>
                        <p className="font-body text-body-md text-on-surface">{issue.description}</p>
                        {issue.suggestedFix && (
                          <p className="font-label text-label-md text-on-surface-variant">
                            Fix ({issue.affectedStep}): {issue.suggestedFix}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </details>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
