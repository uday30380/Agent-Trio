import { useMemo, useState } from 'react';
import {
  formatDate,
  formatDuration,
  formatTime12h,
  getDurationMinutes,
  parseTimeToMinutes,
} from '../utils/formatters.js';

export default function Timeline({ schedule = [], eventDate, startTime, endTime }) {
  const [ownerFilter, setOwnerFilter] = useState('All');

  const owners = useMemo(() => {
    const set = new Set();
    (schedule || []).forEach((s) => {
      if (s?.owner) set.add(s.owner);
    });
    return ['All', ...Array.from(set)];
  }, [schedule]);

  const sorted = useMemo(() => {
    if (!Array.isArray(schedule)) return [];
    return [...schedule].sort(
      (a, b) => (parseTimeToMinutes(a.start) ?? 0) - (parseTimeToMinutes(b.start) ?? 0)
    );
  }, [schedule]);

  const visible = useMemo(() => {
    if (ownerFilter === 'All') return sorted;
    return sorted.filter((s) => s.owner === ownerFilter);
  }, [sorted, ownerFilter]);

  const totalScheduledMins = useMemo(() => {
    return sorted.reduce((acc, slot) => acc + (getDurationMinutes(slot.start, slot.end) || 0), 0);
  }, [sorted]);

  const windowMins = useMemo(() => getDurationMinutes(startTime, endTime), [startTime, endTime]);

  if (!Array.isArray(schedule) || schedule.length === 0) {
    return (
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl text-center">
        <p className="font-body text-body-md text-on-surface-variant">
          No schedule blocks available for this plan yet.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow print-break-inside-avoid flex flex-col gap-gutter-md">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md">
        <div>
          <div className="flex items-center gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-on-surface">
              {eventDate ? `${formatDate(eventDate, { includeYear: false })} Run-of-Show` : 'Event Timeline'}
            </h2>
            <span className="font-label text-label-md bg-agent-mastermind-container text-on-agent-mastermind-container px-gutter-sm py-gutter-xs rounded-full">
              Mastermind · {sorted.length} blocks
            </span>
          </div>
          <p className="font-mono text-mono-md text-on-surface-variant mt-1 tabular-nums">
            Scheduled: {formatDuration(totalScheduledMins)}
            {windowMins ? ` inside ${formatDuration(windowMins)} event window` : ''}
          </p>
        </div>

        {owners.length > 2 && (
          <div className="flex items-center gap-2 no-print">
            <label htmlFor="timeline-owner-filter" className="font-label text-label-md text-on-surface-variant">
              Owner:
            </label>
            <select
              id="timeline-owner-filter"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md py-1.5 focus:border-primary focus:ring-primary"
            >
              {owners.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      <ol className="flex flex-col gap-gutter-sm border-l-2 border-outline-variant pl-gutter-md ml-gutter-sm">
        {visible.map((slot, index) => {
          const duration = getDurationMinutes(slot.start, slot.end);
          const prevSlot = index > 0 ? visible[index - 1] : null;
          const prevEnd = prevSlot ? parseTimeToMinutes(prevSlot.end) : null;
          const currStart = parseTimeToMinutes(slot.start);
          const gapMins = prevEnd !== null && currStart !== null ? currStart - prevEnd : 0;
          const isMastermindLead = index % 2 === 1;

          return (
            <li key={`${slot.start}-${slot.activity}-${index}`} className="flex flex-col gap-gutter-xs">
              {gapMins > 0 && ownerFilter === 'All' && (
                <div className="flex items-center gap-2 py-1 pl-2 text-on-surface-variant">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary" aria-hidden="true" />
                  <span className="font-mono text-[12px] text-on-agent-workhorse-container bg-agent-workhorse-container/60 px-2 py-0.5 rounded-full tabular-nums">
                    {gapMins}m transition / reset buffer
                  </span>
                </div>
              )}

              <div className="p-gutter-md rounded-md bg-surface-container-low border border-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-mono text-mono-md text-primary tabular-nums font-medium">
                      {formatTime12h(slot.start)} – {formatTime12h(slot.end)}
                    </span>
                    <span className="font-label text-label-sm bg-surface-container-lowest border border-outline-variant px-2 py-0.5 rounded-full text-on-surface-variant">
                      {slot.owner || 'Coordinator'}
                    </span>
                  </div>
                  <p className="font-title text-title-md text-on-surface mt-gutter-xs">
                    {slot.activity}
                  </p>
                  {slot.notes && (
                    <p className="font-body text-body-md text-on-surface-variant mt-0.5">
                      {slot.notes}
                    </p>
                  )}
                </div>

                {duration && (
                  <span
                    className={`font-mono text-label-md px-gutter-sm py-gutter-xs rounded-full self-start sm:self-center shrink-0 tabular-nums ${
                      isMastermindLead
                        ? 'bg-agent-mastermind-container text-on-agent-mastermind-container'
                        : 'bg-agent-workhorse-container text-on-agent-workhorse-container'
                    }`}
                  >
                    {duration} mins
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
