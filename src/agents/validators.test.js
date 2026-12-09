import { describe, expect, it } from 'vitest';
import {
  summarizeProblemPillars,
  validateBudget,
  validateChecklist,
  validateCostPerGuest,
  validateGuestCateringMatch,
  validatePlanDraft,
  validateSchedule,
} from './validators.js';

const validInput = {
  eventType: 'College Fest',
  name: 'TechNova College Fest',
  date: '2027-02-15',
  budget: 80000,
  guests: 300,
  venueType: 'Hybrid',
  startTime: '08:30',
  endTime: '19:30',
  requirements: 'Vegetarian catering only',
};

const validDraft = {
  schedule: [
    { start: '08:30', end: '09:45', activity: 'Registration & QR Check-in', owner: 'Volunteer Lead', notes: '4 desks' },
    { start: '10:00', end: '12:30', activity: 'Keynote & Hackathon Kickoff', owner: 'Host', notes: '15m AV test' },
    { start: '13:00', end: '14:15', activity: 'Staggered Lunch', owner: 'Catering Lead', notes: '3 express lines' },
    { start: '17:30', end: '19:30', activity: 'Awards & Band Finale', owner: 'Stage Crew', notes: 'Silent generator ready' },
  ],
  budget: [
    { category: 'Venue & AV Rig', percentage: 35, amount: 28000, notes: 'Auditorium & mics' },
    { category: 'Veg Catering', percentage: 30, amount: 24000, notes: '₹80/plate × 300 guests' },
    { category: 'Prizes & Kits', percentage: 15, amount: 12000, notes: 'Winners & badges' },
    { category: 'Decor & Signage', percentage: 10, amount: 8000, notes: 'Stage & directional boards' },
    { category: 'Promo & Generator', percentage: 5, amount: 4000, notes: 'Backup power & posters' },
    { category: 'Contingency Buffer', percentage: 5, amount: 4000, notes: '5% safety reserve' },
  ],
  checklist: [
    { task: 'Confirm auditorium permit and college security clearance', phase: 'before', priority: 'High', dueDate: '2027-02-10' },
    { task: 'Confirm vegetarian food catering for 300 guests', phase: 'before', priority: 'High', dueDate: '2027-02-11' },
    { task: 'Test AV & QR check-in scanners', phase: 'day', priority: 'High', dueDate: '2027-02-15' },
    { task: 'Settle vendor invoices', phase: 'after', priority: 'Low', dueDate: '2027-02-17' },
  ],
};

