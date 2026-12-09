import { parseTimeToMinutes } from '../utils/formatters.js';

/**
 * Deterministic plan validation thresholds by event type (INR per guest).
 */
export const PLAUSIBLE_PER_GUEST_RANGES = {
  'College Fest': { min: 80, max: 5000 },
  Workshop: { min: 100, max: 8000 },
  'Birthday Party': { min: 150, max: 12000 },
  Wedding: { min: 400, max: 50000 },
  'Corporate Meetup': { min: 200, max: 15000 },
  Other: { min: 50, max: 25000 },
};

/**
 * Essential checklist requirement groups per event type.
 * Each group has a label and regex patterns; at least one checklist task must match.
 */
export const ESSENTIAL_CHECKLIST_GROUPS = {
  'College Fest': [
    {
      label: 'food / catering',
      pattern: /\b(food|catering|lunch|meal|snacks|refreshment|water)\b/i,
      fix: 'Add a checklist task confirming food/catering and drinking water arrangements.',
    },
    {
      label: 'permissions / venue clearance',
      pattern: /\b(permit|permission|clearance|approval|noc|security|auditorium)\b/i,
      fix: 'Add a checklist task to obtain campus/venue permissions and security clearance.',
    },
  ],
  Workshop: [
    {
      label: 'AV / Wi-Fi setup',
      pattern: /\b(av|projector|mic|microphone|wifi|wi-fi|internet|hdmi|screen)\b/i,
      fix: 'Add a checklist task to test AV, projector adapters, and Wi-Fi capacity.',
    },
    {
      label: 'materials / room readiness',
      pattern: /\b(kit|handout|print|badge|room|venue|power|extension|seating)\b/i,
      fix: 'Add a checklist task for room setup, power strips, or printed workshop materials.',
    },
  ],
  'Birthday Party': [
    {
      label: 'venue confirmation',
      pattern: /\b(venue|hall|rooftop|room|location|deposit|booking|reservation)\b/i,
      fix: 'Add a checklist task confirming the party venue booking and deposit.',
    },
    {
      label: 'cake / food',
      pattern: /\b(cake|food|catering|dinner|lunch|snacks|menu)\b/i,
      fix: 'Add a checklist task to confirm food catering and birthday cake order.',
    },
  ],
  Wedding: [
    {
      label: 'venue / mandap confirmation',
      pattern: /\b(venue|mandap|banquet|hall|lawn|booking)\b/i,
      fix: 'Add a checklist task locking the wedding venue/mandap booking.',
    },
    {
      label: 'catering / feast',
      pattern: /\b(catering|food|feast|menu|dinner|lunch)\b/i,
      fix: 'Add a checklist task finalizing wedding catering menus and guest headcount.',
    },
  ],
  'Corporate Meetup': [
    {
      label: 'venue & AV check',
      pattern: /\b(venue|conference|hall|av|projector|mic|microphone)\b/i,
      fix: 'Add a checklist task confirming conference venue and AV testing.',
    },
    {
      label: 'registration / refreshments',
      pattern: /\b(registration|badge|check-in|coffee|snacks|refreshment|catering|lunch)\b/i,
      fix: 'Add a checklist task for attendee registration badges or networking refreshments.',
    },
  ],
  Other: [
    {
      label: 'venue confirmation',
      pattern: /\b(venue|hall|room|space|location|booking)\b/i,
      fix: 'Add a checklist task confirming the event venue or space.',
    },
  ],
};

function makeIssue({ severity = 'high', category, description, suggestedFix, affectedStep }) {
  return {
    severity,
    category,
    description,
    suggestedFix,
    affectedStep,
    source: 'deterministic',
  };
}

/**
 * Validate budget totals, positive amounts, and 2% variance tolerance.
 */
