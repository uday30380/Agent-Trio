import { describe, it, expect } from 'vitest';
import {
  formatDate,
  formatDuration,
  formatINR,
  formatPlanShareText,
  formatTime12h,
  getDurationMinutes,
  getInitials,
  getStatusBadgeMeta,
  parseTimeToMinutes,
  shiftIsoDate,
  toLocalIsoDate,
} from './formatters.js';

describe('formatINR & numeric formatting', () => {
  it('formats INR with Indian digit grouping', () => {
    expect(formatINR(80000)).toBe('₹80,000');
    expect(formatINR(1250000)).toBe('₹12,50,000');
    expect(formatINR('abc')).toBe('₹0');
  });
});

describe('date & time helpers', () => {
  it('formats local ISO calendar dates accurately without UTC shift', () => {
    const dt = new Date(2027, 1, 15);
    expect(toLocalIsoDate(dt)).toBe('2027-02-15');
    expect(shiftIsoDate('2027-02-15', -5)).toBe('2027-02-10');
    expect(shiftIsoDate('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('formats dates from ISO strings and Firestore-like Timestamps', () => {
    expect(formatDate('2027-02-15')).toContain('15');
    expect(formatDate('2027-02-15', { includeYear: false })).not.toContain('2027');
    expect(formatDate({ toDate: () => new Date(2027, 1, 15) })).toContain('15');
    expect(formatDate('')).toBe('TBD');
  });

  it('parses 24h & 12h time strings and calculates durations', () => {
    expect(parseTimeToMinutes('08:30')).toBe(510);
    expect(parseTimeToMinutes('7:45 PM')).toBe(1185);
    expect(parseTimeToMinutes('12:00 AM')).toBe(0);
    expect(parseTimeToMinutes('25:99')).toBeNull();
    expect(formatTime12h('19:30')).toBe('07:30 PM');
    expect(getDurationMinutes('08:30', '10:00')).toBe(90);
    expect(getDurationMinutes('10:00', '09:00')).toBeNull();
    expect(formatDuration(75)).toBe('1h 15m');
    expect(formatDuration(45)).toBe('45m');
  });
});

describe('status badges, initials & share text', () => {
  it('maps plan statuses and extracts organizer initials', () => {
    expect(getStatusBadgeMeta('approved').label).toBe('Approved');
    expect(getStatusBadgeMeta('approved_with_warnings').label).toBe('Needs Fix');
    expect(getStatusBadgeMeta('reviewing').label).toBe('Reviewing');
    expect(getStatusBadgeMeta('draft').label).toBe('Draft');

    expect(getInitials('Aarav Sharma')).toBe('AS');
    expect(getInitials('organizer@fest.edu')).toBe('OR');
    expect(getInitials('')).toBe('AT');
  });

  it('formats complete multi-section share text', () => {
    const text = formatPlanShareText({
      status: 'approved',
      input: {
        name: 'TechNova Fest',
        date: '2027-02-15',
        startTime: '09:00',
        endTime: '18:00',
        guests: 250,
        venueType: 'Hybrid',
        budget: 50000,
      },
      schedule: [{ start: '09:00', end: '10:00', activity: 'Check-in', owner: 'Ops' }],
      budget: [{ category: 'Venue', percentage: 50, amount: 25000, notes: 'Hall' }],
      checklist: [{ task: 'Confirm permit', phase: 'before', priority: 'High', dueDate: '2027-02-10', done: true }],
      risks: [{ severity: 'medium', resolved: true, category: 'Power', description: 'Add generator' }],
    });

    expect(text).toContain('TechNova Fest');
    expect(text).toContain('SCHEDULE');
    expect(text).toContain('BUDGET SPLIT');
    expect(text).toContain('CHECKLIST');
    expect(text).toContain('RISK REPORT');
  });
});
