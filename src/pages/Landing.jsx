import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navbar, { BrandLogo } from '../components/Navbar.jsx';
import { ScrollReveal3D, TiltCard } from '../components/Motion3D.jsx';
import StoryScene3D from '../components/Scene3D.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const STORY_CHAPTERS = [
  { key: 'planning', label: '1. Mastermind', role: 'Blueprint' },
  { key: 'building', label: '2. Workhorse', role: 'Build Ops' },
  { key: 'reviewing', label: "3. Devil's Advocate", role: 'Risk Scan' },
  { key: 'fixing', label: '4. Remediation', role: 'Targeted Fix' },
  { key: 'approved', label: '5. Verified', role: 'Ready' },
];

const HERO_AGENT_PILLS = [
  {
    phase: 'planning',
    name: 'Mastermind',
    desc: 'Breaks brief into ordered steps',
    dotClass: 'bg-agent-mastermind',
    activeRing: 'border-agent-mastermind ring-2 ring-agent-mastermind/15',
  },
  {
    phase: 'building',
    name: 'Workhorse',
    desc: 'Builds schedule, INR budget & checklist',
    dotClass: 'bg-agent-workhorse',
    activeRing: 'border-agent-workhorse ring-2 ring-agent-workhorse/15',
  },
  {
    phase: 'reviewing',
    name: "Devil's Advocate",
    desc: 'Audits risks & returns fixes',
    dotClass: 'bg-agent-advocate',
    activeRing: 'border-agent-advocate ring-2 ring-agent-advocate/15',
  },
];

