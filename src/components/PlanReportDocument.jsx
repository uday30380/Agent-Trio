import { forwardRef } from 'react';
import { formatDate, formatINR, formatTime12h } from '../utils/formatters.js';

/**
 * Offscreen + print-ready full multi-section plan dossier rendered for jsPDF + html2canvas
 * exports and browser print sheets.
 */
const PlanReportDocument = forwardRef(function PlanReportDocument(
  { input = {}, status, rounds, schedule = [], budget = [], checklist = [], risks = [], totalAllocated = 0, doneChecklist = 0 },
  ref
) {
  return (
    <div className="fixed -left-[9999px] top-0 w-[820px] print:static print:w-full print:block">
      <div ref={ref} className="bg-white text-on-surface p-8 flex flex-col gap-6 font-body">
        <div className="border-b-2 border-primary pb-4 flex justify-between items-start">
          <div>
            <p className="font-mono text-xs text-primary uppercase tracking-wider">Agent Trio · Verified Event Plan</p>
            <h2 className="font-headline text-2xl font-bold mt-1">{input.name || input.eventType}</h2>
            <p className="text-sm text-on-surface-variant mt-1">
              {formatDate(input.date)} · {formatTime12h(input.startTime)} – {formatTime12h(input.endTime)} ·{' '}
              {Number(input.guests || 0).toLocaleString('en-IN')} guests · {input.venueType} · Budget {formatINR(input.budget)}
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container text-xs font-semibold">
            {status === 'approved' ? `Approved (${rounds} rounds)` : `Approved w/ Warnings (${rounds} rounds)`}
          </span>
        </div>

        <div>
          <h3 className="font-headline text-lg font-semibold mb-2">1. Schedule</h3>
          <table className="w-full text-left border-collapse border border-outline-variant text-sm">
            <caption className="sr-only">Printable event run-of-show schedule</caption>
            <thead className="bg-surface-container-low">
              <tr>
                <th scope="col" className="p-2 border-b border-outline-variant">Time</th>
                <th scope="col" className="p-2 border-b border-outline-variant">Activity</th>
                <th scope="col" className="p-2 border-b border-outline-variant">Owner</th>
                <th scope="col" className="p-2 border-b border-outline-variant">Notes</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map((s, i) => (
                <tr key={i} className="border-b border-outline-variant">
                  <td className="p-2 font-mono whitespace-nowrap">{formatTime12h(s.start)} – {formatTime12h(s.end)}</td>
                  <td className="p-2 font-medium">{s.activity}</td>
                  <td className="p-2">{s.owner}</td>
                  <td className="p-2 text-on-surface-variant">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="font-headline text-lg font-semibold mb-2">
            2. Budget Split ({formatINR(totalAllocated)} / {formatINR(input.budget)})
          </h3>
          <table className="w-full text-left border-collapse border border-outline-variant text-sm">
            <caption className="sr-only">Printable budget category breakdown</caption>
            <thead className="bg-surface-container-low">
              <tr>
                <th scope="col" className="p-2 border-b border-outline-variant">Category</th>
                <th scope="col" className="p-2 border-b border-outline-variant text-right">%</th>
                <th scope="col" className="p-2 border-b border-outline-variant text-right">Amount</th>
                <th scope="col" className="p-2 border-b border-outline-variant">Notes</th>
              </tr>
            </thead>
            <tbody>
              {budget.map((b, i) => (
                <tr key={i} className="border-b border-outline-variant">
                  <td className="p-2 font-medium">{b.category}</td>
                  <td className="p-2 font-mono text-right">{b.percentage}%</td>
                  <td className="p-2 font-mono text-right">{formatINR(b.amount)}</td>
                  <td className="p-2 text-on-surface-variant">{b.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h3 className="font-headline text-lg font-semibold mb-2">
            3. Checklist ({doneChecklist}/{checklist.length} done)
          </h3>
          <ul className="space-y-1 text-sm">
            {checklist.map((c, i) => (
              <li key={i}>
                [{c.done ? 'x' : ' '}] <strong>[{(c.phase || 'before').toUpperCase()}]</strong> {c.task} ({c.priority} · Due {formatDate(c.dueDate, { includeYear: false })})
              </li>
            ))}
          </ul>
        </div>

        {risks.length > 0 && (
          <div>
            <h3 className="font-headline text-lg font-semibold mb-2">4. Devil&apos;s Advocate Risk Report</h3>
            <ul className="space-y-1 text-sm">
              {risks.map((r, i) => (
                <li key={i}>
                  <strong>[{r.resolved ? 'RESOLVED' : 'OPEN'} · {r.category}]</strong> {r.description}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
});

export default PlanReportDocument;
