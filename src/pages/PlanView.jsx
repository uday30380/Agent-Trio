import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import Timeline from '../components/Timeline.jsx';
import BudgetDonut from '../components/BudgetDonut.jsx';
import ChecklistSection from '../components/ChecklistSection.jsx';
import PlanReportDocument from '../components/PlanReportDocument.jsx';
import StoryScene3D from '../components/Scene3D.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { PageLoadingSkeleton } from '../components/Skeletons.jsx';
import { useToast } from '../components/Toast.jsx';
import { getPlanById, updatePlanChecklist } from '../firebase/db.js';
import { summarizeProblemPillars, validatePlanDraft } from '../agents/validators.js';
import { AGENT_META } from '../utils/constants.js';
import {
  formatDate,
  formatINR,
  formatPlanShareText,
  formatTime12h,
} from '../utils/formatters.js';

const TABS = [
  { id: 'schedule', label: 'Schedule', icon: 'calendar_today' },
  { id: 'budget', label: 'Budget', icon: 'pie_chart' },
  { id: 'checklist', label: 'Checklist', icon: 'checklist' },
  { id: 'risk', label: 'Risk Report', icon: 'policy' },
];

export default function PlanView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const fullReportRef = useRef(null);

  const [planState, setPlanState] = useState({ loadedId: null, data: null, error: '' });
  const [activeTab, setActiveTab] = useState('schedule');
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [liveAudit, setLiveAudit] = useState(null);
  const [show3DPreview, setShow3DPreview] = useState(false);

  const loading = planState.loadedId !== id;
  const plan = planState.loadedId === id ? planState.data : null;
  const error = planState.loadedId === id ? planState.error : '';

  useEffect(() => {
    let mounted = true;
    getPlanById(id)
      .then((data) => {
        if (!mounted) return;
        if (!data) {
          setPlanState({ loadedId: id, data: null, error: 'Plan not found or you do not have permission to view it.' });
        } else {
          setPlanState({ loadedId: id, data, error: '' });
        }
      })
      .catch((err) => {
        if (!mounted) return;
        setPlanState({ loadedId: id, data: null, error: err?.message || 'Unable to load this event plan.' });
      });
    return () => {
      mounted = false;
    };
  }, [id]);

  const handleToggleChecklistItem = async (index) => {
    if (!plan) return;
    const updated = plan.checklist.map((item, idx) =>
      idx === index ? { ...item, done: !item.done } : item
    );
    const previous = plan.checklist;
    setPlanState((prev) => ({
      ...prev,
      data: prev.data ? { ...prev.data, checklist: updated } : prev.data,
    }));
    setSavingChecklist(true);
    try {
      await updatePlanChecklist(plan.id, updated);
    } catch (err) {
      setPlanState((prev) => ({
        ...prev,
        data: prev.data ? { ...prev.data, checklist: previous } : prev.data,
      }));
      toast.error(err?.message || 'Could not save checklist change.');
    } finally {
      setSavingChecklist(false);
    }
  };

  const handleAddChecklistItem = async (newItem) => {
    if (!plan) return;
    const updated = [...(plan.checklist || []), newItem];
    const previous = plan.checklist;
    setPlanState((prev) => ({
      ...prev,
      data: prev.data ? { ...prev.data, checklist: updated } : prev.data,
    }));
    setSavingChecklist(true);
    try {
      await updatePlanChecklist(plan.id, updated);
      toast.success('Checklist item added.');
    } catch (err) {
      setPlanState((prev) => ({
        ...prev,
        data: prev.data ? { ...prev.data, checklist: previous } : prev.data,
      }));
      toast.error(err?.message || 'Could not save new checklist item.');
    } finally {
      setSavingChecklist(false);
    }
  };

  const handleCopyShareText = async () => {
    if (!plan) return;
    try {
      await navigator.clipboard.writeText(formatPlanShareText(plan));
      toast.success('Event plan summary copied to clipboard.');
    } catch {
      toast.error('Clipboard permission unavailable in this browser.');
    }
  };

  const handleDownloadPdf = async () => {
    if (!plan) return;
    setExportingPdf(true);
    try {
      if (fullReportRef.current) {
        // Dynamically load heavy PDF & canvas exporters only on user demand
        const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
          import('html2canvas'),
          import('jspdf'),
        ]);
        const canvas = await html2canvas(fullReportRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#FFFFFF',
        });
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imgWidth = pageWidth - 40;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        let heightLeft = imgHeight;
        let position = 20;

        pdf.addImage(imgData, 'PNG', 20, position, imgWidth, imgHeight);
        heightLeft -= pageHeight - 40;

        while (heightLeft > 0) {
          position = heightLeft - imgHeight + 20;
          pdf.addPage();
          pdf.addImage(imgData, 'PNG', 20, position, imgWidth, imgHeight);
          heightLeft -= pageHeight - 40;
        }

        const safeName = (plan.input?.name || 'event-plan').toLowerCase().replace(/[^a-z0-9]+/g, '-');
        pdf.save(`${safeName}.pdf`);
        toast.success('Downloaded full event plan PDF.');
      } else {
        window.print();
      }
    } catch (err) {
      console.warn('PDF canvas export failed, falling back to print:', err);
      window.print();
    } finally {
      setExportingPdf(false);
    }
  };

  const handleRegenerate = () => {
    if (!plan?.input) return;
    navigate('/workspace', {
      state: {
        eventInput: plan.input,
        regeneratePlanId: plan.id,
      },
    });
  };

  const handleTabKeyDown = (e, currentIdx) => {
    let target = null;
    if (e.key === 'ArrowRight') {
      target = TABS[(currentIdx + 1) % TABS.length];
    } else if (e.key === 'ArrowLeft') {
      target = TABS[(currentIdx - 1 + TABS.length) % TABS.length];
    }
    if (target) {
      e.preventDefault();
      setActiveTab(target.id);
      document.getElementById(`fp-tab-${target.id}`)?.focus();
    }
  };

  const input = useMemo(() => plan?.input || {}, [plan]);
  const schedule = useMemo(() => plan?.schedule || [], [plan]);
  const budget = useMemo(() => plan?.budget || [], [plan]);
  const checklist = useMemo(() => plan?.checklist || [], [plan]);
  const risks = useMemo(() => plan?.risks || [], [plan]);
  const vendorNotes = useMemo(() => plan?.vendorNotes || [], [plan]);
  const agentLog = useMemo(() => plan?.agentLog || [], [plan]);

  const { totalAllocated, bufferAmount, doneChecklist, checklistPct, costPerGuest } = useMemo(() => {
    const alloc = budget.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
    const buffer = budget
      .filter((row) => /buffer|contingenc|reserve/i.test(row.category || ''))
      .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
    const done = checklist.filter((c) => c.done).length;
    const pct = checklist.length > 0 ? Math.round((done / checklist.length) * 100) : 0;
    const perGuest = Math.round(alloc / Math.max(1, Number(input.guests) || 1));
    return { totalAllocated: alloc, bufferAmount: buffer, doneChecklist: done, checklistPct: pct, costPerGuest: perGuest };
  }, [budget, checklist, input.guests]);

  const pillarStats = useMemo(() => summarizeProblemPillars(risks), [risks]);
  const deterministicAudit = useMemo(
    () => liveAudit || validatePlanDraft({ schedule, budget, checklist }, input),
    [liveAudit, schedule, budget, checklist, input]
  );

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (error || !plan) {
    return (
      <AppShell breadcrumb="Workspace / Plan Not Found">
        <div className="flex-1 flex items-center justify-center p-gutter-lg">
          <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">search_off</span>
            </span>
            <h1 className="font-headline text-headline-md text-on-surface">Plan unavailable</h1>
            <p className="font-body text-body-md text-on-surface-variant">{error}</p>
            <Link
              to="/plans"
              className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95"
            >
              Back to My Plans
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  const rounds = plan.revisionRounds || 1;
  const unresolvedCount = risks.filter((r) => !r.resolved).length;
  const resolvedCount = risks.filter((r) => r.resolved).length;

  const handleRunLiveAudit = () => {
    const result = validatePlanDraft({ schedule, budget, checklist }, input);
    setLiveAudit(result);
    if (result.valid) {
      toast.success('All deterministic checks (budget, timings, guest count, due dates) passed.');
    } else {
      toast.warning(`Code audit found ${result.issues.length} issue(s).`);
    }
  };

  return (
    <AppShell
      breadcrumb={`My Plans / ${input.name || input.eventType}`}
      rightSlot={
        <button
          type="button"
          onClick={() => setShow3DPreview((v) => !v)}
          className="inline-flex items-center gap-1.5 px-gutter-sm py-1 rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-md"
        >
          <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">view_in_ar</span>
          <span>{show3DPreview ? 'Hide 3D Twin' : '3D Venue Twin'}</span>
        </button>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        {show3DPreview && (
          <StoryScene3D
            storyPhase={plan.status === 'approved' ? 'approved' : 'approved_with_warnings'}
            venueType={input.venueType}
            guests={input.guests}
            eventName={input.name || input.eventType}
            heightClass="h-64 sm:h-80"
          />
        )}
        {/* Plan Header */}
        <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-headline-lg text-on-surface">{input.name || input.eventType}</h1>
              <StatusBadge
                status={plan.status}
                labelOverride={
                  plan.status === 'approved'
                    ? `Approved by Devil's Advocate after ${rounds} round${rounds > 1 ? 's' : ''}`
                    : plan.status === 'approved_with_warnings'
                    ? `Approved with Warnings (${unresolvedCount} open)`
                    : undefined
                }
              />
            </div>
            <p className="font-body text-body-md text-on-surface-variant tabular-nums">
              {formatDate(input.date)} · {formatINR(input.budget)} budget ·{' '}
              {Number(input.guests || 0).toLocaleString('en-IN')} guests · {input.venueType} ·{' '}
              {formatTime12h(input.startTime)} – {formatTime12h(input.endTime)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm no-print">
            <Link
              to="/plan"
              state={{ prefill: input }}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">edit</span>
              <span>Edit brief</span>
            </Link>
            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">download</span>
              <span>{exportingPdf ? 'Exporting…' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopyShareText}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">content_copy</span>
              <span>Copy share text</span>
            </button>
            <button
              type="button"
              onClick={handleRegenerate}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 font-label text-label-lg transition-opacity duration-state-change"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">refresh</span>
              <span>Regenerate</span>
            </button>
          </div>
        </section>

        {/* 4 Executive Summary Stat Cards */}
        <section aria-label="Event summary metrics" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-stretch">
          <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-label text-label-lg text-on-surface-variant">Total Budget</h2>
                <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-0.5">
                  {formatINR(input.budget)}
                </p>
              </div>
              <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">account_balance_wallet</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                {formatINR(totalAllocated)} allocated
              </span>
              <span className="font-label text-label-md bg-success-container text-on-success-container px-2 py-0.5 rounded-full tabular-nums">
                {formatINR(bufferAmount)} buffer
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-label text-label-lg text-on-surface-variant">Expected Guests</h2>
                <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-0.5">
                  {Number(input.guests || 0).toLocaleString('en-IN')}
                </p>
              </div>
              <span className="w-10 h-10 rounded-md bg-agent-workhorse-container text-on-agent-workhorse-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">groups</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                {formatINR(costPerGuest)} / guest
              </span>
              <span className="font-label text-label-md bg-agent-workhorse-container text-on-agent-workhorse-container px-2 py-0.5 rounded-full">
                {input.venueType}
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-label text-label-lg text-on-surface-variant">Checklist Ready</h2>
                <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-0.5">
                  {doneChecklist} / {checklist.length}
                </p>
              </div>
              <span className="w-10 h-10 rounded-md bg-success-container text-on-success-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">task_alt</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                {checklistPct}% complete
              </span>
              <span className="font-label text-label-md bg-primary-container text-on-primary-container px-2 py-0.5 rounded-full">
                {schedule.length} schedule blocks
              </span>
            </div>
          </article>

          <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-label text-label-lg text-on-surface-variant">Risk Audit</h2>
                <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-0.5">
                  {unresolvedCount === 0 ? `${resolvedCount} Resolved` : `${unresolvedCount} Open`}
                </p>
              </div>
              <span className="w-10 h-10 rounded-md bg-agent-advocate-container text-on-agent-advocate-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">policy</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-body-md text-on-surface-variant tabular-nums">
                {rounds} revision round{rounds > 1 ? 's' : ''}
              </span>
              <StatusBadge status={plan.status} />
            </div>
          </article>
        </section>

        {/* Tabs */}
        <div className="no-print">
          <div
            role="tablist"
            aria-label="Final plan sections"
            className="flex flex-wrap items-center gap-gutter-sm border-b border-outline-variant"
          >
            {TABS.map((tab, idx) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  id={`fp-tab-${tab.id}`}
                  aria-selected={selected}
                  aria-controls={`fp-panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm border-b-2 transition-colors duration-state-change ${
                    selected
                      ? 'border-primary text-primary'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {tab.icon}
                  </span>
                  <span className="font-label text-label-lg">{tab.label}</span>
                  {tab.id === 'risk' && risks.length > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-agent-advocate-container text-on-agent-advocate-container font-mono text-label-sm tabular-nums">
                      {risks.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Schedule */}
          <div
            role="tabpanel"
            id="fp-panel-schedule"
            aria-labelledby="fp-tab-schedule"
            tabIndex={0}
            hidden={activeTab !== 'schedule'}
            className="pt-gutter-lg flex flex-col gap-gutter-lg"
          >
            <Timeline
              schedule={schedule}
              eventDate={input.date}
              startTime={input.startTime}
              endTime={input.endTime}
            />

            {vendorNotes.length > 0 && (
              <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
                <h2 className="font-headline text-headline-md text-on-surface mb-gutter-sm">
                  Vendor &amp; Logistics Notes
                </h2>
                <ul className="list-disc pl-5 space-y-1.5 font-body text-body-md text-on-surface-variant">
                  {vendorNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Tab 2: Budget */}
          <div
            role="tabpanel"
            id="fp-panel-budget"
            aria-labelledby="fp-tab-budget"
            tabIndex={0}
            hidden={activeTab !== 'budget'}
            className="pt-gutter-lg"
          >
            <BudgetDonut budget={budget} totalBudget={input.budget} guests={input.guests} />
          </div>

          {/* Tab 3: Checklist */}
          <div
            role="tabpanel"
            id="fp-panel-checklist"
            aria-labelledby="fp-tab-checklist"
            tabIndex={0}
            hidden={activeTab !== 'checklist'}
            className="pt-gutter-lg"
          >
            <ChecklistSection
              checklist={checklist}
              eventDate={input.date}
              onToggleItem={handleToggleChecklistItem}
              onAddItem={handleAddChecklistItem}
              saving={savingChecklist}
            />
          </div>

          {/* Tab 4: Risk Report */}
          <div
            role="tabpanel"
            id="fp-panel-risk"
            aria-labelledby="fp-tab-risk"
            tabIndex={0}
            hidden={activeTab !== 'risk'}
            className="pt-gutter-lg flex flex-col gap-gutter-lg"
          >
            {/* 3 Problem Pillars Audit Scorecard */}
            <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Three-Pillar Safety Scorecard
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    Single AI drafts skip verification. Agent Trio explicitly checks overspending, clashing timings, and forgotten items.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRunLiveAudit}
                  className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface hover:bg-surface-container-low font-label text-label-md self-start shrink-0"
                >
                  <span className="material-symbols-outlined text-title-md text-agent-advocate" aria-hidden="true">policy</span>
                  Re-run Code Audit
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
                {[
                  {
                    label: 'Overspending',
                    stat: pillarStats.overspending,
                    detail: deterministicAudit.issues.filter((i) => /overspend|budget|amount|cost/i.test(i.category)).length === 0
                      ? 'Total within cap & positive line items'
                      : 'Check budget variance below',
                  },
                  {
                    label: 'Clashing Timings',
                    stat: pillarStats.clashingTimings,
                    detail: deterministicAudit.issues.filter((i) => /clash|timing|schedule/i.test(i.category)).length === 0
                      ? 'Zero overlapping slots within window'
                      : 'Check schedule collision below',
                  },
                  {
                    label: 'Forgotten Items',
                    stat: pillarStats.forgottenItems,
                    detail: deterministicAudit.issues.filter((i) => /missing|due|guest/i.test(i.category)).length === 0
                      ? 'Event essentials & pre-event dates verified'
                      : 'Check missing essentials below',
                  },
                ].map((pillar) => {
                  const hasOpen = pillar.stat.open > 0;
                  return (
                    <div
                      key={pillar.label}
                      className={`p-gutter-md rounded-md border ${
                        hasOpen
                          ? 'bg-warning-container/40 border-warning'
                          : 'bg-success-container/40 border-approved/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-title text-title-md text-on-surface">{pillar.label}</span>
                        <span
                          className={`font-mono text-label-md px-2 py-0.5 rounded-full ${
                            hasOpen
                              ? 'bg-warning-container text-on-warning-container'
                              : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {hasOpen ? `${pillar.stat.open} Open` : `${pillar.stat.resolved} Fixed · Pass`}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant mt-1">{pillar.detail}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {risks.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
                <span className="w-10 h-10 rounded-full bg-success-container text-on-success-container flex items-center justify-center">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">verified</span>
                </span>
                <h2 className="font-headline text-headline-md text-on-surface">
                  Zero unresolved risks
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  Devil&apos;s Advocate approved this plan cleanly in Round {rounds} with all deterministic and operational checks passing.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
                {risks.map((risk, idx) => {
                  const isHigh = risk.severity === 'high';
                  const resolved = Boolean(risk.resolved);
                  return (
                    <article
                      key={`${risk.category}-${idx}`}
                      className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-sm"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <h3 className="font-title text-title-md text-on-surface truncate">{risk.category}</h3>
                          <span className="font-mono text-[11px] bg-surface-container-low px-1.5 py-0.5 rounded text-on-surface-variant shrink-0">
                            {risk.source === 'deterministic' ? 'Code Check' : 'AI Audit'}
                          </span>
                        </div>
                        <span
                          className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-full shrink-0 ${
                            resolved
                              ? 'bg-success-container text-on-success-container'
                              : isHigh
                              ? 'bg-error-container text-on-error-container'
                              : 'bg-warning-container text-on-warning-container'
                          }`}
                        >
                          {(risk.severity || 'Med').toUpperCase()} · {resolved ? 'Resolved' : 'Unresolved'}
                        </span>
                      </div>
                      <p className="font-body text-body-md text-on-surface-variant">
                        {risk.description}
                      </p>
                      {risk.suggestedFix && (
                        <p className="font-label text-label-md text-on-surface">
                          Action: <span className="font-normal text-on-surface-variant">{risk.suggestedFix}</span>
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {/* Full Agent Audit Trail */}
            {agentLog.length > 0 && (
              <details open className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
                <summary className="flex items-center justify-between cursor-pointer list-none font-headline text-headline-md text-on-surface">
                  <span>Full Agent Audit Log ({agentLog.length} entries)</span>
                  <span className="material-symbols-outlined text-on-surface-variant" aria-hidden="true">
                    expand_more
                  </span>
                </summary>
                <ol className="mt-gutter-md flex flex-col gap-gutter-sm">
                  {agentLog.map((entry, idx) => {
                    const meta = AGENT_META[entry.agent] || AGENT_META.mastermind;
                    return (
                      <li
                        key={entry.id || idx}
                        className={`p-gutter-sm rounded border border-outline-variant ${meta.softBgClass}`}
                      >
                        <div className="flex justify-between gap-2">
                          <span className="font-label text-label-md text-on-surface">
                            {meta.name} · Round {entry.round}
                          </span>
                          <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                            {entry.timestamp}
                          </span>
                        </div>
                        <p className="font-body text-body-md text-on-surface-variant mt-1">
                          {entry.message}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              </details>
            )}
          </div>
        </div>

        {/* Dedicated Offscreen + Print Dossier for Complete Multi-Section PDF Export */}
        <PlanReportDocument
          ref={fullReportRef}
          input={input}
          status={plan.status}
          rounds={rounds}
          schedule={schedule}
          budget={budget}
          checklist={checklist}
          risks={risks}
          totalAllocated={totalAllocated}
          doneChecklist={doneChecklist}
        />
      </div>
    </AppShell>
  );
}
