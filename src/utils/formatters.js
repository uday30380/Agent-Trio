/**
 * Formatting helpers for INR currency (Indian digit grouping), dates, times, and status badges.
 */

/**
 * Format a Date instance to local calendar ISO "YYYY-MM-DD" without UTC off-by-one shifts.
 * @param {Date} [date]
 * @returns {string}
 */
export function toLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Shift an ISO "YYYY-MM-DD" date by deltaDays in local calendar time.
 * @param {string} isoDate
 * @param {number} deltaDays
 * @returns {string}
 */
export function shiftIsoDate(isoDate, deltaDays) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const base = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date();
  base.setDate(base.getDate() + deltaDays);
  return toLocalIsoDate(base);
}

/**
 * Format a numeric amount in Indian Rupees using en-IN digit grouping (e.g., ₹80,000).
 * @param {number|string} amount
 * @returns {string}
 */
export function formatINR(amount) {
  const num = Number(amount);
  if (!Number.isFinite(num)) return '₹0';
  return '₹' + Math.round(num).toLocaleString('en-IN');
}

/**
 * Format an ISO date string (YYYY-MM-DD) or Date object into a concise readable string like "15 Feb 2026" or "15 Feb".
 * @param {string|Date|{toDate?: Function}} input
 * @param {{ includeYear?: boolean }} [options]
 * @returns {string}
 */
export function formatDate(input, { includeYear = true } = {}) {
  if (!input) return 'TBD';
  let date;
  if (typeof input?.toDate === 'function') {
    date = input.toDate();
  } else if (input instanceof Date) {
    date = input;
  } else if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    const [y, m, d] = input.split('-').map(Number);
    date = new Date(y, m - 1, d);
  } else {
    date = new Date(input);
  }
  if (Number.isNaN(date.getTime())) return String(input);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

/**
 * Convert 24-hour "HH:MM" into "hh:mm AM/PM" for UI display.
 * Accepts strings already in AM/PM format and normalizes cleanly.
 * @param {string} timeStr
 * @returns {string}
 */
export function formatTime12h(timeStr) {
  if (!timeStr) return '';
  const trimmed = String(timeStr).trim();
  if (/am|pm/i.test(trimmed)) return trimmed.toUpperCase();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return trimmed;
  let hours = Number(match[1]);
  const mins = match[2];
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mins} ${period}`;
}

/**
 * Parse a time string ("08:30", "08:30 AM", "19:30", "7:30 PM") to minutes from midnight.
 * Returns null if invalid.
 * @param {string} timeStr
 * @returns {number|null}
 */
export function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const s = timeStr.trim();
  const ampmMatch = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (ampmMatch) {
    let h = Number(ampmMatch[1]);
    const m = Number(ampmMatch[2]);
    const period = ampmMatch[3].toUpperCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    if (period === 'AM' && h === 12) h = 0;
    if (period === 'PM' && h !== 12) h += 12;
    return h * 60 + m;
  }
  const h24Match = s.match(/^(\d{1,2}):(\d{2})$/);
  if (h24Match) {
    const h = Number(h24Match[1]);
    const m = Number(h24Match[2]);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
  }
  return null;
}

/**
 * Compute duration in minutes between two time strings.
 * @param {string} start
 * @param {string} end
 * @returns {number|null}
 */
export function getDurationMinutes(start, end) {
  const s = parseTimeToMinutes(start);
  const e = parseTimeToMinutes(end);
  if (s === null || e === null || e <= s) return null;
  return e - s;
}

/**
 * Format duration minutes nicely (e.g., "1h 15m" or "75 mins").
 * @param {number|null} minutes
 * @returns {string}
 */
export function formatDuration(minutes) {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h 00m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

/**
 * Map internal plan status to Stitch design system status badge props.
 * Status labels in Design System: Draft, Reviewing, Approved, Needs Fix.
 */
export function getStatusBadgeMeta(status) {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved',
        icon: 'check_circle',
        className: 'bg-success-container text-on-success-container',
        dotColor: 'bg-approved',
      };
    case 'approved_with_warnings':
      return {
        label: 'Needs Fix',
        fullLabel: 'Approved with Warnings',
        icon: 'warning',
        className: 'bg-warning-container text-on-warning-container',
        dotColor: 'bg-warning',
      };
    case 'needs_fix':
      return {
        label: 'Needs Fix',
        icon: 'warning',
        className: 'bg-warning-container text-on-warning-container',
        dotColor: 'bg-warning',
      };
    case 'reviewing':
      return {
        label: 'Reviewing',
        icon: null,
        className: 'bg-primary-container text-on-primary-container',
        dotColor: 'bg-primary',
      };
    default:
      return {
        label: 'Draft',
        icon: null,
        className: 'bg-surface-container-low text-on-surface-variant',
        dotColor: 'bg-outline',
      };
  }
}

/**
 * Get initials from a display name or email.
 */
export function getInitials(nameOrEmail) {
  if (!nameOrEmail) return 'AT';
  const cleaned = String(nameOrEmail).trim();
  if (cleaned.includes('@') && !cleaned.includes(' ')) {
    return cleaned.slice(0, 2).toUpperCase();
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Build shareable plain-text summary for clipboard copy.
 */
export function formatPlanShareText(plan) {
  if (!plan) return '';
  const { input = {}, schedule = [], budget = [], checklist = [], risks = [], status } = plan;
  const totalAllocated = budget.reduce((acc, item) => acc + (Number(item.amount) || 0), 0);
  const lines = [
    `Agent Trio — ${input.name || input.eventType || 'Event Plan'}`,
    `Status: ${status === 'approved' ? 'Approved' : status === 'approved_with_warnings' ? 'Approved with Warnings' : status || 'Draft'}`,
    `Date: ${formatDate(input.date)} (${formatTime12h(input.startTime)} – ${formatTime12h(input.endTime)})`,
    `Guests: ${Number(input.guests || 0).toLocaleString('en-IN')} | Venue: ${input.venueType || 'TBD'} | Budget: ${formatINR(input.budget)} (Allocated: ${formatINR(totalAllocated)})`,
    '',
    '--- SCHEDULE ---',
    ...schedule.map((s) => `• ${formatTime12h(s.start)} – ${formatTime12h(s.end)}: ${s.activity} (${s.owner})`),
    '',
    '--- BUDGET SPLIT ---',
    ...budget.map((b) => `• ${b.category}: ${formatINR(b.amount)} (${b.percentage}%) — ${b.notes || ''}`),
    '',
    '--- CHECKLIST ---',
    ...checklist.map((c) => `[${c.done ? 'x' : ' '}] [${c.phase?.toUpperCase() || 'BEFORE'} | ${c.priority || 'Med'} | Due ${formatDate(c.dueDate, { includeYear: false })}] ${c.task}`),
  ];

  if (risks.length > 0) {
    lines.push('', '--- DEVIL\'S ADVOCATE RISK REPORT ---');
    risks.forEach((r) => {
      lines.push(`• [${(r.severity || 'medium').toUpperCase()} | ${r.resolved ? 'Resolved' : 'Open'}] ${r.category}: ${r.description}`);
    });
  }
  return lines.join('\n');
}
