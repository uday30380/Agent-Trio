// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StatusBadge } from './StatusBadge.jsx';
import ChecklistSection from './ChecklistSection.jsx';
import Timeline from './Timeline.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import ErrorBoundary from './ErrorBoundary.jsx';

afterEach(() => {
  cleanup();
});

describe('StatusBadge', () => {
  it('renders approved and override labels accurately', () => {
    render(<StatusBadge status="approved" />);
    expect(screen.getByRole('status')).toHaveTextContent('Approved');

    render(<StatusBadge status="reviewing" labelOverride="Working" />);
    expect(screen.getAllByRole('status')[1]).toHaveTextContent('Working');
  });
});

describe('ChecklistSection', () => {
  const sampleItems = [
    { id: '1', task: 'Lock venue permit', phase: 'before', priority: 'High', dueDate: '2027-02-10', done: true },
    { id: '2', task: 'Run stage soundcheck', phase: 'day', priority: 'Med', dueDate: '2027-02-15', done: false },
  ];

  it('displays completion progress, filters by priority, and toggles items', () => {
    const onToggleItem = vi.fn();
    render(<ChecklistSection checklist={sampleItems} eventDate="2027-02-15" onToggleItem={onToggleItem} />);

    expect(screen.getByText('1 / 2 (50%)')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filter tasks by priority'), { target: { value: 'High' } });
    expect(screen.getByText('Lock venue permit')).toBeInTheDocument();
    expect(screen.queryByText('Run stage soundcheck')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggleItem).toHaveBeenCalledWith(0);
  });

  it('blocks adding a "before" task whose due date is on or after eventDate', async () => {
    const onAddItem = vi.fn();
    render(<ChecklistSection checklist={sampleItems} eventDate="2027-02-15" onAddItem={onAddItem} />);

    fireEvent.click(screen.getByRole('button', { name: /Add task/i }));
    fireEvent.change(screen.getByLabelText('New checklist task'), { target: { value: 'Confirm generator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText(/strictly earlier than/i)).toBeInTheDocument();
    expect(onAddItem).not.toHaveBeenCalled();
  });
});

describe('Timeline', () => {
  const sampleSchedule = [
    { start: '10:30', end: '12:00', activity: 'Keynote Talk', owner: 'Program Lead', notes: 'Main hall' },
    { start: '09:00', end: '10:15', activity: 'Check-in & Badges', owner: 'Ops Team', notes: 'Lobby' },
  ];

  it('sorts slots chronologically, highlights buffer gap, and filters by owner', () => {
    render(<Timeline schedule={sampleSchedule} eventDate="2027-02-15" startTime="09:00" endTime="13:00" />);

    expect(screen.getByText(/15m transition \/ reset buffer/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Owner/i), { target: { value: 'Ops Team' } });
    expect(screen.getByText('Check-in & Badges')).toBeInTheDocument();
    expect(screen.queryByText('Keynote Talk')).not.toBeInTheDocument();
  });
});

describe('ConfirmDialog & ErrorBoundary', () => {
  it('supports Escape dismissal cleanly in ConfirmDialog', () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        open
        title="Delete event?"
        message="This cannot be undone."
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('recovers cleanly when a child throws inside ErrorBoundary', () => {
    const warnSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    function Bomb({ crash }) {
      if (crash) throw new Error('Simulated UI fault');
      return <span>Safe Child</span>;
    }

    const { rerender } = render(
      <ErrorBoundary>
        <Bomb crash />
      </ErrorBoundary>
    );
    expect(screen.getByText('Something went wrong')).toBeInTheDocument();

    rerender(
      <ErrorBoundary>
        <Bomb crash={false} />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('Safe Child')).toBeInTheDocument();
    warnSpy.mockRestore();
  });
});
