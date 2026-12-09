import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TableSkeleton } from '../../components/Skeletons.jsx';
import { useToast } from '../../components/Toast.jsx';
import { getAllPlans, getIssueStats } from '../../firebase/db.js';
import { EVENT_TYPES } from '../../utils/constants.js';
import { formatDate } from '../../utils/formatters.js';

export default function IssueAnalytics() {
  const toast = useToast();
  const [stats, setStats] = useState([]);
  const [plans, setPlans] = useState([]);
  const [eventFilter, setEventFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    Promise.all([getIssueStats(), getAllPlans()])
      .then(([s, p]) => {
        if (!mounted) return;
        setStats(s);
        setPlans(p);
      })
      .catch((err) => {
        if (mounted) toast.error(err?.message || 'Unable to load issue analytics.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [toast]);

  const filteredStats = useMemo(() => {
    if (eventFilter === 'All') return stats;
    return stats.filter((s) => s.eventType === eventFilter);
  }, [stats, eventFilter]);

  const byCategory = useMemo(() => {
    const map = new Map();
    filteredStats.forEach((s) => {
      map.set(s.category, (map.get(s.category) || 0) + (Number(s.count) || 0));
    });
    return Array.from(map.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);
  }, [filteredStats]);

  const byEventType = useMemo(() => {
    const map = new Map();
    stats.forEach((s) => {
      map.set(s.eventType, (map.get(s.eventType) || 0) + (Number(s.count) || 0));
    });
    return Array.from(map.entries())
      .map(([eventType, catches]) => ({ eventType, catches }))
      .sort((a, b) => b.catches - a.catches);
  }, [stats]);

  const totalCatches = byCategory.reduce((s, x) => s + x.count, 0);
  const filteredPlans = eventFilter === 'All' ? plans : plans.filter((p) => p.input?.eventType === eventFilter);
  const resolvedCount = filteredPlans.filter((p) => p.status === 'approved').length;
  const resolutionRate = filteredPlans.length > 0 ? Math.round((resolvedCount / filteredPlans.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Issue Analytics</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Most frequent problems caught by Devil&apos;s Advocate across event types.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm self-start">
          <select
            aria-label="Filter analytics by event type"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
          >
            <option value="All">All event types</option>
            {EVENT_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-gutter-md bg-surface-container-lowest border border-outline-variant rounded-lg px-gutter-md py-gutter-xs">
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Total catches</p>
              <p className="font-mono text-title-md text-on-surface tabular-nums">{totalCatches}</p>
            </div>
            <div className="h-7 border-l border-outline-variant" />
            <div>
              <p className="font-label text-label-sm text-on-surface-variant">Resolution rate</p>
              <p className="font-mono text-title-md text-on-success-container tabular-nums">{resolutionRate}%</p>
            </div>
          </div>
        </div>
      </header>

      {/* Charts Row */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">Catches by Issue Category</h2>
          {byCategory.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-on-surface-variant font-body text-body-md">
              No issue categories logged for this filter yet.
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {byCategory.slice(0, 6).map((row, idx) => {
                const maxVal = byCategory[0]?.count || 1;
                const widthPct = Math.max(8, Math.round((row.count / maxVal) * 100));
                const barColors = ['bg-risk', 'bg-warning', 'bg-agent-advocate', 'bg-primary', 'bg-secondary'];
                return (
                  <div key={row.category}>
                    <div className="flex justify-between font-label text-label-md mb-gutter-xs">
                      <span className="text-on-surface">{row.category}</span>
                      <span className="font-mono tabular-nums text-on-surface-variant">
                        {row.count} catch{row.count === 1 ? '' : 'es'}
                      </span>
                    </div>
                    <div className="w-full h-3 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </article>

        <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">Issues Caught by Event Type</h2>
          {byEventType.length === 0 ? (
            <div className="h-52 flex items-center justify-center text-on-surface-variant font-body text-body-md">
              Generate plans to compare catches by event type.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byEventType}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="eventType" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="catches" fill="#14B8A6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>
      </section>

      {/* Detailed Issue Table */}
      {loading ? (
        <TableSkeleton rows={4} />
      ) : (
        <section className="bg-surface-container-lowest border border-outline-variant rounded-lg card-shadow overflow-x-auto">
          {filteredStats.length === 0 ? (
            <div className="p-gutter-xl text-center font-body text-body-md text-on-surface-variant">
              No issue statistics collected for this selection yet.
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">Devil&apos;s Advocate flagged issue analytics by event type</caption>
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Issue Category</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">Event Type</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Count</th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {filteredStats.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-container-low/50">
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface">
                      {row.category}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">
                      {row.eventType}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                      {row.count}
                    </td>
                    <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md text-on-surface-variant">
                      {formatDate(row.updatedAt, { includeYear: false })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </div>
  );
}
