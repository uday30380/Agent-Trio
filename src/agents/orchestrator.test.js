import { describe, expect, it, vi } from 'vitest';
import { runOrchestration } from './orchestrator.js';
import { DEFAULT_TEMPLATES } from '../utils/constants.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';

const baseInput = {
  eventType: 'College Fest',
  name: 'TechNova College Fest',
  date: '2027-02-15',
  budget: 80000,
  guests: 300,
  venueType: 'Indoor',
  startTime: '08:30',
  endTime: '19:30',
  requirements: 'Vegetarian catering only',
};

describe('orchestrator.js — end-to-end agent collaboration loop', () => {
  it('re-runs ONLY affected steps when Devil\'s Advocate rejects and approves after revision', async () => {
    const calledDomains = [];
    let budgetAttempt = 0;

    const aiClient = vi.fn(async ({ prompt }) => {
      if (prompt.includes('Decompose this event')) {
        return {
          data: {
            summary: '4 steps planned.',
            steps: [
              { id: 'step-schedule', title: 'Schedule', assignedTo: 'workhorse', instructions: 'Schedule', dependsOn: [] },
              { id: 'step-budget', title: 'Budget', assignedTo: 'workhorse', instructions: 'Budget', dependsOn: ['step-schedule'] },
              { id: 'step-checklist', title: 'Checklist', assignedTo: 'workhorse', instructions: 'Checklist', dependsOn: ['step-budget'] },
              { id: 'step-logistics', title: 'Logistics', assignedTo: 'workhorse', instructions: 'Logistics', dependsOn: ['step-checklist'] },
            ],
          },
        };
      }

      if (prompt.includes('Step Output Domain: schedule')) {
        calledDomains.push('schedule');
        return {
          data: {
            summary: 'Schedule ready.',
            schedule: [
              { start: '09:00', end: '12:00', activity: 'Morning Track', owner: 'Lead', notes: 'Main Hall' },
              { start: '13:00', end: '17:00', activity: 'Afternoon Finals', owner: 'Lead', notes: '15m buffer' },
            ],
          },
        };
      }

      if (prompt.includes('Step Output Domain: budget')) {
        calledDomains.push('budget');
        budgetAttempt += 1;
        return {
          data: {
            summary: budgetAttempt === 1 ? 'Draft ₹85,000' : 'Fixed ₹80,000',
            budget: [
              { category: 'Venue & AV', percentage: 35, amount: 28000, notes: 'Hall' },
              { category: 'Veg Catering', percentage: 30, amount: 24000, notes: '₹80 × 300 guests' },
              { category: 'Decor', percentage: budgetAttempt === 1 ? 25 : 15, amount: budgetAttempt === 1 ? 25000 : 20000, notes: 'Stage' },
              { category: 'Contingency Buffer', percentage: 10, amount: 8000, notes: '10% reserve' },
            ],
          },
        };
      }

      if (prompt.includes('Step Output Domain: checklist')) {
        calledDomains.push('checklist');
        return {
          data: {
            summary: 'Checklist built.',
            checklist: [
              { task: 'Confirm auditorium permission', phase: 'before', priority: 'High', dueDate: '2027-02-10' },
              { task: 'Confirm food catering', phase: 'before', priority: 'High', dueDate: '2027-02-11' },
            ],
          },
        };
      }

      if (prompt.includes('Step Output Domain: logistics')) {
        calledDomains.push('logistics');
        return { data: { summary: 'Logistics ready.', vendorNotes: ['Silent generator standby'] } };
      }

      // Devil's Advocate
      const hasOverrun = prompt.includes('Overspending');
      return {
        data: {
          verdict: hasOverrun ? 'REJECTED' : 'APPROVED',
          summary: hasOverrun ? 'Budget exceeded ₹80,000' : 'All checks passed.',
          issues: [],
        },
      };
    });

    const statsSpy = vi.fn();
    const events = [];

    const res = await runOrchestration({
      eventInput: baseInput,
      template: DEFAULT_TEMPLATES['College Fest'],
      agentConfig: { ...DEFAULT_AGENT_CONFIG, maxRounds: 3 },
      aiClient,
      onRecordIssueStats: statsSpy,
      onEvent: (e) => events.push(e.stage),
    });

    expect(res.status).toBe('approved');
    expect(res.revisionRounds).toBe(2);
    // Round 1 ran all 4 domains; Round 2 ONLY re-ran 'budget'!
    expect(calledDomains).toEqual(['schedule', 'budget', 'checklist', 'logistics', 'budget']);
    expect(statsSpy).toHaveBeenCalledTimes(1);
    expect(events).toContain('fixing');
    expect(events).toContain('approved');
  });

  it('saves status "approved_with_warnings" and keeps unresolved risks when maxRounds is reached', async () => {
    const aiClient = vi.fn(async ({ prompt }) => {
      if (prompt.includes('Decompose this event')) {
        return {
          data: {
            summary: 'Steps ready',
            steps: [
              { id: 'step-schedule', title: 'Schedule', assignedTo: 'workhorse', instructions: 'Schedule', dependsOn: [] },
              { id: 'step-budget', title: 'Budget', assignedTo: 'workhorse', instructions: 'Budget', dependsOn: [] },
              { id: 'step-checklist', title: 'Checklist', assignedTo: 'workhorse', instructions: 'Checklist', dependsOn: [] },
              { id: 'step-logistics', title: 'Logistics', assignedTo: 'workhorse', instructions: 'Logistics', dependsOn: [] },
            ],
          },
        };
      }
      if (prompt.includes('Step Output Domain: schedule')) {
        return { data: { summary: 'OK', schedule: [{ start: '09:00', end: '12:00', activity: 'Main', owner: 'Lead', notes: '' }] } };
      }
      if (prompt.includes('Step Output Domain: budget')) {
        return {
          data: {
            summary: 'Still over budget',
            budget: [{ category: 'Venue & Food', percentage: 110, amount: 90000, notes: '300 guests' }],
          },
        };
      }
      if (prompt.includes('Step Output Domain: checklist')) {
        return {
          data: {
            summary: 'OK',
            checklist: [
              { task: 'Confirm auditorium permission', phase: 'before', priority: 'High', dueDate: '2027-02-10' },
              { task: 'Confirm food catering', phase: 'before', priority: 'High', dueDate: '2027-02-11' },
            ],
          },
        };
      }
      if (prompt.includes('Step Output Domain: logistics')) {
        return { data: { summary: 'OK', vendorNotes: [] } };
      }
      return { data: { verdict: 'REJECTED', summary: 'Still overspending', issues: [] } };
    });

    const res = await runOrchestration({
      eventInput: baseInput,
      template: DEFAULT_TEMPLATES['College Fest'],
      agentConfig: { ...DEFAULT_AGENT_CONFIG, maxRounds: 2 },
      aiClient,
    });

    expect(res.status).toBe('approved_with_warnings');
    expect(res.revisionRounds).toBe(2);
    expect(res.risks.some((r) => !r.resolved && r.category === 'Overspending')).toBe(true);
  });
});
