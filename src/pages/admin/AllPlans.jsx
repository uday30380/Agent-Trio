import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { TableSkeleton } from '../../components/Skeletons.jsx';
import { useToast } from '../../components/Toast.jsx';
import { deletePlan, getAllPlans } from '../../firebase/db.js';
import { AGENT_META, EVENT_TYPES } from '../../utils/constants.js';
import { formatDate, formatINR } from '../../utils/formatters.js';

export default function AllPlans() {
  const toast = useToast();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let mounted = true;
    getAllPlans()
      .then((list) => {
        if (!mounted) return;
        setPlans(list);
        if (list.length > 0) setSelectedPlan(list[0]);
      })
      .catch((err) => {
        if (mounted) toast.error(err?.message || 'Could not load plans.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plans.filter((p) => {
      const name = (p.input?.name || '').toLowerCase();
      const org = (p.userName || p.userId || '').toLowerCase();
      const evType = p.input?.eventType || 'Other';
      const matchesQ = !q || name.includes(q) || org.includes(q) || evType.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'All' || p.status === statusFilter;
      const matchesType = typeFilter === 'All' || evType === typeFilter;
      return matchesQ && matchesStatus && matchesType;
    });
  }, [plans, search, statusFilter, typeFilter]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deletePlan(deleteTarget.id);
      setPlans((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      if (selectedPlan?.id === deleteTarget.id) setSelectedPlan(null);
      toast.success('Plan deleted.');
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err?.message || 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">All Plans</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Inspect generated event plans and audit full agent revision logs.
          </p>
        </div>
        <span className="font-mono text-mono-md bg-surface-container-lowest border border-outline-variant px-gutter-sm py-1 rounded-full text-on-surface-variant self-start tabular-nums">
          {filtered.length} / {plans.length} plans
        </span>
      </header>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-gutter-md">
        <input
          type="search"
          aria-label="Search plan or user"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search plan or user..."
          className="flex-1 rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
        />
        <select
          aria-label="Filter status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
        >
          <option value="All">All statuses</option>
          <option value="approved">Approved</option>
          <option value="approved_with_warnings">Approved with Warnings</option>
          <option value="reviewing">Reviewing</option>
          <option value="needs_fix">Needs Fix</option>
        </select>
        <select
          aria-label="Filter event type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
        >
          <option value="All">All event types</option>
          {EVENT_TYPES.map((t) => (
            <option key={t.id} value={t.id}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
          {/* Data Table */}
          <section className="xl:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-lg card-shadow overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="p-gutter-xl text-center text-on-surface-variant font-body text-body-md">
                No plans match the current filters.
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">All platform event plans</caption>
                <thead className="bg-surface-container-low border-b border-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Plan name</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">User</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Type</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Budget</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Rounds</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Created</th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {filtered.map((plan) => {
                    const isSelected = selectedPlan?.id === plan.id;
                    return (
                      <tr
                        key={plan.id}
                        className={isSelected ? 'bg-primary-container/25' : 'hover:bg-surface-container-low/50'}
                      >
                        <td className="px-gutter-md py-gutter-sm font-label text-label-lg whitespace-nowrap">
                          {plan.input?.name || plan.input?.eventType || 'Untitled'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant whitespace-nowrap">
                          {plan.userName || plan.userId}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-md whitespace-nowrap">
                          {plan.input?.eventType || 'Other'}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums whitespace-nowrap">
                          {formatINR(plan.input?.budget)}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <StatusBadge status={plan.status} />
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                          {plan.revisionRounds || 1}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface-variant whitespace-nowrap">
                          {formatDate(plan.createdAt, { includeYear: false })}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedPlan(plan)}
                            className="text-primary hover:underline font-label text-label-md mr-gutter-sm"
                          >
                            Inspect log
                          </button>
                          <Link
                            to={`/plan/${plan.id}`}
                            className="text-on-surface-variant hover:underline font-label text-label-md mr-gutter-sm"
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(plan)}
                            className="text-error hover:underline font-label text-label-md"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>

          {/* Side Drawer: Agent Log Inspector */}
          <aside className="xl:col-span-4 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
            {selectedPlan ? (
              <>
                <header className="flex items-start justify-between border-b border-outline-variant pb-gutter-sm gap-2">
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-on-surface-variant">Agent Log Inspector</p>
                    <h2 className="font-title text-title-md text-on-surface truncate">
                      {selectedPlan.input?.name || selectedPlan.input?.eventType}
                    </h2>
                    <p className="font-mono text-[12px] text-on-surface-variant mt-0.5 tabular-nums">
                      {Number(selectedPlan.input?.guests || 0).toLocaleString('en-IN')} guests ·{' '}
                      {selectedPlan.risks?.length || 0} risk flag(s)
                    </p>
                  </div>
                  <span className="font-label text-label-md bg-success-container text-on-success-container px-gutter-sm py-gutter-xs rounded-full shrink-0">
                    {selectedPlan.revisionRounds || 1} Round(s)
                  </span>
                </header>

                {Array.isArray(selectedPlan.agentLog) && selectedPlan.agentLog.length > 0 ? (
                  <ol className="flex flex-col gap-gutter-sm max-h-[520px] overflow-y-auto pr-1">
                    {selectedPlan.agentLog.map((entry, idx) => {
                      const meta = AGENT_META[entry.agent] || AGENT_META.mastermind;
                      let tone = meta.softBgClass;
                      let titleColor = 'text-on-surface';
                      if (entry.status === 'rejected') {
                        tone = 'bg-error-container/50';
                        titleColor = 'text-on-error-container';
                      } else if (entry.status === 'approved') {
                        tone = 'bg-success-container/60';
                        titleColor = 'text-on-success-container';
                      }
                      return (
                        <li key={entry.id || idx} className={`p-gutter-sm rounded ${tone}`}>
                          <p className={`font-label text-label-md ${titleColor}`}>
                            {meta.name} · R{entry.round} · {entry.timestamp}
                          </p>
                          <p className="font-body text-body-md text-on-surface mt-0.5">{entry.message}</p>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="font-body text-body-md text-on-surface-variant">
                    No agent log entries stored for this plan.
                  </p>
                )}

                <div className="pt-gutter-sm border-t border-outline-variant flex justify-end">
                  <Link
                    to={`/plan/${selectedPlan.id}`}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Open full plan view →
                  </Link>
                </div>
              </>
            ) : (
              <p className="font-body text-body-md text-on-surface-variant">
                Select a plan from the table to inspect its full Mastermind, Workhorse, and Devil&apos;s Advocate conversation log.
              </p>
            )}
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete user event plan?"
        message={`Permanently delete "${deleteTarget?.input?.name || deleteTarget?.id}" from this workspace?`}
        confirmLabel="Delete plan"
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