export function validateBudget(budget, statedBudget) {
  const issues = [];
  const cap = Number(statedBudget);

  if (!Number.isFinite(cap) || cap <= 0) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Overspending',
        description: 'Stated event budget must be greater than ₹0.',
        suggestedFix: 'Set a valid positive event budget.',
        affectedStep: 'step-budget',
      })
    );
    return issues;
  }

  if (!Array.isArray(budget) || budget.length === 0) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Overspending',
        description: 'Budget split is empty; no cost categories were generated.',
        suggestedFix: 'Generate a full category breakdown totaling the stated budget.',
        affectedStep: 'step-budget',
      })
    );
    return issues;
  }

  let total = 0;
  for (const row of budget) {
    const amount = Number(row?.amount);
    const label = row?.category || 'Unnamed category';
    if (!Number.isFinite(amount) || amount <= 0) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Invalid Budget Line',
          description: `Budget item "${label}" has a zero or negative amount (${row?.amount}).`,
          suggestedFix: `Assign a positive INR amount to "${label}" or remove the empty line.`,
          affectedStep: 'step-budget',
        })
      );
    } else {
      total += amount;
    }
  }

  if (total > cap) {
    const excess = Math.round(total - cap);
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Overspending',
        description: `Budget total ₹${Math.round(total).toLocaleString('en-IN')} exceeds stated limit ₹${Math.round(cap).toLocaleString('en-IN')} by ₹${excess.toLocaleString('en-IN')}.`,
        suggestedFix: `Reduce flexible categories (such as Decor or Promo) by ₹${excess.toLocaleString('en-IN')} so the total is <= ₹${Math.round(cap).toLocaleString('en-IN')}.`,
        affectedStep: 'step-budget',
      })
    );
  } else if (total < cap * 0.98) {
    const gap = Math.round(cap - total);
    issues.push(
      makeIssue({
        severity: 'medium',
        category: 'Budget Under-allocation',
        description: `Allocated total ₹${Math.round(total).toLocaleString('en-IN')} is more than 2% below stated budget ₹${Math.round(cap).toLocaleString('en-IN')} (₹${gap.toLocaleString('en-IN')} unallocated).`,
        suggestedFix: `Allocate the remaining ₹${gap.toLocaleString('en-IN')} across Contingency Buffer or priority categories so total spend lands within 2% of ₹${Math.round(cap).toLocaleString('en-IN')}.`,
        affectedStep: 'step-budget',
      })
    );
  }

  return issues;
}

/**
 * Validate schedule slots: valid times, non-overlapping, and strictly within startTime..endTime.
 */
export function validateSchedule(schedule, eventStartTime, eventEndTime) {
  const issues = [];
  if (!Array.isArray(schedule) || schedule.length === 0) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Schedule Missing',
        description: 'No schedule time blocks were generated for this event.',
        suggestedFix: 'Create an ordered run-of-show fitting inside the event start and end times.',
        affectedStep: 'step-schedule',
      })
    );
    return issues;
  }

  const windowStart = parseTimeToMinutes(eventStartTime);
  const windowEnd = parseTimeToMinutes(eventEndTime);

  const parsedSlots = [];

  for (const slot of schedule) {
    const s = parseTimeToMinutes(slot?.start);
    const e = parseTimeToMinutes(slot?.end);
    const name = slot?.activity || 'Unnamed activity';

    if (s === null || e === null || e <= s) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Clashing Timings',
          description: `Schedule block "${name}" has an invalid or inverted time range (${slot?.start} – ${slot?.end}).`,
          suggestedFix: `Provide valid HH:MM start and end times where end is after start for "${name}".`,
          affectedStep: 'step-schedule',
        })
      );
      continue;
    }

    if (windowStart !== null && s < windowStart) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Schedule Out of Bounds',
          description: `"${name}" starts at ${slot.start}, before the event start time (${eventStartTime}).`,
          suggestedFix: `Move "${name}" to start at or after ${eventStartTime}.`,
          affectedStep: 'step-schedule',
        })
      );
    }

    if (windowEnd !== null && e > windowEnd) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Schedule Out of Bounds',
          description: `"${name}" ends at ${slot.end}, after the event end time (${eventEndTime}).`,
          suggestedFix: `Trim or shift "${name}" so it finishes by ${eventEndTime}.`,
          affectedStep: 'step-schedule',
        })
      );
    }

    parsedSlots.push({ ...slot, startMin: s, endMin: e });
  }

  parsedSlots.sort((a, b) => a.startMin - b.startMin);

  for (let i = 1; i < parsedSlots.length; i += 1) {
    const prev = parsedSlots[i - 1];
    const curr = parsedSlots[i];
    if (curr.startMin < prev.endMin) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Clashing Timings',
          description: `Time clash: "${prev.activity}" (${prev.start}–${prev.end}) overlaps with "${curr.activity}" (${curr.start}–${curr.end}).`,
          suggestedFix: `Adjust "${curr.activity}" to start at or after ${prev.end} with a transition buffer.`,
          affectedStep: 'step-schedule',
        })
      );
    }
  }

  return issues;
}

/**
 * Validate whether cost per guest is plausible for the selected event type.
 */
