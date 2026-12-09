import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { CardGridSkeleton } from '../components/Skeletons.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import { deletePlan, getUserPlans } from '../firebase/db.js';
import { EVENT_TYPES } from '../utils/constants.js';
import { formatDate, formatINR } from '../utils/formatters.js';

const TYPE_CHIP_STYLES = {
  'College Fest': 'bg-primary-container text-on-primary-container',
  Workshop: 'bg-agent-workhorse-container text-on-agent-workhorse-container',
  'Birthday Party': 'bg-agent-advocate-container text-on-agent-advocate-container',
  Wedding: 'bg-warning-container text-on-warning-container',
  'Corporate Meetup': 'bg-surface-container-low text-on-surface',
  Other: 'bg-surface-container text-on-surface-variant',
};

export default function MyPlans() {
  const { user, isFirebaseConfigured } = useAuth();
  const toast = useToast();

  const [planState, setPlanState] = useState({ loadedUid: null, list: [] });
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const plans = planState.list;
  const loading = Boolean(user && isFirebaseConfigured && planState.loadedUid !== user.uid);

  useEffect(() => {
    let mounted = true;
    if (!user || !isFirebaseConfigured) {
      return undefined;
    }
    getUserPlans(user.uid)
      .then((list) => {
        if (mounted) setPlanState({ loadedUid: user.uid, list });
      })
      .catch((err) => {
        if (mounted) {
          setPlanState({ loadedUid: user.uid, list: [] });
          toast.error(err?.message || 'Failed to load saved plans.');
        }
      });
    return () => {
      mounted = false;
    };
  }, [user, isFirebaseConfigured, toast]);

  const portfolio = useMemo(() => {
    const total = plans.length;
    const approved = plans.filter((p) => p.status === 'approved').length;
    const totalBudget = plans.reduce((s, p) => s + (Number(p.input?.budget) || 0), 0);
    const totalTasks = plans.reduce((s, p) => s + (p.checklist?.length || 0), 0);
    const doneTasks = plans.reduce(
      (s, p) => s + (p.checklist?.filter((c) => c.done).length || 0),
      0
    );
    return {
      total,
      approved,
      totalBudget,
      checklistPct: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
    };
  }, [plans]);

  const filteredPlans = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = plans.filter((p) => {
      const eventType = p.input?.eventType || 'Other';
      const name = (p.input?.name || eventType).toLowerCase();
      const matchesType = typeFilter === 'All' || eventType === typeFilter;
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchesQuery = !q || name.includes(q) || eventType.toLowerCase().includes(q);
      return matchesType && matchesStatus && matchesQuery;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'budget_desc') {
        return (Number(b.input?.budget) || 0) - (Number(a.input?.budget) || 0);
      }
      if (sortBy === 'date_asc') {
        return String(a.input?.date || '').localeCompare(String(b.input?.date || ''));
      }
      if (sortBy === 'progress_desc') {
        const pa = a.checklist?.length ? a.checklist.filter((c) => c.done).length / a.checklist.length : 0;
        const pb = b.checklist?.length ? b.checklist.filter((c) => c.done).length / b.checklist.length : 0;
        return pb - pa;
      }
      return (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0);
    });
  }, [plans, searchQuery, typeFilter, statusFilter, sortBy]);

  const confirmDelete = async () => {
    if (!confirmTarget) return;
    setDeleting(true);
    try {
      await deletePlan(confirmTarget.id);
      setPlanState((prev) => ({
        ...prev,
        list: prev.list.filter((p) => p.id !== confirmTarget.id),
      }));
      toast.success(`Deleted "${confirmTarget.title}".`);
      setConfirmTarget(null);
    } catch (err) {
      toast.error(err?.message || 'Could not delete plan.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell breadcrumb="Workspace / My Plans">
      <div className="flex flex-col gap-gutter-lg">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
          <div>
            <h1 className="font-headline text-headline-lg text-on-surface">My Plans</h1>
            <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
              Track saved event plans, checklist progress, and Devil&apos;s Advocate approvals.
            </p>
          </div>
          <Link
            to="/plan"
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 font-label text-label-lg self-start transition-opacity"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">add</span>
            New plan
          </Link>
        </div>

        {/* Portfolio Metrics Strip */}
        {!loading && plans.length > 0 && (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
              <p className="font-label text-label-md text-on-surface-variant">Total plans</p>
              <p className="font-headline text-headline-md text-on-surface tabular-nums mt-0.5">{portfolio.total}</p>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
              <p className="font-label text-label-md text-on-surface-variant">Fully approved</p>
              <p className="font-headline text-headline-md text-on-success-container tabular-nums mt-0.5">
                {portfolio.approved} / {portfolio.total}
              </p>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
              <p className="font-label text-label-md text-on-surface-variant">Planned budget pool</p>
              <p className="font-mono text-headline-md text-on-surface tabular-nums mt-0.5">
                {formatINR(portfolio.totalBudget)}
              </p>
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md">
              <p className="font-label text-label-md text-on-surface-variant">Overall readiness</p>
              <p className="font-mono text-headline-md text-primary tabular-nums mt-0.5">
                {portfolio.checklistPct}% tasks done
              </p>
            </div>
          </section>
        )}

        {/* Search, Filter & Sort Bar */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-gutter-md">
          <div className="relative flex-1">
            <span
              className="material-symbols-outlined text-outline text-title-md absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="search"
              aria-label="Search saved events"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved events..."
              className="w-full pl-10 rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            <select
              aria-label="Filter by event type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
            >
              <option value="All">All event types</option>
              {EVENT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
            >
              <option value="All">All statuses</option>
              <option value="approved">Approved</option>
              <option value="approved_with_warnings">Approved with Warnings</option>
              <option value="needs_fix">Needs Fix</option>
            </select>

            <select
              aria-label="Sort plans"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
            >
              <option value="newest">Sort: Newest first</option>
              <option value="date_asc">Sort: Soonest event</option>
              <option value="budget_desc">Sort: Highest budget</option>
              <option value="progress_desc">Sort: Checklist %</option>
            </select>
          </div>
        </div>

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : filteredPlans.length === 0 ? (
          <section className="bg-surface-container-lowest border border-dashed border-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
            <svg width="140" height="100" viewBox="0 0 140 100" fill="none" aria-hidden="true">
              <rect x="20" y="16" width="100" height="68" rx="12" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="2" />
              <circle cx="48" cy="44" r="10" fill="#4F46E5" fillOpacity="0.18" />
              <circle cx="70" cy="44" r="10" fill="#14B8A6" fillOpacity="0.22" />
              <circle cx="92" cy="44" r="10" fill="#EA580C" fillOpacity="0.18" />
              <rect x="40" y="64" width="60" height="6" rx="3" fill="#CBD5E1" />
            </svg>
            <div className="max-w-md">
              <h2 className="font-headline text-headline-md text-on-surface">
                {plans.length === 0 ? 'Ready for your next event?' : 'No matching plans found'}
              </h2>
              <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                {plans.length === 0
                  ? 'Start a new brief and let Mastermind, Workhorse, and Devil\'s Advocate assemble a checked plan in under a minute.'
                  : 'Try clearing your search query or switching filters.'}
              </p>
            </div>
            <Link
              to="/plan"
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary-container text-on-primary-container font-label text-label-lg hover:opacity-90"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">auto_awesome</span>
              Create a new event plan
            </Link>
          </section>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
            {filteredPlans.map((plan) => {
              const input = plan.input || {};
              const checklist = Array.isArray(plan.checklist) ? plan.checklist : [];
              const done = checklist.filter((c) => c.done).length;
              const pct = checklist.length > 0 ? Math.round((done / checklist.length) * 100) : 0;
              const typeChip = TYPE_CHIP_STYLES[input.eventType] || TYPE_CHIP_STYLES.Other;
              const title = input.name || input.eventType || 'Untitled Plan';

              return (
                <article
                  key={plan.id}
                  className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow hover:border-primary transition-colors duration-state-change flex flex-col justify-between gap-gutter-md"
                >
                  <Link to={`/plan/${plan.id}`} className="flex flex-col gap-gutter-sm group">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-full ${typeChip}`}>
                        {input.eventType || 'Event'}
                      </span>
                      <StatusBadge status={plan.status} />
                    </div>
                    <h2 className="font-title text-title-md text-on-surface group-hover:text-primary transition-colors">
                      {title}
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                      {formatDate(input.date)} · {formatINR(input.budget)} ·{' '}
                      {Number(input.guests || 0).toLocaleString('en-IN')} guests
                    </p>
                  </Link>

                  <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-label text-label-md text-on-surface-variant">
                          Checklist ({done}/{checklist.length})
                        </span>
                        <span className="font-mono text-mono-md text-on-surface tabular-nums">{pct}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-state-change ${
                            plan.status === 'approved' ? 'bg-approved' : 'bg-primary'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div className="flex items-center gap-gutter-md">
                        <Link
                          to={`/plan/${plan.id}`}
                          className="font-label text-label-md text-primary hover:underline"
                        >
                          Open plan →
                        </Link>
                        <Link
                          to="/plan"
                          state={{ prefill: input }}
                          className="font-label text-label-md text-on-surface-variant hover:text-on-surface"
                        >
                          Clone
                        </Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => setConfirmTarget({ id: plan.id, title })}
                        aria-label={`Delete ${title}`}
                        className="font-label text-label-md text-error hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        title="Delete event plan?"
        message={`"${confirmTarget?.title}" and its entire schedule, budget, checklist, and agent audit log will be permanently deleted.`}
        confirmLabel="Delete plan"
        loading={deleting}
        onCancel={() => setConfirmTarget(null)}
        onConfirm={confirmDelete}
      />
      </div>
    </AppShell>
  );
}
