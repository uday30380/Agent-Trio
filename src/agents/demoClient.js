import { formatINR, shiftIsoDate } from '../utils/formatters.js';

/**
 * Transparent local deterministic simulation client used ONLY when the user explicitly clicks
 * "Run Demo Preview" in AgentWorkspace (or during offline demonstrations).
 * Deliberately flags a Round-1 budget overrun so Devil's Advocate remediation can be observed.
 *
 * @param {object} eventInput
 * @param {object} template
 * @returns {(req: { prompt: string }) => Promise<{ data: object }>}
 */
export function createDemoPreviewClient(eventInput, template) {
  let budgetCalls = 0;

  return async ({ prompt }) => {
    await new Promise((r) => setTimeout(r, 350));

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
            { task: `Confirm ${eventInput.venueType} venue permission & security clearance`, phase: 'before', priority: 'High', dueDate: shiftIsoDate(eventInput.date, -5) },
            { task: `Finalize food & catering menu for ${eventInput.guests} guests`, phase: 'before', priority: 'High', dueDate: shiftIsoDate(eventInput.date, -4) },
            { task: 'Book silent generator backup, AV adapters & cake/materials', phase: 'before', priority: 'Med', dueDate: shiftIsoDate(eventInput.date, -2) },
            { task: 'Run morning AV soundcheck, registration & first-aid station setup', phase: 'day', priority: 'High', dueDate: eventInput.date },
            { task: 'Settle final vendor invoices & archive feedback', phase: 'after', priority: 'Low', dueDate: shiftIsoDate(eventInput.date, 2) },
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
            'Keep 5% contingency reserve liquid until post-event vendor settlement.',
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