export function validateCostPerGuest(budget, statedBudget, guests, eventType) {
  const issues = [];
  const guestCount = Number(guests);
  if (!Number.isFinite(guestCount) || guestCount <= 0) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Guest Count Error',
        description: 'Guest count must be at least 1.',
        suggestedFix: 'Set a valid positive guest count.',
        affectedStep: 'step-budget',
      })
    );
    return issues;
  }

  const totalAllocated = Array.isArray(budget)
    ? budget.reduce((acc, row) => acc + (Number(row?.amount) > 0 ? Number(row.amount) : 0), 0)
    : 0;
  const referenceTotal = totalAllocated > 0 ? totalAllocated : Number(statedBudget) || 0;
  const perGuest = referenceTotal / guestCount;

  const range = PLAUSIBLE_PER_GUEST_RANGES[eventType] || PLAUSIBLE_PER_GUEST_RANGES.Other;

  if (perGuest < range.min) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Implausible Per-Guest Cost',
        description: `Budget averages only ₹${Math.round(perGuest).toLocaleString('en-IN')}/guest for ${guestCount} guests, below the plausible minimum (₹${range.min}/guest) for a ${eventType}.`,
        suggestedFix: `Increase the budget, trim paid extras in favor of core essentials, or confirm sponsored/in-kind venue & food support.`,
        affectedStep: 'step-budget',
      })
    );
  } else if (perGuest > range.max) {
    issues.push(
      makeIssue({
        severity: 'medium',
        category: 'Implausible Per-Guest Cost',
        description: `Cost per guest (₹${Math.round(perGuest).toLocaleString('en-IN')}/guest) looks unusually high for a ${eventType} (${guestCount} guests).`,
        suggestedFix: `Verify whether high-ticket vendor items or contingency reserve match the intended scale for ${guestCount} guests.`,
        affectedStep: 'step-budget',
      })
    );
  }

  return issues;
}

/**
 * Validate that catering/food notes and quantities align with the expected guest count.
 */
export function validateGuestCateringMatch(budget, checklist, guests) {
  const issues = [];
  const expectedGuests = Number(guests);
  if (!Number.isFinite(expectedGuests) || expectedGuests <= 0) return issues;

  const cateringPattern = /\b(food|catering|lunch|dinner|meal|snacks|refreshment|feast|breakfast|plates?)\b/i;
  const budgetRows = Array.isArray(budget) ? budget : [];
  const cateringRows = budgetRows.filter(
    (row) => cateringPattern.test(row?.category || '') || cateringPattern.test(row?.notes || '')
  );

  // Extract explicit guest/plate counts mentioned inside catering notes (e.g., "200 guests", "150 plates", "× 250", "250 pax")
  const countRegex = /(?:[×x*]\s*(\d{1,6}))|(\d{1,6})\s*(?:guests?|plates?|pax|attendees?|people|persons?|meals?)/gi;

  for (const row of cateringRows) {
    const text = `${row.category || ''} ${row.notes || ''}`;
    let match;
    while ((match = countRegex.exec(text)) !== null) {
      const mentioned = Number(match[1] || match[2]);
      if (Number.isFinite(mentioned) && mentioned > 0 && mentioned !== expectedGuests) {
        issues.push(
          makeIssue({
            severity: 'high',
            category: 'Guest Count Mismatch',
            description: `Catering line "${row.category}" assumes ${mentioned} guests/plates ("${row.notes}"), which conflicts with the stated ${expectedGuests} guests.`,
            suggestedFix: `Recalculate "${row.category}" for exactly ${expectedGuests} guests.`,
            affectedStep: 'step-budget',
          })
        );
      }
    }
  }

  // Check checklist items that mention catering counts as well
  const checklistItems = Array.isArray(checklist) ? checklist : [];
  for (const item of checklistItems) {
    const task = item?.task || '';
    if (!cateringPattern.test(task)) continue;
    let match;
    countRegex.lastIndex = 0;
    while ((match = countRegex.exec(task)) !== null) {
      const mentioned = Number(match[1] || match[2]);
      if (Number.isFinite(mentioned) && mentioned > 0 && mentioned !== expectedGuests) {
        issues.push(
          makeIssue({
            severity: 'medium',
            category: 'Guest Count Mismatch',
            description: `Checklist catering item "${task}" references ${mentioned} instead of ${expectedGuests} guests.`,
            suggestedFix: `Update the checklist item to specify ${expectedGuests} guests.`,
            affectedStep: 'step-checklist',
          })
        );
      }
    }
  }

  return issues;
}

/**
 * Validate checklist completeness for the event type and ensure "before" due dates precede eventDate.
 */
