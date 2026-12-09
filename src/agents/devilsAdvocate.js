import { Schema } from 'firebase/ai';
import { generateStructuredJson } from '../firebase/ai.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';
import { validatePlanDraft } from './validators.js';

export const DEVILS_ADVOCATE_SCHEMA = Schema.object({
  properties: {
    verdict: Schema.enumString({ enum: ['APPROVED', 'REJECTED'] }),
    summary: Schema.string(),
    issues: Schema.array({
      items: Schema.object({
        properties: {
          severity: Schema.enumString({ enum: ['high', 'medium', 'low'] }),
          category: Schema.string(),
          description: Schema.string(),
          suggestedFix: Schema.string(),
          affectedStep: Schema.string(),
        },
      }),
    }),
  },
});

function normalizeSeverity(sev) {
  const s = String(sev || 'medium').toLowerCase().trim();
  if (s === 'high' || s === 'critical') return 'high';
  if (s === 'low') return 'low';
  return 'medium';
}

function normalizeAffectedStep(stepId, category = '', description = '') {
  const raw = String(stepId || '').trim();
  if (['step-schedule', 'step-budget', 'step-checklist', 'step-logistics'].includes(raw)) {
    return raw;
  }
  const text = `${raw} ${category} ${description}`.toLowerCase();
  if (/budget|spend|cost|buffer|contingenc|catering|guest count/.test(text)) return 'step-budget';
  if (/schedule|time|clash|slot|buffer|soundcheck|break/.test(text)) return 'step-schedule';
  if (/check|due|permit|task|backup|kit|generator/.test(text)) return 'step-checklist';
  return 'step-logistics';
}

function dedupeIssues(issues) {
  const seen = new Set();
  return issues.filter((issue) => {
    const key = `${issue.category.toLowerCase()}::${issue.description.toLowerCase().slice(0, 60)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Two-layer review by Devil's Advocate:
 * Layer A: Deterministic pure validation rules in validators.js
 * Layer B: LLM qualitative risk critique (weather, safety, capacity, vendor lead times, dietary, contingency buffer)
 */
export async function runDevilsAdvocate({
  eventInput,
  draft,
  agentConfig = DEFAULT_AGENT_CONFIG,
  round = 1,
  aiClient = generateStructuredJson,
}) {
  const cfg = agentConfig?.devilsAdvocate || DEFAULT_AGENT_CONFIG.devilsAdvocate;
  const strictness = agentConfig?.strictness || 'balanced';

  // Layer A: Deterministic validation checks (always run)
  const deterministic = validatePlanDraft(draft, eventInput);

  if (cfg.enabled === false) {
    const verdict = deterministic.valid ? 'APPROVED' : 'REJECTED';
    return {
      verdict,
      summary: deterministic.valid
        ? 'Deterministic checks passed (LLM critique disabled by admin).'
        : `Deterministic audit flagged ${deterministic.issues.length} issue(s).`,
      issues: deterministic.issues,
      deterministicIssues: deterministic.issues,
      llmIssues: [],
      skipped: true,
    };
  }

  // Layer B: LLM qualitative critique
  const prompt = `REVISION ROUND: ${round}
STRICTNESS MODE: ${strictness}

EVENT BRIEF:
${JSON.stringify(eventInput, null, 2)}

WORKHORSE DRAFT TO AUDIT:
${JSON.stringify(draft, null, 2)}

DETERMINISTIC VALIDATOR RESULTS (Layer A already checked math, overlaps, bounds, and due dates):
${
  deterministic.issues.length > 0
    ? JSON.stringify(deterministic.issues, null, 2)
    : 'All deterministic math, schedule overlap, time bound, guest-match, and checklist due-date checks PASSED.'
}

Perform your qualitative Layer B critique for risks code cannot catch:
- Weather & outdoor/hybrid contingency (if venueType is Outdoor or Hybrid)
- Safety, crowd flow, backup power/generator, first-aid, fire exits
- Venue capacity & registration queue bottlenecks for ${eventInput.guests} guests
- Realistic vendor lead times relative to ${eventInput.date}
- Dietary requirements & user special requests ("${eventInput.requirements || 'None'}")
- Presence of a 5%–10% Contingency Buffer in the budget

Return verdict "APPROVED" ONLY if the plan is genuinely safe, practical, and has zero blocking issues (and zero Layer A deterministic issues).
Otherwise return verdict "REJECTED" with concrete suggestedFix and affectedStep ("step-schedule", "step-budget", "step-checklist", or "step-logistics").`;

  const { data } = await aiClient({
    systemInstruction: cfg.prompt || DEFAULT_AGENT_CONFIG.devilsAdvocate.prompt,
    prompt,
    responseSchema: DEVILS_ADVOCATE_SCHEMA,
    temperature: cfg.temperature,
  });

  const llmIssues = Array.isArray(data?.issues)
    ? data.issues
        .filter((i) => i?.description)
        .map((issue) => ({
          severity: normalizeSeverity(issue.severity),
          category: String(issue.category || 'Operational Risk').trim(),
          description: String(issue.description || '').trim(),
          suggestedFix: String(issue.suggestedFix || 'Update the affected plan section.').trim(),
          affectedStep: normalizeAffectedStep(issue.affectedStep, issue.category, issue.description),
          source: 'llm',
        }))
    : [];

  const combinedIssues = dedupeIssues([...deterministic.issues, ...llmIssues]);

  // Deterministic violations always reject; otherwise respect LLM verdict + strictness calibration
  const rawVerdict = String(data?.verdict || '').toUpperCase().trim();
  const hasBlockingLlmIssue =
    strictness === 'strict'
      ? llmIssues.some((i) => i.severity === 'high' || i.severity === 'medium')
      : strictness === 'balanced'
      ? llmIssues.some((i) => i.severity === 'high')
      : false;

  const finalVerdict =
    deterministic.issues.length > 0 || rawVerdict === 'REJECTED' || hasBlockingLlmIssue
      ? 'REJECTED'
      : 'APPROVED';

  return {
    verdict: finalVerdict,
    summary: String(
      data?.summary ||
        (finalVerdict === 'APPROVED'
          ? 'All deterministic checks and qualitative risk audits passed.'
          : `Flagged ${combinedIssues.length} issue(s) requiring revision.`)
    ).trim(),
    issues: combinedIssues,
    deterministicIssues: deterministic.issues,
    llmIssues,
    skipped: false,
  };
}
