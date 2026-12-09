import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import AppShell from '../components/AppShell.jsx';
import StoryScene3D from '../components/StoryScene3D.jsx';
import { useAgentConfig } from '../context/AgentConfigContext.jsx';
import {
  DEFAULT_TEMPLATES,
  EVENT_BUDGET_THRESHOLDS,
  EVENT_TYPES,
  VENUE_TYPES,
} from '../utils/constants.js';
import {
  formatDuration,
  formatINR,
  formatTime12h,
  getDurationMinutes,
  parseTimeToMinutes,
  shiftIsoDate,
  toLocalIsoDate,
} from '../utils/formatters.js';

function getTodayIsoDate() {
  return toLocalIsoDate(new Date());
}

function offsetFutureDate(days) {
  return shiftIsoDate(getTodayIsoDate(), days);
}

const SAMPLE_PRESETS = [
  {
    id: 'fest',
    label: 'TechNova College Fest',
    meta: '₹80,000 · 300 guests',
    values: {
      eventType: 'College Fest',
      name: 'TechNova College Fest',
      date: offsetFutureDate(21),
      budget: 80000,
      guests: 300,
      venueType: 'Hybrid',
      startTime: '08:30',
      endTime: '19:30',
      requirements: 'Vegetarian catering only, dual projector setup in Main Auditorium, 4 QR check-in desks.',
    },
  },
  {
    id: 'workshop',
    label: 'AI Design Sprint Workshop',
    meta: '₹18,500 · 45 guests',
    values: {
      eventType: 'Workshop',
      name: 'AI Design Sprint Workshop',
      date: offsetFutureDate(14),
      budget: 18500,
      guests: 45,
      venueType: 'Indoor',
      startTime: '10:00',
      endTime: '16:00',
      requirements: 'High-speed Wi-Fi for 45 laptops, power strips on every table, afternoon coffee & snacks.',
    },
  },
  {
    id: 'birthday',
    label: "Riya's 21st Rooftop Dinner",
    meta: '₹25,000 · 35 guests',
    values: {
      eventType: 'Birthday Party',
      name: "Riya's 21st Rooftop Dinner",
      date: offsetFutureDate(18),
      budget: 25000,
      guests: 35,
      venueType: 'Outdoor',
      startTime: '18:30',
      endTime: '22:30',
      requirements: 'Eggless chocolate cake, acoustic speaker setup, fairy lights & indoor rain backup.',
    },
  },
  {
    id: 'corporate',
    label: 'SaaS Founders Meetup',
    meta: '₹1,20,000 · 120 guests',
    values: {
      eventType: 'Corporate Meetup',
      name: 'SaaS Founders Meetup',
      date: offsetFutureDate(28),
      budget: 120000,
      guests: 120,
      venueType: 'Indoor',
      startTime: '14:00',
      endTime: '19:00',
      requirements: '2 lapel mics, live Q&A, printed badges, vegan & gluten-free snack labels.',
    },
  },
];