export function validateChecklist(checklist, eventType, eventDate) {
  const issues = [];
  if (!Array.isArray(checklist) || checklist.length === 0) {
    issues.push(
      makeIssue({
        severity: 'high',
        category: 'Missing Item',
        description: 'Checklist is empty; no preparation or day-of tasks were created.',
        suggestedFix: 'Generate phased (before, day, after) checklist tasks with due dates.',
        affectedStep: 'step-checklist',
      })
    );
    return issues;
  }

  const allTaskText = checklist.map((c) => c?.task || '').join(' \n ');
  const essentials = ESSENTIAL_CHECKLIST_GROUPS[eventType] || ESSENTIAL_CHECKLIST_GROUPS.Other;

  for (const req of essentials) {
    if (!req.pattern.test(allTaskText)) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Missing Item',
          description: `Checklist for ${eventType} is missing an essential task for ${req.label}.`,
          suggestedFix: req.fix,
          affectedStep: 'step-checklist',
        })
      );
    }
  }

  const eventDateNormalized = typeof eventDate === 'string' ? eventDate.trim() : '';
  const isEventDateIso = /^\d{4}-\d{2}-\d{2}$/.test(eventDateNormalized);

  for (const item of checklist) {
    const due = typeof item?.dueDate === 'string' ? item.dueDate.trim() : '';
    const phase = (item?.phase || 'before').toLowerCase();

    if (!due) {
      issues.push(
        makeIssue({
          severity: 'medium',
          category: 'Checklist Due Date',
          description: `Checklist task "${item?.task || 'Untitled'}" is missing a due date.`,
          suggestedFix: 'Assign an ISO YYYY-MM-DD due date prior to the event for preparation tasks.',
          affectedStep: 'step-checklist',
        })
      );
      continue;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) {
      issues.push(
        makeIssue({
          severity: 'medium',
          category: 'Checklist Due Date',
          description: `Checklist task "${item?.task}" has invalid dueDate "${due}" (expected YYYY-MM-DD).`,
          suggestedFix: 'Format all checklist due dates as YYYY-MM-DD.',
          affectedStep: 'step-checklist',
        })
      );
      continue;
    }

    if (isEventDateIso && phase === 'before' && due >= eventDateNormalized) {
      issues.push(
        makeIssue({
          severity: 'high',
          category: 'Checklist Due Date',
          description: `Pre-event task "${item.task}" has dueDate ${due}, which is not before the event date (${eventDateNormalized}).`,
          suggestedFix: `Move the due date for "${item.task}" to at least 1–3 days before ${eventDateNormalized}.`,
          affectedStep: 'step-checklist',
        })
      );
    }
  }

  return issues;
}

/**
 * Run all deterministic validators over a combined Workhorse plan draft.
 * @param {{ schedule: Array, budget: Array, checklist: Array }} draft
 * @param {{ eventType: string, date: string, budget: number, guests: number, startTime: string, endTime: string }} input
 * @returns {{ valid: boolean, issues: Array }}
 */
export function validatePlanDraft(draft, input) {
  const issues = [
    ...validateBudget(draft?.budget, input?.budget),
    ...validateSchedule(draft?.schedule, input?.startTime, input?.endTime),
    ...validateCostPerGuest(draft?.budget, input?.budget, input?.guests, input?.eventType),
    ...validateGuestCateringMatch(draft?.budget, draft?.checklist, input?.guests),
    ...validateChecklist(draft?.checklist, input?.eventType, input?.date),
  ];

  return {
    valid: issues.length === 0,
    issues,
  };
}

/**
 * Categorize audit issues into the three core event-planning problem pillars:
 * 1) Overspending, 2) Clashing Timings, 3) Forgotten Items / Safety.
 */
export function summarizeProblemPillars(issues = []) {
  const counts = {
    overspending: { open: 0, resolved: 0 },
    clashingTimings: { open: 0, resolved: 0 },
    forgottenItems: { open: 0, resolved: 0 },
  };

  for (const issue of Array.isArray(issues) ? issues : []) {
    const text = `${issue?.category || ''} ${issue?.description || ''} ${issue?.affectedStep || ''}`.toLowerCase();
    let bucket = 'forgottenItems';
    if (/overspend|budget|cost|amount|per-guest|buffer/.test(text)) {
      bucket = 'overspending';
    } else if (/clash|timing|schedule|overlap|bounds|slot|soundcheck/.test(text)) {
      bucket = 'clashingTimings';
    }
    if (issue?.resolved) {
      counts[bucket].resolved += 1;
    } else {
      counts[bucket].open += 1;
    }
  }

  return counts;
}
