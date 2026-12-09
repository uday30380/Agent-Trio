import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StatusBadge } from '../../components/StatusBadge.jsx';
import { TableSkeleton } from '../../components/Skeletons.jsx';
import { useAgentConfig } from '../../context/AgentConfigContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { getAllPlans, getAllUsers, getIssueStats } from '../../firebase/db.js';
import { formatDate, formatINR } from '../../utils/formatters.js';

export default function Dashboard() {
  const { seedDefaults, agentConfig } = useAgentConfig();
  const toast = useToast();

  const [plans, setPlans] = useState([]);
  const [users, setUsers] = useState([]);
  const [issueStats, setIssueStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [p, u, s] = await Promise.all([getAllPlans(), getAllUsers(), getIssueStats()]);
      setPlans(p);
      setUsers(u);
      setIssueStats(s);
    } catch (err) {
      toast.error(err?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    let active = true;
    Promise.all([getAllPlans(), getAllUsers(), getIssueStats()])
      .then(([p, u, s]) => {
        if (!active) return;
        setPlans(p);
        setUsers(u);
        setIssueStats(s);
      })
      .catch((err) => {
        if (active) toast.error(err?.message || 'Unable to load dashboard metrics.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const metrics = useMemo(() => {
    const totalPlans = plans.length;
    const totalUsers = users.length;
    const avgRounds =
      totalPlans > 0
        ? (plans.reduce((s, p) => s + (Number(p.revisionRounds) || 1), 0) / totalPlans).toFixed(1)
        : '0.0';
    const approvedCount = plans.filter((p) => p.status === 'approved').length;
    const warningCount = plans.filter((p) => p.status === 'approved_with_warnings').length;
    const approvalRate = totalPlans > 0 ? `${Math.round((approvedCount / totalPlans) * 100)}%` : '0%';
    return { totalPlans, totalUsers, avgRounds, approvalRate, warningCount };
  }, [plans, users]);

  const plansPerDay = useMemo(() => {
    const map = new Map();
    [...plans]
      .sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0))
      .forEach((p) => {
        const label = formatDate(p.createdAt || new Date(), { includeYear: false });
        map.set(label, (map.get(label) || 0) + 1);
      });
    const entries = Array.from(map.entries()).map(([day, count]) => ({ day, plans: count }));
    return entries.length > 0 ? entries.slice(-7) : [{ day: 'Today', plans: 0 }];
  }, [plans]);

  const topIssues = useMemo(() => {
    const byCat = new Map();
    issueStats.forEach((stat) => {
      byCat.set(stat.category, (byCat.get(stat.category) || 0) + (Number(stat.count) || 0));
    });
    return Array.from(byCat.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [issueStats]);

  const handleSeedDefaults = async () => {
    setSeeding(true);
    try {
      const res = await seedDefaults();
      toast.success(`Seeded ${res.templatesSeeded.length} templates and default agent config.`);
    } catch (err) {
      toast.error(err?.message || 'Failed to seed defaults.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Admin Dashboard</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Platform-wide event volume, revision loops, and Devil&apos;s Advocate catch rates.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm self-start">
          <button
            type="button"
            disabled={loading}
            onClick={loadData}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">refresh</span>
            <span>Refresh</span>
          </button>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDefaults}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary shadow-sm font-label text-label-lg hover:opacity-95 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">database</span>
            <span>{seeding ? 'Seeding…' : 'Seed defaults'}</span>
          </button>
        </div>
      </header>

      {/* 4 Stat Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter-md">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
          <p className="font-label text-label-md text-on-surface-variant">Total plans</p>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-gutter-xs">
            {loading ? '—' : metrics.totalPlans.toLocaleString('en-IN')}
          </p>
          <p className="font-label text-label-md text-on-success-container mt-gutter-xs">
            {metrics.warningCount} saved with warnings
          </p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
          <p className="font-label text-label-md text-on-surface-variant">Registered users</p>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-gutter-xs">
            {loading ? '—' : metrics.totalUsers.toLocaleString('en-IN')}
          </p>
          <p className="font-label text-label-md text-on-primary-container mt-gutter-xs">
            {users.filter((u) => u.role === 'admin').length} admin(s) active
          </p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
          <p className="font-label text-label-md text-on-surface-variant">Avg revision rounds</p>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-gutter-xs">
            {loading ? '—' : metrics.avgRounds}
          </p>
          <p className="font-label text-label-md text-on-surface-variant mt-gutter-xs">
            Max cap: {agentConfig?.maxRounds || 3} rounds
          </p>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow">
          <p className="font-label text-label-md text-on-surface-variant">Approval rate</p>
          <p className="font-headline text-headline-lg text-on-surface tabular-nums mt-gutter-xs">
            {loading ? '—' : metrics.approvalRate}
          </p>
          <p className="font-label text-label-md text-on-success-container mt-gutter-xs">
            Audited by Devil&apos;s Advocate
          </p>
        </article>
      </section>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">Plans generated per day</h2>
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={plansPerDay}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="plans"
                  stroke="#4F46E5"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#4F46E5' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-on-surface">
              Top issues caught by Devil&apos;s Advocate
            </h2>
            <Link to="/admin/analytics" className="font-label text-label-md text-primary hover:underline">
              Details →
            </Link>
          </div>
          {topIssues.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-center text-on-surface-variant font-body text-body-md">
              No flagged issues recorded yet. Generate an event plan to populate analytics.
            </div>
          ) : (
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topIssues} layout="vertical" margin={{ left: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis dataKey="category" type="category" width={130} tick={{ fontSize: 12, fill: '#0F172A' }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#EA580C" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      {/* Recent Activity Table */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md overflow-x-auto">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-on-surface">Recent Activity</h2>
          <Link to="/admin/plans" className="font-label text-label-md text-primary hover:underline">
            View all plans →
          </Link>
        </div>

        {loading ? (
          <TableSkeleton rows={4} />
        ) : plans.length === 0 ? (
          <p className="font-body text-body-md text-on-surface-variant py-4">
            No event plans created yet.
          </p>
        ) : (
          <table className="w-full text-left border-collapse">
            <caption className="sr-only">Recent event plans activity</caption>
            <thead className="bg-surface-container-low border-b border-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Event</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Organiser</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Budget</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Rounds</th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {plans.slice(0, 8).map((p) => (
                <tr key={p.id} className="hover:bg-surface-container-low/60">
                  <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface">
                    <Link to={`/plan/${p.id}`} className="hover:text-primary font-medium">
                      {p.input?.name || p.input?.eventType || 'Untitled'}
                    </Link>
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">
                    {p.userName || p.userId}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                    {formatINR(p.input?.budget)}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                    {p.revisionRounds || 1}
                  </td>
                  <td className="px-gutter-md py-gutter-sm">
                    <StatusBadge status={p.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