export default function PlanEvent() {
  const navigate = useNavigate();
  const location = useLocation();
  const { templates, agentConfig } = useAgentConfig();

  const prefill = location.state?.prefill;
  const [form, setForm] = useState(() => ({
    eventType: prefill?.eventType || 'College Fest',
    name: prefill?.name || 'TechNova College Fest',
    date: prefill?.date && prefill.date > getTodayIsoDate() ? prefill.date : offsetFutureDate(21),
    budget: prefill?.budget || 80000,
    guests: prefill?.guests || 300,
    venueType: prefill?.venueType || 'Hybrid',
    startTime: prefill?.startTime || '08:30',
    endTime: prefill?.endTime || '19:30',
    requirements:
      prefill?.requirements ??
      'Vegetarian catering only, dual projector setup in Main Auditorium, 4 QR check-in desks.',
  }));

  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const activeTemplate = useMemo(
    () => templates?.[form.eventType] || DEFAULT_TEMPLATES[form.eventType] || DEFAULT_TEMPLATES['College Fest'],
    [templates, form.eventType]
  );

  // Real-time field validation matching both UI rules & Firestore Rules
  const errors = useMemo(() => {
    const next = {};
    const today = getTodayIsoDate();

    if (!form.name.trim()) {
      next.name = 'Event name is required.';
    } else if (form.name.trim().length > 160) {
      next.name = 'Event name must be 160 characters or fewer.';
    }

    if (!form.date) {
      next.date = 'Select an event date.';
    } else if (form.date <= today) {
      next.date = 'Event date must be strictly in the future.';
    }

    const budgetNum = Number(form.budget);
    if (!Number.isFinite(budgetNum) || budgetNum <= 0) {
      next.budget = 'Budget must be greater than ₹0.';
    } else if (budgetNum > 1000000000) {
      next.budget = 'Budget exceeds maximum supported limit.';
    }

    const guestsNum = Number(form.guests);
    if (!Number.isFinite(guestsNum) || !Number.isInteger(guestsNum) || guestsNum < 1) {
      next.guests = 'Guest count must be a whole number >= 1.';
    } else if (guestsNum > 1000000) {
      next.guests = 'Guest count exceeds 1,000,000 limit.';
    }

    const startMin = parseTimeToMinutes(form.startTime);
    const endMin = parseTimeToMinutes(form.endTime);
    if (startMin === null) next.startTime = 'Enter a valid start time.';
    if (endMin === null) next.endTime = 'Enter a valid end time.';
    if (startMin !== null && endMin !== null && endMin <= startMin) {
      next.endTime = 'End time must be after start time.';
    }

    if (form.requirements.length > 2000) {
      next.requirements = 'Special requirements must be 2,000 characters or fewer.';
    }

    return next;
  }, [form]);

  const showErr = (field) => (submitted || touched[field]) && errors[field];

  const costPerGuest = useMemo(() => {
    const b = Math.max(0, Number(form.budget) || 0);
    const g = Math.max(1, Number(form.guests) || 1);
    return Math.round(b / g);
  }, [form.budget, form.guests]);

  const durationMins = useMemo(
    () => getDurationMinutes(form.startTime, form.endTime),
    [form.startTime, form.endTime]
  );

  const budgetHint = useMemo(() => {
    const thresholds = EVENT_BUDGET_THRESHOLDS[form.eventType] || EVENT_BUDGET_THRESHOLDS.Other;
    if (costPerGuest < thresholds.minPerGuest) {
      return {
        tone: 'bg-error-container text-on-error-container',
        icon: 'error',
        text: `Low for ${form.eventType} (typical min ${formatINR(thresholds.minPerGuest)}/guest)`,
      };
    }
    if (costPerGuest < thresholds.tightPerGuest) {
      return {
        tone: 'bg-warning-container text-on-warning-container',
        icon: 'warning',
        text: `Tight for ${form.eventType.toLowerCase()}`,
      };
    }
    return {
      tone: 'bg-success-container text-on-success-container',
      icon: 'check_circle',
      text: 'Healthy per-guest budget',
    };
  }, [costPerGuest, form.eventType]);

  const preflightPreview = useMemo(() => {
    const b = Math.max(0, Number(form.budget) || 0);
    return Object.entries(activeTemplate?.budgetSplit || {}).map(([category, pct]) => ({
      category,
      pct,
      amount: Math.round((b * Number(pct || 0)) / 100),
    }));
  }, [activeTemplate, form.budget]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length > 0) return;

    const cleanInput = {
      eventType: form.eventType,
      name: form.name.trim(),
      date: form.date,
      budget: Math.round(Number(form.budget)),
      guests: Math.round(Number(form.guests)),
      venueType: form.venueType,
      startTime: form.startTime,
      endTime: form.endTime,
      requirements: form.requirements.trim(),
    };

    navigate('/workspace', { state: { eventInput: cleanInput } });
  };

  return (
    <AppShell
      breadcrumb="Workspace / Plan New Event"
      rightSlot={
        <span className="font-mono text-label-md bg-surface-container-low border border-outline-variant px-gutter-sm py-1 rounded-full text-on-surface-variant">
          Policy: {(agentConfig?.strictness || 'balanced').toUpperCase()} · Max {agentConfig?.maxRounds || 3}R
        </span>
      }
    >
      <div className="flex flex-col gap-gutter-lg">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">
            Tell us about your event
          </h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Give the trio your constraints and watch the 3D venue twin and pre-flight estimator update live.
          </p>
        </div>

        {/* Quick-Start Event Presets */}
        <section aria-label="Quick event presets" className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-on-surface-variant mr-1">Quick presets:</span>
          {SAMPLE_PRESETS.map((preset) => {
            const active = form.name === preset.values.name && Number(form.budget) === preset.values.budget;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setForm({ ...preset.values });
                  setTouched({});
                  setSubmitted(false);
                }}
                className={`inline-flex items-center gap-1.5 px-gutter-sm py-1.5 rounded-full border font-label text-label-md transition-colors ${
                  active
                    ? 'border-primary bg-primary-container text-on-primary-container'
                    : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span>{preset.label}</span>
                <span className="font-mono text-[11px] opacity-80">({preset.meta})</span>
              </button>
            );
          })}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="event-type" className="font-label text-label-md text-on-surface">
                  Event type
                </label>
                <select
                  id="event-type"
                  value={form.eventType}
                  onChange={(e) => setForm((f) => ({ ...f, eventType: e.target.value }))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                >
                  {EVENT_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.emoji} {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="event-name" className="font-label text-label-md text-on-surface">
                  Event name
                </label>
                <input
                  id="event-name"
                  type="text"
                  maxLength={160}
                  value={form.name}
                  onBlur={() => setTouched((t) => ({ ...t, name: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. TechNova College Fest"
                  aria-invalid={Boolean(showErr('name'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                />
                {showErr('name') && <p className="font-label text-label-md text-error">{showErr('name')}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="event-date" className="font-label text-label-md text-on-surface">
                  Date
                </label>
                <input
                  id="event-date"
                  type="date"
                  min={getTodayIsoDate()}
                  value={form.date}
                  onBlur={() => setTouched((t) => ({ ...t, date: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  aria-invalid={Boolean(showErr('date'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                />
                {showErr('date') && <p className="font-label text-label-md text-error">{showErr('date')}</p>}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="event-budget" className="font-label text-label-md text-on-surface">
                  Total budget (₹)
                </label>
                <input
                  id="event-budget"
                  type="number"
                  min="1"
                  step="500"
                  value={form.budget}
                  onBlur={() => setTouched((t) => ({ ...t, budget: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))}
                  aria-invalid={Boolean(showErr('budget'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-mono text-mono-md tabular-nums focus:border-primary focus:ring-primary"
                />
                {showErr('budget') ? (
                  <p className="font-label text-label-md text-error">{showErr('budget')}</p>
                ) : (
                  <span className="font-label text-label-md text-on-surface-variant">
                    Hard ceiling including buffer
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="event-guests" className="font-label text-label-md text-on-surface">
                  Number of guests
                </label>
                <input
                  id="event-guests"
                  type="number"
                  min="1"
                  step="1"
                  value={form.guests}
                  onBlur={() => setTouched((t) => ({ ...t, guests: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, guests: e.target.value }))}
                  aria-invalid={Boolean(showErr('guests'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-mono text-mono-md tabular-nums focus:border-primary focus:ring-primary"
                />
                {showErr('guests') && <p className="font-label text-label-md text-error">{showErr('guests')}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface">Venue type</span>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  {VENUE_TYPES.map((vt) => {
                    const active = form.venueType === vt;
                    return (
                      <label
                        key={vt}
                        className={`flex items-center justify-center px-gutter-sm py-gutter-sm rounded border font-label text-label-md cursor-pointer transition-colors duration-state-change ${
                          active
                            ? 'border-primary bg-primary-container text-on-primary-container'
                            : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                        }`}
                      >
                        <input
                          type="radio"
                          name="venue-type"
                          value={vt}
                          checked={active}
                          onChange={() => setForm((f) => ({ ...f, venueType: vt }))}
                          className="sr-only"
                        />
                        <span>{vt}</span>
                      </label>
                    );
                  })}
                </div>
                {form.venueType !== 'Indoor' && (
                  <span className="font-label text-label-sm text-on-warning-container">
                    Devil&apos;s Advocate will audit weather/canopy backup
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="start-time" className="font-label text-label-md text-on-surface">
                  Start time
                </label>
                <input
                  id="start-time"
                  type="time"
                  value={form.startTime}
                  onBlur={() => setTouched((t) => ({ ...t, startTime: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                  aria-invalid={Boolean(showErr('startTime'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-mono text-mono-md focus:border-primary focus:ring-primary"
                />
                {showErr('startTime') && <p className="font-label text-label-md text-error">{showErr('startTime')}</p>}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="end-time" className="font-label text-label-md text-on-surface">
                  End time
                </label>
                <input
                  id="end-time"
                  type="time"
                  value={form.endTime}
                  onBlur={() => setTouched((t) => ({ ...t, endTime: true }))}
                  onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                  aria-invalid={Boolean(showErr('endTime'))}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-mono text-mono-md focus:border-primary focus:ring-primary"
                />
                {showErr('endTime') ? (
                  <p className="font-label text-label-md text-error">{showErr('endTime')}</p>
                ) : (
                  durationMins && (
                    <span className="font-mono text-label-sm text-on-surface-variant tabular-nums">
                      Duration: {formatDuration(durationMins)} (template: {activeTemplate.typicalDurationHours}h)
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="special-reqs" className="font-label text-label-md text-on-surface">
                  Special requirements (optional)
                </label>
                <span className="font-mono text-label-sm text-outline tabular-nums">
                  {form.requirements.length} / 2000
                </span>
              </div>
              <textarea
                id="special-reqs"
                rows={3}
                maxLength={2000}
                value={form.requirements}
                onChange={(e) => setForm((f) => ({ ...f, requirements: e.target.value }))}
                placeholder="e.g. vegetarian only, projector needed, quiet room for judges"
                className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
              />
              {showErr('requirements') && (
                <p className="font-label text-label-md text-error">{showErr('requirements')}</p>
              )}
            </div>

            <div className="pt-gutter-sm border-t border-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <p className="font-body text-body-md text-on-surface-variant">
                Every constraint above is checked deterministically after generation.
              </p>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 font-label text-label-lg transition-opacity duration-state-change shrink-0"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">auto_awesome</span>
                <span>Assemble the agents</span>
              </button>
            </div>
          </form>

          {/* Right Live 3D Venue Twin + Pre-Flight Estimator Card */}
          <div className="lg:col-span-4 flex flex-col gap-gutter-md sticky top-6">
            <StoryScene3D
              storyPhase="building"
              venueType={form.venueType}
              guests={Number(form.guests) || 10}
              eventName={form.name || form.eventType}
              heightClass="h-52"
              showCaption={false}
            />

            <aside className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-on-surface">Pre-Flight Estimator</h2>
              <span className="font-label text-label-md bg-agent-workhorse-container text-on-agent-workhorse-container px-gutter-sm py-gutter-xs rounded-full">
                Workhorse
              </span>
            </header>

            <div className="p-gutter-md rounded-md bg-surface-container-low flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-on-surface-variant">Estimated cost per guest</span>
              <p className="font-headline text-headline-lg text-on-surface tabular-nums">
                {formatINR(costPerGuest)} / guest
              </p>
              <span
                role="status"
                className={`inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-full font-label text-label-md mt-gutter-xs ${budgetHint.tone}`}
              >
                <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                  {budgetHint.icon}
                </span>
                {budgetHint.text}
              </span>
            </div>

            <dl className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-outline-variant">
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Event</dt>
                <dd className="font-label text-label-md text-on-surface truncate">
                  {form.name || 'Untitled Event'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Window</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {formatTime12h(form.startTime)} – {formatTime12h(form.endTime)}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <dt className="font-body text-body-md text-on-surface-variant">Guests / Budget</dt>
                <dd className="font-mono text-mono-md text-on-surface tabular-nums">
                  {Number(form.guests || 0).toLocaleString('en-IN')} · {formatINR(form.budget)}
                </dd>
              </div>
            </dl>

            {/* Template Baseline Breakdown */}
            <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-xs">
              <p className="font-label text-label-md text-on-surface-variant">
                {form.eventType} Template Baseline
              </p>
              <ul className="flex flex-col gap-1.5">
                {preflightPreview.map((row) => (
                  <li key={row.category} className="flex items-center justify-between text-xs">
                    <span className="text-on-surface-variant truncate">{row.category} ({row.pct}%)</span>
                    <span className="font-mono text-on-surface tabular-nums">{formatINR(row.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="font-body text-xs text-on-surface-variant pt-gutter-xs border-t border-outline-variant">
              Devil&apos;s Advocate checks budget cap, time overlaps, guest count catering match, and 5–10% buffer reserve.
            </p>
            </aside>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
