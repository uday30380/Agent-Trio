import { describe, it, expect, vi } from 'vitest';
import { runMastermind } from './mastermind.js';
import { runWorkhorse, topologicalSortSteps, classifyStepKind } from './workhorse.js';
import { runDevilsAdvocate } from './devilsAdvocate.js';
import { createDemoPreviewClient } from './demoClient.js';
import { runOrchestration } from './orchestrator.js';
import { DEFAULT_TEMPLATES } from '../utils/constants.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';

const BASE_EVENT = {
  eventType: 'Workshop',
  name: 'AI Builder Sprint',
  date: '2027-05-20',
  budget: 20000,
  guests: 40,
  venueType: 'Indoor',
  startTime: '10:00',
  endTime: '16:00',
  requirements: 'Fast Wi-Fi and power strips',
};

describe('Mastermind agent', () => {
  it('falls back to template workflow when disabled by admin config', async () => {
    const res = await runMastermind({
      eventInput: BASE_EVENT,
      template: DEFAULT_TEMPLATES.Workshop,
      agentConfig: { ...DEFAULT_AGENT_CONFIG, mastermind: { enabled: false } },
    });
    expect(res.skipped).toBe(true);
    expect(res.steps.length).toBeGreaterThanOrEqual(4);
  });

  it('normalizes partial LLM output and injects missing core workstreams', async () => {
    const aiClient = vi.fn().mockResolvedValue({
      data: {
        summary: 'Custom breakdown',
        steps: [{ id: 'custom-1', title: 'Custom Step', instructions: 'Do setup', dependsOn: [] }],
      },
    });
    const res = await runMastermind({
      eventInput: BASE_EVENT,
      template: DEFAULT_TEMPLATES.Workshop,
      aiClient,
    });
    expect(res.skipped).toBe(false);
    expect(res.steps.some((s) => s.id === 'step-budget')).toBe(true);
    expect(res.steps.some((s) => s.id === 'step-schedule')).toBe(true);
    expect(res.steps.some((s) => s.id === 'step-checklist')).toBe(true);
  });
});

describe('Workhorse topological execution & classification', () => {
  it('sorts steps in dependency order and safely breaks cycles', () => {
    const sorted = topologicalSortSteps([
      { id: 'c', dependsOn: ['b'] },
      { id: 'b', dependsOn: ['a'] },
      { id: 'a', dependsOn: ['c'] },
    ]);
    expect(sorted).toHaveLength(3);
  });

  it('classifies step domains accurately', () => {
    expect(classifyStepKind({ id: 'step-budget', title: 'Split INR' })).toBe('budget');
    expect(classifyStepKind({ id: 'step-schedule', title: 'Build timeline' })).toBe('schedule');
    expect(classifyStepKind({ id: 'step-checklist', title: 'Prep tasks' })).toBe('checklist');
    expect(classifyStepKind({ id: 'step-logistics', title: 'Vendor safety' })).toBe('logistics');
  });

  it('executes only affectedStepIds during revisions while preserving untouched sections', async () => {
    const aiClient = vi.fn().mockResolvedValue({
      data: {
        summary: 'Rebalanced budget',
        budget: [{ category: 'Room & Catering', percentage: 100, amount: 20000, notes: '40 guests' }],
      },
    });
    const prevSchedule = [{ start: '10:00', end: '15:30', activity: 'Sprint', owner: 'Lead', notes: 'OK' }];
    const res = await runWorkhorse({
      eventInput: BASE_EVENT,
      template: DEFAULT_TEMPLATES.Workshop,
      steps: [
        { id: 'step-schedule', title: 'Schedule', instructions: 'Timeline', dependsOn: [] },
        { id: 'step-budget', title: 'Budget', instructions: 'Budget', dependsOn: ['step-schedule'] },
      ],
      previousDraft: { schedule: prevSchedule, budget: [], checklist: [], vendorNotes: ['Existing note'] },
      affectedStepIds: ['step-budget'],
      aiClient,
    });
    expect(aiClient).toHaveBeenCalledTimes(1);
    expect(res.draft.schedule).toEqual(prevSchedule);
    expect(res.draft.budget[0].amount).toBe(20000);
  });
});

describe("Devil's Advocate two-layer strictness", () => {
  const VALID_DRAFT = {
    schedule: [{ start: '10:00', end: '15:30', activity: 'Workshop', owner: 'Lead', notes: '' }],
    budget: [{ category: 'Venue, Wi-Fi, Catering & Contingency Buffer', percentage: 100, amount: 20000, notes: '40 guests' }],
    checklist: [
      { task: 'Test Wi-Fi and projector HDMI setup', phase: 'before', priority: 'High', dueDate: '2027-05-15' },
      { task: 'Print badges and arrange room seating power strips', phase: 'before', priority: 'Med', dueDate: '2027-05-17' },
    ],
  };

  it('rejects automatically on deterministic errors even if LLM says APPROVED', async () => {
    const aiClient = vi.fn().mockResolvedValue({
      data: { verdict: 'APPROVED', summary: 'Looks okay', issues: [] },
    });
    const res = await runDevilsAdvocate({
      eventInput: BASE_EVENT,
      draft: { ...VALID_DRAFT, budget: [{ category: 'Room', percentage: 100, amount: 30000 }] },
      aiClient,
    });
    expect(res.verdict).toBe('REJECTED');
    expect(res.deterministicIssues.length).toBeGreaterThan(0);
  });

  it('calibrates blocking verdict according to strictness setting', async () => {
    const mediumIssueClient = vi.fn().mockResolvedValue({
      data: {
        verdict: 'APPROVED',
        summary: 'Minor timing gap',
        issues: [
          {
            severity: 'medium',
            category: 'Lead Time',
            description: 'Add extension strip check',
            suggestedFix: 'Add to checklist',
            affectedStep: 'step-checklist',
          },
        ],
      },
    });

    const balancedRes = await runDevilsAdvocate({
      eventInput: BASE_EVENT,
      draft: VALID_DRAFT,
      agentConfig: { ...DEFAULT_AGENT_CONFIG, strictness: 'balanced' },
      aiClient: mediumIssueClient,
    });
    expect(balancedRes.verdict).toBe('APPROVED');

    const strictRes = await runDevilsAdvocate({
      eventInput: BASE_EVENT,
      draft: VALID_DRAFT,
      agentConfig: { ...DEFAULT_AGENT_CONFIG, strictness: 'strict' },
      aiClient: mediumIssueClient,
    });
    expect(strictRes.verdict).toBe('REJECTED');
  });
});

describe('Demo preview client integration', () => {
  it('catches Round-1 overrun and converges to Approved in Round 2', async () => {
    const aiClient = createDemoPreviewClient(
      {
        ...BASE_EVENT,
        eventType: 'College Fest',
        budget: 80000,
        guests: 300,
        startTime: '08:30',
        endTime: '19:30',
      },
      DEFAULT_TEMPLATES['College Fest']
    );
    const result = await runOrchestration({
      eventInput: {
        ...BASE_EVENT,
        eventType: 'College Fest',
        budget: 80000,
        guests: 300,
        startTime: '08:30',
        endTime: '19:30',
      },
      template: DEFAULT_TEMPLATES['College Fest'],
      agentConfig: { ...DEFAULT_AGENT_CONFIG, maxRounds: 3 },
      aiClient,
    });
    expect(result.status).toBe('approved');
    expect(result.revisionRounds).toBe(2);
  });
});
