import { useState } from 'react';
import { useAgentConfig } from '../../context/AgentConfigContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { DEFAULT_TEMPLATES, EVENT_TYPES } from '../../utils/constants.js';

const SLIDER_ACCENTS = [
  'accent-primary',
  'accent-secondary',
  'accent-warning',
  'accent-approved',
  'accent-primary',
  'accent-secondary',
];

export default function Templates() {
  const { templates, updateTemplates, seedDefaults } = useAgentConfig();
  const toast = useToast();

  const [editedDraft, setEditedDraft] = useState(null);
  const [newCatByType, setNewCatByType] = useState({});
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const draft = editedDraft ?? templates ?? DEFAULT_TEMPLATES;
  const cloneBase = () => structuredClone(editedDraft ?? templates ?? DEFAULT_TEMPLATES);

  const templateKeys = ['College Fest', 'Workshop', 'Birthday Party', 'Wedding', 'Corporate Meetup'];

  const handleSliderChange = (typeKey, category, val) => {
    setEditedDraft((prev) => {
      const base = prev ? { ...prev } : cloneBase();
      return {
        ...base,
        [typeKey]: {
          ...base[typeKey],
          budgetSplit: {
            ...(base[typeKey]?.budgetSplit || {}),
            [category]: Math.max(0, Math.min(100, Number(val) || 0)),
          },
        },
      };
    });
  };

  const handleAddCategory = (typeKey) => {
    const catName = (newCatByType[typeKey] || '').trim();
    if (!catName) {
      toast.warning('Enter a category name before adding.');
      return;
    }
    const existing = draft[typeKey]?.budgetSplit || {};
    if (Object.keys(existing).some((k) => k.toLowerCase() === catName.toLowerCase())) {
      toast.warning(`"${catName}" already exists in ${typeKey}.`);
      return;
    }
    setEditedDraft((prev) => {
      const base = prev ? { ...prev } : cloneBase();
      return {
        ...base,
        [typeKey]: {
          ...base[typeKey],
          budgetSplit: {
            ...existing,
            [catName]: 0,
          },
        },
      };
    });
    setNewCatByType((prev) => ({ ...prev, [typeKey]: '' }));
  };

  const handleRemoveCategory = (typeKey, catName) => {
    const existing = { ...(draft[typeKey]?.budgetSplit || {}) };
    if (Object.keys(existing).length <= 1) {
      toast.warning('Each template must keep at least 1 budget category.');
      return;
    }
    delete existing[catName];
    setEditedDraft((prev) => {
      const base = prev ? { ...prev } : cloneBase();
      return {
        ...base,
        [typeKey]: {
          ...base[typeKey],
          budgetSplit: existing,
        },
      };
    });
  };

  const handleChecklistChange = (typeKey, rawLines) => {
    const items = rawLines.split('\n');
    setEditedDraft((prev) => {
      const base = prev ? { ...prev } : cloneBase();
      return {
        ...base,
        [typeKey]: {
          ...base[typeKey],
          defaultChecklist: items,
        },
      };
    });
  };

  const handleFieldChange = (typeKey, field, val) => {
    setEditedDraft((prev) => {
      const base = prev ? { ...prev } : cloneBase();
      return {
        ...base,
        [typeKey]: {
          ...base[typeKey],
          [field]: val,
        },
      };
    });
  };

  const handleAutoBalance = (typeKey) => {
    const split = draft[typeKey]?.budgetSplit || {};
    const entries = Object.entries(split);
    if (entries.length === 0) return;
    const sum = entries.reduce((acc, [, v]) => acc + Number(v || 0), 0);
    const diff = 100 - sum;
    if (diff === 0) return;
    const [lastKey, lastVal] = entries[entries.length - 1];
    const adjusted = Math.max(0, Math.min(100, Number(lastVal || 0) + diff));
    handleSliderChange(typeKey, lastKey, adjusted);
  };

  const getSum = (typeKey) => {
    const split = draft[typeKey]?.budgetSplit || {};
    return Object.values(split).reduce((acc, v) => acc + Number(v || 0), 0);
  };

  const invalidReason = (typeKey) => {
    const tpl = draft[typeKey];
    if (!tpl) return 'Missing template data';
    if (getSum(typeKey) !== 100) return `Budget split totals ${getSum(typeKey)}% (must be 100%)`;
    const hours = Number(tpl.typicalDurationHours);
    if (!Number.isFinite(hours) || hours <= 0 || hours > 72) {
      return 'Typical hours must be between 1 and 72';
    }
    return '';
  };

  const allValid = templateKeys.every((k) => !invalidReason(k));

  const handleSaveAll = async () => {
    if (!allValid) {
      toast.error('Resolve template validation errors (every budget split must equal 100%) before saving.');
      return;
    }
    setSaving(true);
    try {
      const cleaned = {};
      for (const k of templateKeys) {
        cleaned[k] = {
          ...draft[k],
          typicalDurationHours: Number(draft[k].typicalDurationHours) || 6,
          defaultChecklist: (draft[k].defaultChecklist || []).map((s) => s.trim()).filter(Boolean),
          notes: String(draft[k].notes || '').trim(),
        };
      }
      await updateTemplates(cleaned);
      setEditedDraft(null);
      toast.success('All event templates saved.');
    } catch (err) {
      toast.error(err?.message || 'Failed to save templates.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDefaults();
      setEditedDraft(null);
      toast.success('Default templates seeded.');
    } catch (err) {
      toast.error(err?.message || 'Failed to seed defaults.');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Event Templates</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Configure default budget splits (must sum to 100%), checklist essentials, and typical durations per event type.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm self-start">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low disabled:opacity-60"
          >
            {seeding ? 'Seeding…' : 'Seed defaults'}
          </button>
          <button
            type="button"
            disabled={saving || !allValid}
            onClick={handleSaveAll}
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 font-label text-label-lg disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? 'Saving…' : 'Save all templates'}
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg">
        {templateKeys.map((typeKey) => {
          const tpl = draft[typeKey] || DEFAULT_TEMPLATES[typeKey];
          const meta = EVENT_TYPES.find((t) => t.id === typeKey) || EVENT_TYPES[0];
          const totalPct = getSum(typeKey);
          const error = invalidReason(typeKey);
          const isValid = totalPct === 100;
          const entries = Object.entries(tpl.budgetSplit || {});

          return (
            <article
              key={typeKey}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-gutter-sm">
                  <span className="w-10 h-10 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {meta.icon}
                    </span>
                  </span>
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">{typeKey}</h2>
                    <div className="flex items-center gap-1.5 font-mono text-mono-md text-on-surface-variant">
                      <label htmlFor={`dur-${typeKey}`}>Typical hours:</label>
                      <input
                        id={`dur-${typeKey}`}
                        type="number"
                        min="1"
                        max="72"
                        value={tpl.typicalDurationHours || 6}
                        onChange={(e) => handleFieldChange(typeKey, 'typicalDurationHours', e.target.value)}
                        className="w-16 py-0.5 px-1.5 rounded border-outline-variant text-mono-md font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {!isValid && (
                    <button
                      type="button"
                      onClick={() => handleAutoBalance(typeKey)}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      Auto-balance
                    </button>
                  )}
                  <span
                    className={`font-label text-label-md px-gutter-sm py-gutter-xs rounded-full tabular-nums ${
                      isValid
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    Total: {totalPct}%
                  </span>
                </div>
              </header>

              {error && (
                <p className="font-label text-label-md text-error bg-error-container/40 px-gutter-sm py-1.5 rounded">
                  {error}
                </p>
              )}

              <div className="flex flex-col gap-gutter-sm">
                {entries.map(([cat, pct], idx) => (
                  <div key={cat} className="flex items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-md text-on-surface w-36 truncate" title={cat}>
                      {cat}
                    </span>
                    <input
                      type="range"
                      min="0"
                      max="80"
                      aria-label={`${typeKey} ${cat} percentage`}
                      value={pct}
                      onChange={(e) => handleSliderChange(typeKey, cat, e.target.value)}
                      className={`flex-1 ${SLIDER_ACCENTS[idx % SLIDER_ACCENTS.length]}`}
                    />
                    <span className="font-mono text-mono-md w-10 text-right tabular-nums">{pct}%</span>
                    <button
                      type="button"
                      aria-label={`Remove ${cat}`}
                      onClick={() => handleRemoveCategory(typeKey, cat)}
                      className="text-outline hover:text-error"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">close</span>
                    </button>
                  </div>
                ))}

                <div className="flex items-center gap-gutter-xs pt-1">
                  <input
                    type="text"
                    aria-label={`Add budget category to ${typeKey}`}
                    value={newCatByType[typeKey] || ''}
                    onChange={(e) =>
                      setNewCatByType((prev) => ({ ...prev, [typeKey]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCategory(typeKey);
                      }
                    }}
                    placeholder="Add category (e.g. Lighting)"
                    className="flex-1 rounded border-outline-variant bg-surface-container-low font-body text-body-md py-1 text-sm focus:border-primary focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddCategory(typeKey)}
                    className="px-gutter-sm py-1 rounded border border-outline-variant bg-surface-container-lowest font-label text-label-md text-on-surface hover:bg-surface-container-low"
                  >
                    + Add
                  </button>
                </div>
              </div>

              <div className="pt-gutter-sm border-t border-outline-variant flex flex-col gap-gutter-xs">
                <label
                  htmlFor={`chk-${typeKey}`}
                  className="font-label text-label-md text-on-surface-variant"
                >
                  Default checklist essentials (one per line)
                </label>
                <textarea
                  id={`chk-${typeKey}`}
                  rows={3}
                  value={(tpl.defaultChecklist || []).join('\n')}
                  onChange={(e) => handleChecklistChange(typeKey, e.target.value)}
                  className="w-full rounded border-outline-variant bg-surface-container-low font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor={`notes-${typeKey}`}
                  className="font-label text-label-md text-on-surface-variant"
                >
                  Operational notes for Mastermind &amp; Workhorse
                </label>
                <input
                  id={`notes-${typeKey}`}
                  type="text"
                  maxLength={1000}
                  value={tpl.notes || ''}
                  onChange={(e) => handleFieldChange(typeKey, 'notes', e.target.value)}
                  className="w-full rounded border-outline-variant bg-surface-container-low font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                />
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
