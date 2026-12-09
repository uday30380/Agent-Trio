import { useMemo, useState } from 'react';
import { formatDate } from '../utils/formatters.js';

const PRIORITY_BADGES = {
  High: 'bg-error-container text-on-error-container',
  Med: 'bg-warning-container text-on-warning-container',
  Low: 'bg-surface-container text-on-surface-variant',
};

export default function ChecklistSection({
  checklist = [],
  eventDate = '',
  onToggleItem,
  onAddItem,
  saving = false,
}) {
  const safeList = useMemo(() => (Array.isArray(checklist) ? checklist : []), [checklist]);
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [newTask, setNewTask] = useState('');
  const [newPhase, setNewPhase] = useState('before');
  const [newPriority, setNewPriority] = useState('Med');
  const [newDueDate, setNewDueDate] = useState(eventDate || '');
  const [formErr, setFormErr] = useState('');

  const total = safeList.length;
  const doneCount = safeList.filter((item) => Boolean(item.done)).length;
  const percent = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  const filteredIndexed = useMemo(() => {
    return safeList
      .map((item, idx) => ({ ...item, _idx: idx }))
      .filter((item) => priorityFilter === 'All' || (item.priority || 'Med') === priorityFilter);
  }, [safeList, priorityFilter]);

  const columns = [
    { key: 'before', title: 'Before event', items: filteredIndexed.filter((i) => (i.phase || 'before') === 'before') },
    { key: 'day', title: 'On the day', items: filteredIndexed.filter((i) => i.phase === 'day') },
    { key: 'after', title: 'After', items: filteredIndexed.filter((i) => i.phase === 'after') },
  ];

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setFormErr('');
    if (!newTask.trim()) {
      setFormErr('Describe the checklist task.');
      return;
    }
    if (!newDueDate) {
      setFormErr('Select a due date.');
      return;
    }
    if (newPhase === 'before' && eventDate && newDueDate >= eventDate) {
      setFormErr(`"Before event" due date must be strictly earlier than ${formatDate(eventDate)}.`);
      return;
    }

    await onAddItem?.({
      id: `chk-${Date.now()}`,
      task: newTask.trim(),
      phase: newPhase,
      priority: newPriority,
      dueDate: newDueDate,
      done: false,
    });
    setNewTask('');
    setFormErr('');
    setShowAdd(false);
  };

  return (
    <div className="flex flex-col gap-gutter-lg print-break-inside-avoid">
      {/* Overall Progress Bar + Controls */}
      <div className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-md card-shadow flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <span className="font-label text-label-lg text-on-surface">Checklist Progress</span>
            {saving && <span className="font-mono text-mono-md text-primary">Syncing…</span>}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm no-print">
            <select
              aria-label="Filter tasks by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-md py-1 focus:border-primary focus:ring-primary"
            >
              <option value="All">All priorities</option>
              <option value="High">High only</option>
              <option value="Med">Medium only</option>
              <option value="Low">Low only</option>
            </select>

            {onAddItem && (
              <button
                type="button"
                onClick={() => setShowAdd((v) => !v)}
                className="inline-flex items-center gap-1 px-gutter-sm py-1 rounded bg-primary-container text-on-primary-container font-label text-label-md hover:opacity-90"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {showAdd ? 'close' : 'add'}
                </span>
                {showAdd ? 'Cancel' : 'Add task'}
              </button>
            )}

            <span className="font-mono text-mono-md text-on-surface tabular-nums font-medium">
              {doneCount} / {total} ({percent}%)
            </span>
          </div>
        </div>

        <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
          <div
            className="h-full bg-approved rounded-full transition-all duration-state-change"
            style={{ width: `${percent}%` }}
          />
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="mt-gutter-sm pt-gutter-sm border-t border-outline-variant grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-start"
          >
            <div className="sm:col-span-5">
              <input
                type="text"
                aria-label="New checklist task"
                value={newTask}
                onChange={(e) => setNewTask(e.target.value)}
                placeholder="e.g. Confirm fire extinguisher placement with security"
                className="w-full rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <select
                aria-label="Task phase"
                value={newPhase}
                onChange={(e) => setNewPhase(e.target.value)}
                className="w-full rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
              >
                <option value="before">Before</option>
                <option value="day">On the day</option>
                <option value="after">After</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <select
                aria-label="Task priority"
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value)}
                className="w-full rounded border-outline-variant bg-surface-container-lowest font-body text-body-md focus:border-primary focus:ring-primary"
              >
                <option value="High">High</option>
                <option value="Med">Med</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <input
                type="date"
                aria-label="Due date"
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full rounded border-outline-variant bg-surface-container-lowest font-mono text-mono-md focus:border-primary focus:ring-primary"
              />
            </div>
            <div className="sm:col-span-1 flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto px-gutter-md py-2 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-50"
              >
                Save
              </button>
            </div>
            {formErr && (
              <p className="sm:col-span-12 font-label text-label-md text-error">{formErr}</p>
            )}
          </form>
        )}
      </div>

      {/* 3-Column Phase Checklist */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
        {columns.map((col) => (
          <section
            key={col.key}
            className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-headline text-headline-md text-on-surface">{col.title}</h3>
              <span className="font-mono text-mono-md text-on-surface-variant tabular-nums">
                {col.items.filter((i) => i.done).length}/{col.items.length}
              </span>
            </div>

            {col.items.length === 0 ? (
              <p className="font-body text-body-md text-on-surface-variant">No matching tasks in this phase.</p>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {col.items.map((item) => {
                  const prioClass = PRIORITY_BADGES[item.priority] || PRIORITY_BADGES.Med;
                  return (
                    <label
                      key={item.id || `${col.key}-${item._idx}`}
                      className="flex items-start gap-gutter-sm p-gutter-sm rounded bg-surface-container-low cursor-pointer hover:bg-surface-container/60 transition-colors duration-state-change"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(item.done)}
                        onChange={() => onToggleItem?.(item._idx)}
                        className="mt-0.5 rounded border-outline text-primary focus:ring-primary"
                      />
                      <span
                        className={`flex-1 font-body text-body-md ${
                          item.done ? 'line-through text-on-surface-variant' : 'text-on-surface'
                        }`}
                      >
                        {item.task}
                      </span>
                      <span
                        className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-full shrink-0 tabular-nums ${prioClass}`}
                      >
                        {item.priority || 'Med'}
                        {item.dueDate ? ` · ${formatDate(item.dueDate, { includeYear: false })}` : ''}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