describe('validators.js — deterministic Devil\'s Advocate checks', () => {
  it('passes a completely valid event draft with zero issues', () => {
    const result = validatePlanDraft(validDraft, validInput);
    expect(result.valid).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  describe('validateBudget', () => {
    it('flags overspending when total exceeds stated budget', () => {
      const overBudget = [
        ...validDraft.budget.slice(0, -1),
        { category: 'Contingency Buffer', percentage: 12, amount: 10000, notes: 'Overrun' },
      ];
      const issues = validateBudget(overBudget, 80000);
      expect(issues.some((i) => i.category === 'Overspending')).toBe(true);
    });

    it('flags budget more than 2% below stated ceiling', () => {
      const underBudget = [
        { category: 'Venue', percentage: 50, amount: 40000, notes: 'Venue' },
        { category: 'Food', percentage: 40, amount: 32000, notes: 'Food' },
      ];
      const issues = validateBudget(underBudget, 80000);
      expect(issues.some((i) => i.category === 'Budget Under-allocation')).toBe(true);
    });

    it('accepts budget within 2% below stated ceiling', () => {
      const within2Pct = [
        { category: 'Venue', percentage: 50, amount: 40000, notes: 'Venue' },
        { category: 'Food', percentage: 49, amount: 39000, notes: 'Food' },
      ];
      expect(validateBudget(within2Pct, 80000)).toHaveLength(0);
    });

    it('flags zero or negative line-item amounts', () => {
      const badAmounts = [
        { category: 'Venue', percentage: 100, amount: 80000, notes: 'Ok' },
        { category: 'Freebie', percentage: 0, amount: 0, notes: 'Zero' },
        { category: 'Discount', percentage: -5, amount: -500, notes: 'Negative' },
      ];
      const issues = validateBudget(badAmounts, 80000);
      expect(issues.filter((i) => i.category === 'Invalid Budget Line')).toHaveLength(2);
    });
  });

  describe('validateSchedule', () => {
    it('flags overlapping schedule slots', () => {
      const overlapping = [
        { start: '09:00', end: '11:00', activity: 'Opening Session', owner: 'Host' },
        { start: '10:30', end: '12:00', activity: 'Workshop Track', owner: 'Mentor' },
      ];
      const issues = validateSchedule(overlapping, '08:30', '19:30');
      expect(issues.some((i) => i.category === 'Clashing Timings')).toBe(true);
    });

    it('allows back-to-back slots touching at exact boundary', () => {
      const touching = [
        { start: '09:00', end: '10:00', activity: 'Session A', owner: 'Host' },
        { start: '10:00', end: '11:00', activity: 'Session B', owner: 'Host' },
      ];
      expect(validateSchedule(touching, '08:30', '19:30')).toHaveLength(0);
    });

    it('flags slots outside event start/end time bounds', () => {
      const outOfBounds = [
        { start: '07:45', end: '09:00', activity: 'Too Early Setup', owner: 'Ops' },
        { start: '18:00', end: '21:00', activity: 'Runs Past Curfew', owner: 'DJ' },
      ];
      const issues = validateSchedule(outOfBounds, '08:30', '19:30');
      expect(issues.filter((i) => i.category === 'Schedule Out of Bounds')).toHaveLength(2);
    });
  });

  describe('validateCostPerGuest', () => {
    it('flags implausibly low cost per guest for a Wedding', () => {
      const cheapWedding = [{ category: 'Venue & Food', percentage: 100, amount: 20000, notes: 'Tiny' }];
      const issues = validateCostPerGuest(cheapWedding, 20000, 200, 'Wedding');
      expect(issues.some((i) => i.category === 'Implausible Per-Guest Cost')).toBe(true);
    });
  });

  describe('validateGuestCateringMatch', () => {
    it('flags catering assumptions that conflict with stated guest count', () => {
      const mismatchBudget = [
        { category: 'Veg Catering', percentage: 50, amount: 40000, notes: '₹200/plate × 200 guests' },
      ];
      const issues = validateGuestCateringMatch(mismatchBudget, [], 300);
      expect(issues.some((i) => i.category === 'Guest Count Mismatch')).toBe(true);
    });
  });

  describe('validateChecklist', () => {
    it('flags missing event essentials (e.g. venue confirmation for Birthday Party)', () => {
      const incompleteBirthdayChecklist = [
        { task: 'Order chocolate birthday cake', phase: 'before', priority: 'High', dueDate: '2027-02-10' },
      ];
      const issues = validateChecklist(incompleteBirthdayChecklist, 'Birthday Party', '2027-02-15');
      expect(issues.some((i) => i.description.includes('venue confirmation'))).toBe(true);
    });

    it('flags pre-event due dates on or after the event date', () => {
      const lateTasks = [
        { task: 'Confirm auditorium permit', phase: 'before', priority: 'High', dueDate: '2027-02-15' },
        { task: 'Book food catering', phase: 'before', priority: 'High', dueDate: '2027-02-18' },
      ];
      const issues = validateChecklist(lateTasks, 'College Fest', '2027-02-15');
      expect(issues.filter((i) => i.category === 'Checklist Due Date')).toHaveLength(2);
    });
  });

  describe('summarizeProblemPillars', () => {
    it('classifies open and resolved issues into overspending, clashingTimings, and forgottenItems', () => {
      const summary = summarizeProblemPillars([
        { category: 'Overspending', description: 'Exceeded cap', resolved: true },
        { category: 'Clashing Timings', description: 'Overlap 10:00-11:00', resolved: false },
        { category: 'Missing Item', description: 'Silent generator missing', resolved: true },
      ]);
      expect(summary.overspending).toEqual({ open: 0, resolved: 1 });
      expect(summary.clashingTimings).toEqual({ open: 1, resolved: 0 });
      expect(summary.forgottenItems).toEqual({ open: 0, resolved: 1 });
    });
  });
});
