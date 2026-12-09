import { useState } from 'react';
import ConfirmDialog from '../../components/ConfirmDialog.jsx';
import { useAgentConfig } from '../../context/AgentConfigContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { DEFAULT_AGENT_CONFIG } from '../../agents/prompts.js';
import { AGENT_META, STRICTNESS_LEVELS } from '../../utils/constants.js';

const STRICTNESS_DESCRIPTIONS = {
  lenient: 'Only blocks severe deterministic math errors, time overlaps, or major safety hazards.',
  balanced: 'Blocks deterministic errors plus high-severity operational, weather, power, and buffer gaps.',
  strict: 'Blocks all high and medium operational, buffer, lead-time, and transition gaps.',
};

export default function AgentSettings() {
  const { agentConfig, updateAgentConfig, resetAgentConfig } = useAgentConfig();
  const toast = useToast();

  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const form = draft ?? agentConfig ?? DEFAULT_AGENT_CONFIG;

  const updateAgentField = (agentKey, field, value) => {
    setDraft((prev) => {
      const base = prev ?? structuredClone(agentConfig || DEFAULT_AGENT_CONFIG);
      return {
        ...base,
        [agentKey]: {
          ...base[agentKey],
          [field]: value,
        },
      };
    });
  };

  const promptErrors = {
    mastermind: !(form.mastermind?.prompt || '').trim() ? 'System prompt cannot be empty.' : '',
    workhorse: !(form.workhorse?.prompt || '').trim() ? 'System prompt cannot be empty.' : '',
    devilsAdvocate: !(form.devilsAdvocate?.prompt || '').trim() ? 'System prompt cannot be empty.' : '',
  };

  const hasErrors = Object.values(promptErrors).some(Boolean);

  const handleSave = async () => {
    if (hasErrors) {
      toast.error('Every agent must have a non-empty system prompt.');
      return;
    }
    setSaving(true);
    try {
      await updateAgentConfig(form);
      setDraft(null);
      toast.success('Agent settings saved.');
    } catch (err) {
      toast.error(err?.message || 'Failed to save agent settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setSaving(true);
    try {
      await resetAgentConfig();
      setDraft(null);
      setConfirmResetOpen(false);
      toast.info('Reset agent configuration to defaults.');
    } catch (err) {
      toast.error(err?.message || 'Could not reset agent settings.');
    } finally {
      setSaving(false);
    }
  };

  const agentCards = [
    { key: 'mastermind', accent: 'accent-primary' },
    { key: 'workhorse', accent: 'accent-secondary' },
    { key: 'devilsAdvocate', accent: 'accent-warning' },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-on-surface">Agent Settings</h1>
          <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
            Tune system prompts, temperature, and global Devil&apos;s Advocate strictness on{' '}
            <code className="font-mono text-xs bg-surface-container-low px-1.5 py-0.5 rounded">Gemini Flash</code>.
          </p>
        </div>
        <div className="flex items-center gap-gutter-sm self-start">
          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirmResetOpen(true)}
            className="px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-label-lg hover:bg-surface-container-low disabled:opacity-60"
          >
            Reset to default
          </button>
          <button
            type="button"
            disabled={saving || hasErrors}
            onClick={handleSave}
            className="px-gutter-lg py-gutter-sm rounded bg-primary text-on-primary shadow-sm font-label text-label-lg hover:opacity-95 disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save settings'}
          </button>
        </div>
      </header>

      {/* Three Agent Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg">
        {agentCards.map(({ key, accent }) => {
          const meta = AGENT_META[key];
          const cfg = form[key] || DEFAULT_AGENT_CONFIG[key];
          const pErr = promptErrors[key];
          return (
            <article
              key={key}
              className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between">
                <div className="flex items-center gap-gutter-sm">
                  <span className={`w-9 h-9 rounded-full ${meta.bgClass} text-on-primary flex items-center justify-center`}>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {meta.icon}
                    </span>
                  </span>
                  <div>
                    <h2 className="font-headline text-headline-md text-on-surface">{meta.name}</h2>
                    <p className="font-label text-label-sm text-on-surface-variant">{meta.role}</p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-gutter-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cfg.enabled !== false}
                    onChange={(e) => updateAgentField(key, 'enabled', e.target.checked)}
                    className="rounded border-outline text-primary focus:ring-primary"
                  />
                  <span className="font-label text-label-md text-on-surface-variant">Enabled</span>
                </label>
              </header>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between">
                  <label htmlFor={`prompt-${key}`} className="font-label text-label-md text-on-surface-variant">
                    System prompt
                  </label>
                  <span className="font-mono text-[11px] text-outline tabular-nums">
                    {(cfg.prompt || '').length} chars
                  </span>
                </div>
                <textarea
                  id={`prompt-${key}`}
                  rows={7}
                  value={cfg.prompt || ''}
                  onChange={(e) => updateAgentField(key, 'prompt', e.target.value)}
                  className="w-full rounded border-outline-variant bg-surface-container-low font-body text-body-md text-on-surface focus:border-primary focus:ring-primary"
                />
                {pErr && <p className="font-label text-label-md text-error">{pErr}</p>}
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex justify-between font-label text-label-md">
                  <label htmlFor={`temp-${key}`}>Temperature</label>
                  <span className="font-mono tabular-nums">{Number(cfg.temperature ?? 0.2).toFixed(1)}</span>
                </div>
                <input
                  id={`temp-${key}`}
                  type="range"
                  min="0"
                  max="1"
                  step="0.1"
                  value={cfg.temperature ?? 0.2}
                  onChange={(e) => updateAgentField(key, 'temperature', Number(e.target.value))}
                  className={`w-full ${accent}`}
                />
                <span className="font-body text-xs text-on-surface-variant">
                  Lower values yield tighter math/JSON adherence.
                </span>
              </div>
            </article>
          );
        })}
      </section>

      {/* Global Settings */}
      <section className="bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg card-shadow grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex justify-between">
            <label htmlFor="max-rounds" className="font-label text-label-lg text-on-surface">
              Max revision rounds (1–5)
            </label>
            <span className="font-mono text-mono-md text-primary tabular-nums">
              {form.maxRounds || 3} round{(form.maxRounds || 3) > 1 ? 's' : ''}
            </span>
          </div>
          <input
            id="max-rounds"
            type="range"
            min="1"
            max="5"
            value={form.maxRounds || 3}
            onChange={(e) =>
              setDraft((prev) => ({
                ...(prev ?? structuredClone(agentConfig || DEFAULT_AGENT_CONFIG)),
                maxRounds: Number(e.target.value),
              }))
            }
            className="w-full accent-primary"
          />
          <p className="font-body text-xs text-on-surface-variant">
            If unresolved after max rounds, plans save with status <code className="font-mono">approved_with_warnings</code>.
          </p>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-lg text-on-surface">Devil&apos;s Advocate strictness</span>
          <div className="grid grid-cols-3 gap-gutter-xs">
            {STRICTNESS_LEVELS.map((level) => {
              const active = form.strictness === level;
              return (
                <button
                  key={level}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...(prev ?? structuredClone(agentConfig || DEFAULT_AGENT_CONFIG)),
                      strictness: level,
                    }))
                  }
                  className={`py-gutter-sm rounded border font-label text-label-md capitalize transition-colors duration-state-change ${
                    active
                      ? 'border-primary bg-primary-container text-on-primary-container'
                      : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  {level}
                </button>
              );
            })}
          </div>
          <p className="font-body text-xs text-on-surface-variant">
            {STRICTNESS_DESCRIPTIONS[form.strictness || 'balanced']}
          </p>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        tone="warning"
        title="Reset all agent settings?"
        message="This will overwrite custom prompts, temperatures, max rounds, and strictness with the default configuration."
        confirmLabel="Reset to defaults"
        loading={saving}
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={handleConfirmReset}
      />
    </div>
  );
}
