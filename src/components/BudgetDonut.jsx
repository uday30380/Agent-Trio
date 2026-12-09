import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BUDGET_CHART_COLORS } from '../utils/constants.js';
import { formatINR } from '../utils/formatters.js';

function CustomTooltip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-md px-3 py-2 shadow-md">
      <p className="font-label text-label-md text-on-surface">{item.category}</p>
      <p className="font-mono text-mono-md text-primary tabular-nums">
        {formatINR(item.amount)} ({item.percentage}%)
      </p>
    </div>
  );
}

export default function BudgetDonut({ budget = [], totalBudget = 0, guests = 1 }) {
  const safeBudget = Array.isArray(budget) ? budget : [];
  const totalAllocated = safeBudget.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const stated = Number(totalBudget) || totalAllocated;
  const remaining = stated - totalAllocated;
  const guestCount = Math.max(1, Number(guests) || 1);
  const utilizationPct = stated > 0 ? Math.min(100, Math.round((totalAllocated / stated) * 100)) : 0;

  const bufferAmount = safeBudget
    .filter((row) => /buffer|contingenc|reserve/i.test(row.category || ''))
    .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);

  const chartData = safeBudget.map((row, idx) => ({
    ...row,
    value: Math.max(0, Number(row.amount) || 0),
    fill: BUDGET_CHART_COLORS[idx % BUDGET_CHART_COLORS.length],
  }));

  if (safeBudget.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
        <p className="font-body text-body-md text-on-surface-variant">No budget rows available yet.</p>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-lg print-break-inside-avoid">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md">
        <div>
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">
              Budget Allocation ({formatINR(stated)})
            </h2>
            <span className="font-label text-label-md bg-agent-workhorse-container text-on-agent-workhorse-container px-gutter-sm py-gutter-xs rounded-full">
              Workhorse · {safeBudget.length} categories
            </span>
          </div>
          <p className="font-mono text-mono-md text-on-surface-variant mt-1 tabular-nums">
            Per guest: {formatINR(Math.round(totalAllocated / guestCount))} · Buffer reserve:{' '}
            {formatINR(bufferAmount)} ({stated > 0 ? Math.round((bufferAmount / stated) * 100) : 0}%)
          </p>
        </div>

        <div className="min-w-[190px]">
          <div className="flex justify-between font-label text-label-md mb-1">
            <span className="text-on-surface-variant">Cap utilization</span>
            <span className="font-mono tabular-nums text-on-surface">
              {stated > 0 ? Math.round((totalAllocated / stated) * 100) : 0}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
            <div
              className={`h-full rounded-full ${remaining < 0 ? 'bg-error' : 'bg-approved'}`}
              style={{ width: `${utilizationPct}%` }}
            />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-center">
        {/* Donut Chart + Legend */}
        <div className="lg:col-span-4 flex flex-col items-center gap-gutter-md">
          <div className="relative w-48 h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={chartData}
                  dataKey="value"
                  nameKey="category"
                  innerRadius={56}
                  outerRadius={82}
                  paddingAngle={2}
                  stroke="none"
                >
                  {chartData.map((entry, idx) => (
                    <Cell key={`cell-${entry.category}-${idx}`} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip content={<CustomTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-label text-label-md text-on-surface-variant">Allocated</span>
              <span className="font-headline text-headline-md text-on-surface tabular-nums">
                {formatINR(totalAllocated)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-xs w-full">
            {chartData.map((entry, idx) => (
              <div key={`legend-${entry.category}-${idx}`} className="flex items-center gap-gutter-xs min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: entry.fill }}
                  aria-hidden="true"
                />
                <span className="font-label text-label-md text-on-surface-variant truncate">
                  {entry.category} {entry.percentage}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Budget Breakdown Table */}
        <div className="lg:col-span-8 overflow-x-auto">
          <div className="border border-outline-variant rounded-md overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Category
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">
                    %
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">
                    Amount
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant text-right">
                    / Guest
                  </th>
                  <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
                    Notes
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {chartData.map((row, idx) => {
                  const isBuffer = /buffer|contingenc|reserve/i.test(row.category || '');
                  const perGuest = Math.round((Number(row.amount) || 0) / guestCount);
                  return (
                    <tr
                      key={`${row.category}-${idx}`}
                      className={
                        isBuffer
                          ? 'bg-success-container/40 font-semibold'
                          : 'hover:bg-surface-container-low transition-colors duration-state-change'
                      }
                    >
                      <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface whitespace-nowrap">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: row.fill }}
                            aria-hidden="true"
                          />
                          {row.category}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums">
                        {row.percentage}%
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums ${
                          isBuffer ? 'text-on-success-container' : 'text-on-surface'
                        }`}
                      >
                        {formatINR(row.amount)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums text-on-surface-variant">
                        {formatINR(perGuest)}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm font-body text-body-md ${
                          isBuffer ? 'text-on-success-container' : 'text-on-surface-variant'
                        }`}
                      >
                        {row.notes || '—'}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-surface-container-low/70 border-t border-outline-variant">
                  <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface">
                    Remaining Margin
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums text-on-surface-variant">
                    {stated > 0 ? `${Math.round((remaining / stated) * 100)}%` : '0%'}
                  </td>
                  <td
                    className={`px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums font-semibold ${
                      remaining < 0 ? 'text-error' : 'text-on-success-container'
                    }`}
                  >
                    {formatINR(remaining)}
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right font-mono text-mono-md tabular-nums text-on-surface-variant">
                    {formatINR(Math.round(remaining / guestCount))}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-md text-on-surface-variant">
                    {remaining < 0
                      ? 'Over stated ceiling — regenerate or trim expenses'
                      : remaining === 0
                      ? 'Exact 100% ceiling allocation'
                      : 'Unspent headroom below stated ceiling'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