export default function Landing() {
  const { isAuthenticated } = useAuth();
  const [storyPhase, setStoryPhase] = useState('reviewing');
  const [previewVenue, setPreviewVenue] = useState('Hybrid');
  const [previewRound, setPreviewRound] = useState(1);

  return (
    <div className="min-h-screen flex flex-col bg-surface overflow-x-clip">
      <Navbar />

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Hero Section: Architectural Blueprint Canvas + Interactive Story 3D Viewport */}
        <section className="blueprint-grid border-b border-outline-variant relative">
          {/* Subtle architectural registration crosshairs on large screens */}
          <span
            aria-hidden="true"
            className="hidden xl:block absolute top-6 left-8 font-mono text-xs text-outline/45 select-none"
          >
            +
          </span>
          <span
            aria-hidden="true"
            className="hidden xl:block absolute bottom-6 right-8 font-mono text-xs text-outline/45 select-none"
          >
            +
          </span>

          <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-section">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
              {/* Left Editorial Panel & Interactive Agent Role Stack */}
              <div className="lg:col-span-5 flex flex-col items-start gap-gutter-md">
                <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant shadow-sm font-mono text-[11px] tracking-wider text-on-surface-variant uppercase">
                  EVENT OPS · PROMPTWARS × SYNTAX SQUAD
                </span>

                <div className="flex flex-col gap-gutter-xs">
                  <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-on-surface">
                    Agent Trio
                  </h1>
                  <p className="font-headline text-headline-md text-on-surface">
                    Three AI agents. One plan you can actually trust.
                  </p>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    A single AI drafts fast, but misses overspending, clashing timings, and forgotten items.
                    Click any role card to inspect how the trio designs and stress-tests your venue live.
                  </p>
                </div>

                {/* Stacked Agent Role Cards (synced with 3D Venue Twin) */}
                <div className="w-full flex flex-col gap-2.5" role="group" aria-label="Agent roles">
                  {HERO_AGENT_PILLS.map((agent) => {
                    const isSelected = storyPhase === agent.phase;
                    return (
                      <button
                        key={agent.phase}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setStoryPhase(agent.phase)}
                        className={`w-full text-left bg-surface-container-lowest border rounded-lg px-gutter-md py-3 card-shadow flex items-center justify-between gap-gutter-sm transition-all duration-150 hover:border-primary/60 ${
                          isSelected ? agent.activeRing : 'border-outline-variant'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className={`w-3 h-3 rounded-full ${agent.dotClass} mt-1.5 shrink-0`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="font-title text-title-md text-on-surface leading-tight">
                              {agent.name}
                            </p>
                            <p className="font-body text-body-md text-on-surface-variant mt-0.5 truncate">
                              {agent.desc}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-[11px] text-outline shrink-0">
                          {isSelected ? 'Inspecting' : 'View →'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm pt-1">
                  <Link
                    to={isAuthenticated ? '/plan' : '/login'}
                    state={!isAuthenticated ? { from: { pathname: '/plan' } } : undefined}
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 transition-opacity duration-state-change font-label text-label-lg"
                  >
                    <span>Plan my event</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                  <a
                    href="#single-vs-trio"
                    className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low transition-colors duration-state-change font-label text-label-lg"
                  >
                    Single AI vs. Trio
                  </a>
                </div>
              </div>

              {/* Right Framed 3D Architectural Diorama + Chapter Stepper */}
              <div className="lg:col-span-7 flex flex-col gap-gutter-sm">
                <div className="p-2 sm:p-2.5 rounded-xl bg-surface-container-lowest/80 border border-outline-variant card-shadow backdrop-blur-sm">
                  <StoryScene3D
                    storyPhase={storyPhase}
                    venueType={previewVenue}
                    guests={300}
                    eventName="TechNova College Fest · 3D Twin"
                    heightClass="h-[340px] sm:h-[400px]"
                    showBudgetOverlay
                  />
                </div>

                {/* Story Chapter Stepper + Venue Switcher */}
                <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-sm card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="3D Story chapters">
                    {STORY_CHAPTERS.map((ch) => {
                      const active = storyPhase === ch.key;
                      return (
                        <button
                          key={ch.key}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => setStoryPhase(ch.key)}
                          className={`px-2.5 py-1 rounded font-label text-label-md transition-colors ${
                            active
                              ? 'bg-primary text-on-primary shadow-sm'
                              : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          {ch.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1 self-end sm:self-center">
                    {['Indoor', 'Hybrid'].map((vt) => (
                      <button
                        key={vt}
                        type="button"
                        onClick={() => setPreviewVenue(vt)}
                        className={`px-2 py-1 rounded font-mono text-[11px] border ${
                          previewVenue === vt
                            ? 'border-primary bg-primary-container text-on-primary-container'
                            : 'border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                        }`}
                      >
                        {vt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Single AI vs Agent Trio + Interactive Round Audit Replay */}
        <section id="single-vs-trio" className="bg-surface-container-low border-y border-outline-variant py-gutter-xl">
          <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg flex flex-col gap-gutter-lg">
            <ScrollReveal3D>
              <div className="text-center max-w-2xl mx-auto">
                <h2 className="font-headline text-headline-lg text-on-surface">
                  Why a single AI isn&apos;t enough
                </h2>
                <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                  A single AI drafts fast, but skips verification. Agent Trio forces every plan through code rules and adversarial review.
                </p>
              </div>
            </ScrollReveal3D>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
              <ScrollReveal3D delayMs={40} className="lg:col-span-5">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg h-full flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-label-md bg-surface-container text-on-surface-variant px-gutter-sm py-gutter-xs rounded-full">
                        Single-Prompt AI
                      </span>
                      <span className="font-mono text-label-md text-error">Unverified Draft</span>
                    </div>
                    <h3 className="font-headline text-headline-md text-on-surface">
                      Fast draft, hidden event-day failures
                    </h3>
                    <ul className="space-y-2.5 font-body text-body-md text-on-surface-variant">
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">close</span>
                        Budget line items add up to ₹86,000 against an ₹80,000 ceiling.
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">close</span>
                        Back-to-back sessions overlap or omit soundcheck transitions.
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-error text-title-md shrink-0" aria-hidden="true">close</span>
                        Forgets auditorium permits, vegetarian labels, or backup generator power.
                      </li>
                    </ul>
                  </div>
                </article>
              </ScrollReveal3D>

              <ScrollReveal3D delayMs={120} className="lg:col-span-7">
                <TiltCard maxTilt={2.5} className="h-full">
                  <div className="bg-surface-container-lowest border-2 border-primary/35 rounded-lg p-gutter-lg card-shadow h-full flex flex-col gap-gutter-md">
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-outline-variant">
                      <div>
                        <p className="font-mono text-label-sm text-primary uppercase tracking-wider">
                          Agent Trio Revision Inspector
                        </p>
                        <p className="font-title text-title-md text-on-surface mt-0.5 tabular-nums">
                          TechNova College Fest · 300 guests · ₹80,000 cap
                        </p>
                      </div>
                      <div role="tablist" aria-label="Round comparison" className="inline-flex p-1 rounded-md bg-surface-container-low border border-outline-variant">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={previewRound === 1}
                          onClick={() => setPreviewRound(1)}
                          className={`px-3 py-1 rounded-sm font-label text-label-md transition-colors ${
                            previewRound === 1
                              ? 'bg-error-container text-on-error-container shadow-sm'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          Round 1 · Rejected
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={previewRound === 2}
                          onClick={() => setPreviewRound(2)}
                          className={`px-3 py-1 rounded-sm font-label text-label-md transition-colors ${
                            previewRound === 2
                              ? 'bg-success-container text-on-success-container shadow-sm'
                              : 'text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          Round 2 · Approved
                        </button>
                      </div>
                    </div>

                    {previewRound === 1 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                        <div className="p-gutter-md rounded-md bg-error-container/45 border border-risk">
                          <p className="font-label text-label-md text-on-error-container">
                            Layer A · Overspending (₹86,000)
                          </p>
                          <p className="font-body text-body-md text-on-surface mt-1">
                            Exceeds ₹80,000 limit by ₹6,000. Only <code className="font-mono text-xs">step-budget</code> returns to Workhorse.
                          </p>
                        </div>
                        <div className="p-gutter-md rounded-md bg-warning-container/45 border border-warning">
                          <p className="font-label text-label-md text-on-warning-container">
                            Layer B · Backup Power &amp; Queue
                          </p>
                          <p className="font-body text-body-md text-on-surface mt-1">
                            Evening band rig lacks silent generator; 2 lunch lines bottleneck 300 guests.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-gutter-sm">
                        <div className="p-gutter-md rounded-md bg-success-container/50 border border-approved">
                          <p className="font-label text-label-md text-on-success-container">
                            Approved in Round 2 · ₹80,000 exact ceiling
                          </p>
                          <p className="font-body text-body-md text-on-surface mt-1">
                            Workhorse cut decor by ₹6,000, preserved ₹4,000 (5%) buffer, scheduled 15-min AV soundcheck, and opened a 3rd express lunch line.
                          </p>
                        </div>
                        <div className="grid grid-cols-3 gap-gutter-sm">
                          <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-xs text-on-success-container">
                            Overspending: 0
                          </div>
                          <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-xs text-on-success-container">
                            Timing Clashes: 0
                          </div>
                          <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-xs text-on-success-container">
                            Forgotten Items: 0
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </TiltCard>
              </ScrollReveal3D>
            </div>
          </div>
        </section>

        {/* Meet the 3 Agents */}
        <section id="agents" className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl">
          <ScrollReveal3D>
            <div className="text-center mb-gutter-xl">
              <h2 className="font-headline text-headline-lg text-on-surface">
                Meet your event planning trio
              </h2>
              <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                Each agent owns a strict JSON contract and distinct responsibility so nothing slips through the cracks.
              </p>
            </div>
          </ScrollReveal3D>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <ScrollReveal3D delayMs={0}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="w-12 h-12 rounded-md bg-agent-mastermind text-on-primary flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">explore</span>
                      </span>
                      <span className="font-label text-label-md bg-agent-mastermind-container text-on-agent-mastermind-container px-gutter-sm py-gutter-xs rounded-full shrink-0">
                        Strategist
                      </span>
                    </div>
                    <h3 className="font-headline text-headline-md text-on-surface">Mastermind</h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Breaks the event into dependency-ordered steps and assigns schedule, budget, checklist, and logistics workstreams to Workhorse.
                    </p>
                  </div>
                  <div className="pt-gutter-sm border-t border-outline-variant font-mono text-[12px] text-on-surface-variant">
                    Output: <span className="text-on-surface">steps[] with dependsOn[]</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>

            <ScrollReveal3D delayMs={90}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="w-12 h-12 rounded-md bg-agent-workhorse text-on-primary flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">handyman</span>
                      </span>
                      <span className="font-label text-label-md bg-agent-workhorse-container text-on-agent-workhorse-container px-gutter-sm py-gutter-xs rounded-full shrink-0">
                        Builder
                      </span>
                    </div>
                    <h3 className="font-headline text-headline-md text-on-surface">Workhorse</h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Completes each assigned step in dependency order: exact INR category splits, non-overlapping time slots, and dated tasks.
                    </p>
                  </div>
                  <div className="pt-gutter-sm border-t border-outline-variant font-mono text-[12px] text-on-surface-variant">
                    Output: <span className="text-on-surface">schedule[], budget[], checklist[]</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>

            <ScrollReveal3D delayMs={180}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="w-12 h-12 rounded-md bg-agent-advocate text-on-primary flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">policy</span>
                      </span>
                      <span className="font-label text-label-md bg-agent-advocate-container text-on-agent-advocate-container px-gutter-sm py-gutter-xs rounded-full shrink-0">
                        Risk Auditor
                      </span>
                    </div>
                    <h3 className="font-headline text-headline-md text-on-surface">Devil&apos;s Advocate</h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Checks for overspending, clashing timings, and forgotten items using pure validators + AI risk critique, sending flawed steps back to be fixed.
                    </p>
                  </div>
                  <div className="pt-gutter-sm border-t border-outline-variant font-mono text-[12px] text-on-surface-variant">
                    Output: <span className="text-on-surface">APPROVED | REJECTED + issues[]</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>
          </div>
        </section>

        {/* How it works Strip */}
        <section id="how-it-works" className="bg-surface-container-low border-y border-outline-variant py-gutter-xl">
          <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg">
            <ScrollReveal3D>
              <div className="text-center mb-gutter-lg">
                <h2 className="font-headline text-headline-lg text-on-surface">How it works</h2>
                <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                  From raw constraints to a practical, checked, and export-ready event plan.
                </p>
              </div>
            </ScrollReveal3D>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-gutter-md">
              {[
                {
                  num: '1',
                  badge: 'bg-primary text-on-primary',
                  title: 'Enter constraints',
                  desc: 'Set event type, date, hard ₹ budget, number of guests, venue type, and time window.',
                },
                {
                  num: '2',
                  badge: 'bg-agent-mastermind-container text-on-agent-mastermind-container',
                  title: 'Plan & Build',
                  desc: 'Mastermind maps the step DAG; Workhorse executes schedule, budget split, and tasks.',
                },
                {
                  num: '3',
                  badge: 'bg-agent-advocate-container text-on-agent-advocate-container',
                  title: 'Audit & Fix Loop',
                  desc: "Devil's Advocate rejects flawed steps and sends only affected steps back to Workhorse.",
                },
                {
                  num: '4',
                  badge: 'bg-approved text-on-approved',
                  title: 'Ready to use',
                  desc: 'Check off tasks live, copy team briefs, or download a multi-section PDF.',
                },
              ].map((item, idx) => (
                <ScrollReveal3D key={item.num} delayMs={idx * 70}>
                  <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-sm h-full">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center font-label text-label-lg ${item.badge}`}>
                      {item.num}
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">{item.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">{item.desc}</p>
                  </div>
                </ScrollReveal3D>
              ))}
            </div>
          </div>
        </section>

        {/* Problems we catch */}
        <section id="problems" className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-xl">
          <ScrollReveal3D>
            <div className="text-center mb-gutter-xl">
              <h2 className="font-headline text-headline-lg text-on-surface">
                Three failure pillars caught automatically
              </h2>
              <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                Every draft is audited against overspending, clashing timings, and forgotten items before approval.
              </p>
            </div>
          </ScrollReveal3D>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
            <ScrollReveal3D delayMs={0}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-full bg-error-container text-on-error-container font-label text-label-md">
                      <span className="material-symbols-outlined text-label-md" aria-hidden="true">error</span>
                      Overspending
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      ₹86,000 draft vs ₹80,000 cap
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Deterministic checks reject any budget over ceiling or &gt;2% under-allocated and enforce a 5–10% buffer.
                    </p>
                  </div>
                  <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-[12px] text-on-surface flex justify-between tabular-nums">
                    <span className="text-error">Before: ₹86,000</span>
                    <span className="text-on-success-container">After: ₹80,000</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>

            <ScrollReveal3D delayMs={90}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-full bg-warning-container text-on-warning-container font-label text-label-md">
                      <span className="material-symbols-outlined text-label-md" aria-hidden="true">schedule</span>
                      Clashing timings
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      Overlaps &amp; zero soundcheck gap
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Detects colliding stage blocks, out-of-window slots, and missing 15-minute AV/mic reset transitions.
                    </p>
                  </div>
                  <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-[12px] text-on-surface flex justify-between tabular-nums">
                    <span className="text-error">Before: 0m buffer</span>
                    <span className="text-on-success-container">After: 15m AV test</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>

            <ScrollReveal3D delayMs={180}>
              <TiltCard className="h-full">
                <article className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col justify-between gap-gutter-md h-full">
                  <div className="flex flex-col gap-gutter-sm">
                    <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-full bg-agent-advocate-container text-on-agent-advocate-container font-label text-label-md">
                      <span className="material-symbols-outlined text-label-md" aria-hidden="true">inventory_2</span>
                      Forgotten items
                    </span>
                    <h3 className="font-title text-title-md text-on-surface">
                      Missing permits, power &amp; food count
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      Enforces event essentials, due dates before event day, rain canopies for outdoor venues, and silent power backup.
                    </p>
                  </div>
                  <div className="p-gutter-sm rounded bg-surface-container-low font-mono text-[12px] text-on-surface flex justify-between tabular-nums">
                    <span className="text-error">Before: 200 plates</span>
                    <span className="text-on-success-container">After: 300 guests</span>
                  </div>
                </article>
              </TiltCard>
            </ScrollReveal3D>
          </div>
        </section>
      </main>

      <footer className="bg-sidebar text-on-sidebar border-t border-sidebar-surface">
        <div className="max-w-7xl mx-auto px-gutter-md sm:px-gutter-lg py-gutter-lg flex flex-col sm:flex-row items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm">
            <BrandLogo dark />
            <span className="font-body text-body-md text-sidebar-muted">
              Verified multi-agent event planning · Built for PromptWars
            </span>
          </div>
          <div className="flex items-center gap-gutter-lg">
            <a href="#single-vs-trio" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
              Why Trio
            </a>
            <a href="#agents" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
              Agents
            </a>
            <Link to="/plan" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
              Start planning
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
