import { Schema } from 'firebase/ai';
import { generateStructuredJson } from '../firebase/ai.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';

export const SCHEDULE_STEP_SCHEMA = Schema.object({
  properties: {
    summary: Schema.string(),
    schedule: Schema.array({
      items: Schema.object({
        properties: {
          start: Schema.string(),
          end: Schema.string(),
          activity: Schema.string(),
          owner: Schema.string(),
          notes: Schema.string(),
        },
      }),
    }),
  },
});

export const BUDGET_STEP_SCHEMA = Schema.object({
  properties: {
    summary: Schema.string(),
    budget: Schema.array({
      items: Schema.object({
        properties: {
          category: Schema.string(),
          percentage: Schema.number(),
          amount: Schema.number(),
          notes: Schema.string(),
        },
      }),
    }),
  },
});

export const CHECKLIST_STEP_SCHEMA = Schema.object({
  properties: {
    summary: Schema.string(),
    checklist: Schema.array({
      items: Schema.object({
        properties: {
          task: Schema.string(),
          phase: Schema.enumString({ enum: ['before', 'day', 'after'] }),
          priority: Schema.enumString({ enum: ['High', 'Med', 'Low'] }),
          dueDate: Schema.string(),
        },
      }),
    }),
  },
});

export const LOGISTICS_STEP_SCHEMA = Schema.object({
  properties: {
    summary: Schema.string(),
    vendorNotes: Schema.array({
      items: Schema.string(),
    }),
    extraChecklist: Schema.array({
      items: Schema.object({
        properties: {
          task: Schema.string(),
          phase: Schema.enumString({ enum: ['before', 'day', 'after'] }),
          priority: Schema.enumString({ enum: ['High', 'Med', 'Low'] }),
          dueDate: Schema.string(),
        },
      }),
    }),
  },
  optionalProperties: ['extraChecklist'],
});

/**
 * Topologically sort steps according to dependsOn[] while preserving Mastermind's order.
 */
export function topologicalSortSteps(steps) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const visited = new Set();
  const visiting = new Set();
  const sorted = [];

  function visit(step) {
    if (!step || visited.has(step.id)) return;
    if (visiting.has(step.id)) return; // Break any accidental cycle safely
    visiting.add(step.id);
    for (const depId of step.dependsOn || []) {
      if (byId.has(depId)) {
        visit(byId.get(depId));
      }
    }
    visiting.delete(step.id);
    visited.add(step.id);
    sorted.push(step);
  }

  for (const step of steps) {
    visit(step);
  }
  return sorted;
}

export function classifyStepKind(step) {
  const text = `${step?.id || ''} ${step?.title || ''} ${step?.instructions || ''}`.toLowerCase();
  if (/budget|cost|allocat|spend|rupee|split/.test(text) && !/checklist|schedule/.test(step?.id || '')) {
    return 'budget';
  }
  if (/schedule|timeline|agenda|run-of-show|flow/.test(text) && !/checklist|budget/.test(step?.id || '')) {
    return 'schedule';
  }
  if (/checklist|tasks|prep/.test(text) && !/budget|schedule/.test(step?.id || '')) {
    return 'checklist';
  }
  if (/vendor|logistic|safety|note|contingenc/.test(text)) {
    return 'logistics';
  }
  // Fallback by id hints
  if (String(step?.id).includes('schedule')) return 'schedule';
  if (String(step?.id).includes('budget')) return 'budget';
  if (String(step?.id).includes('checklist')) return 'checklist';
  return 'logistics';
}

function getSchemaForKind(kind) {
  switch (kind) {
    case 'schedule':
      return SCHEDULE_STEP_SCHEMA;
    case 'budget':
      return BUDGET_STEP_SCHEMA;
    case 'checklist':
      return CHECKLIST_STEP_SCHEMA;
    default:
      return LOGISTICS_STEP_SCHEMA;
  }
}

function normalizePhase(phase) {
  const p = String(phase || 'before').toLowerCase().trim();
  if (p.includes('day') || p === 'during') return 'day';
  if (p.includes('after') || p.includes('post')) return 'after';
  return 'before';
}

function normalizePriority(priority) {
  const p = String(priority || 'Med').toLowerCase().trim();
  if (p.startsWith('h')) return 'High';
  if (p.startsWith('l')) return 'Low';
  return 'Med';
}

function normalizeChecklistItems(items) {
  if (!Array.isArray(items)) return [];
  return items.map((item, idx) => ({
    id: item.id || `chk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    task: String(item?.task || '').trim(),
    phase: normalizePhase(item?.phase),
    priority: normalizePriority(item?.priority),
    dueDate: String(item?.dueDate || '').trim(),
    done: Boolean(item?.done),
  }));
}

/**
 * Execute Workhorse steps in dependency order.
 * On initial run, runs all steps; on revision rounds, runs ONLY the affectedSteps
 * together with the Devil's Advocate issues and merges updated sections into the draft.
 */
export async function runWorkhorse({
  eventInput,
  template,
  steps,
  agentConfig = DEFAULT_AGENT_CONFIG,
  previousDraft = null,
  revisionIssues = [],
  affectedStepIds = null,
  onStepComplete,
  aiClient = generateStructuredJson,
}) {
  const cfg = agentConfig?.workhorse || DEFAULT_AGENT_CONFIG.workhorse;
  const orderedSteps = topologicalSortSteps(steps);

  const stepsToRun =
    Array.isArray(affectedStepIds) && affectedStepIds.length > 0
      ? orderedSteps.filter((s) => affectedStepIds.includes(s.id))
      : orderedSteps;

  // Ensure if filter matched nothing due to unexpected step IDs, we fall back gracefully to matching domain steps
  const targetSteps = stepsToRun.length > 0 ? stepsToRun : orderedSteps;

  const workingDraft = {
    schedule: Array.isArray(previousDraft?.schedule) ? [...previousDraft.schedule] : [],
    budget: Array.isArray(previousDraft?.budget) ? [...previousDraft.budget] : [],
    checklist: Array.isArray(previousDraft?.checklist) ? [...previousDraft.checklist] : [],
    vendorNotes: Array.isArray(previousDraft?.vendorNotes) ? [...previousDraft.vendorNotes] : [],
  };

  if (cfg.enabled === false) {
    return {
      draft: workingDraft,
      stepSummaries: ['Workhorse skipped by admin configuration.'],
      skipped: true,
    };
  }

  const stepSummaries = [];

  for (const step of targetSteps) {
    const kind = classifyStepKind(step);
    const stepIssues = revisionIssues.filter(
      (issue) => !issue.affectedStep || issue.affectedStep === step.id || classifyStepKind({ id: issue.affectedStep }) === kind
    );

    const priorContext = {
      schedule: workingDraft.schedule,
      budget: workingDraft.budget,
      checklist: workingDraft.checklist,
    };

    const prompt = `CURRENT STEP TO EXECUTE:
ID: ${step.id}
Title: ${step.title}
Instructions: ${step.instructions}
Step Output Domain: ${kind}

EVENT BRIEF:
${JSON.stringify(eventInput, null, 2)}

ADMIN TEMPLATE DEFAULTS:
${JSON.stringify(template || {}, null, 2)}

OUTPUTS ALREADY BUILT BY PRIOR DEPENDENCIES:
${JSON.stringify(priorContext, null, 2)}

${
  stepIssues.length > 0
    ? `REVISION FIXES REQUIRED BY DEVIL'S ADVOCATE (MUST RESOLVE ALL OF THESE):
${JSON.stringify(stepIssues, null, 2)}`
    : ''
}

SPECIFIC RULES FOR THIS "${kind}" STEP:
${
  kind === 'schedule'
    ? `- Use 24-hour "HH:MM" strings for start and end.
- Every block MUST stay inside ${eventInput.startTime} to ${eventInput.endTime}.
- Zero overlapping times. Include 10–15 min buffer transitions before key stage/AV blocks.`
    : kind === 'budget'
    ? `- Every row needs {category, percentage, amount, notes} with strictly positive integers (> 0).
- Total of all "amount" values MUST equal ₹${eventInput.budget} (exact or within 2% below, NEVER over ₹${eventInput.budget}).
- Include a "Contingency Buffer" row of 5%–10%.
- Any catering/food row notes MUST reflect ${eventInput.guests} guests.`
    : kind === 'checklist'
    ? `- Every item needs {task, phase ("before"|"day"|"after"), priority ("High"|"Med"|"Low"), dueDate ("YYYY-MM-DD")}.
- ALL "before" items MUST have dueDate strictly BEFORE ${eventInput.date}.
- "day" items should have dueDate = ${eventInput.date}.
- Include all essentials for ${eventInput.eventType} and any fixes flagged (e.g. generators, permits, food, weather backup).`
    : `- Return practical vendorNotes (3–6 concise actionable bullet strings) and optional extraChecklist items (with dueDate strictly before ${eventInput.date} for "before" items) addressing weather, safety, capacity, and vendor lead times.`
}`;

    const { data } = await aiClient({
      systemInstruction: cfg.prompt || DEFAULT_AGENT_CONFIG.workhorse.prompt,
      prompt,
      responseSchema: getSchemaForKind(kind),
      temperature: cfg.temperature,
    });

    if (kind === 'schedule' && Array.isArray(data?.schedule)) {
      workingDraft.schedule = data.schedule.map((slot) => ({
        start: String(slot?.start || '').trim(),
        end: String(slot?.end || '').trim(),
        activity: String(slot?.activity || '').trim(),
        owner: String(slot?.owner || 'Coordinator').trim(),
        notes: String(slot?.notes || '').trim(),
      }));
    } else if (kind === 'budget' && Array.isArray(data?.budget)) {
      workingDraft.budget = data.budget.map((row) => ({
        category: String(row?.category || 'Other').trim(),
        percentage: Math.round(Number(row?.percentage) || 0),
        amount: Math.round(Number(row?.amount) || 0),
        notes: String(row?.notes || '').trim(),
      }));
    } else if (kind === 'checklist' && Array.isArray(data?.checklist)) {
      workingDraft.checklist = normalizeChecklistItems(data.checklist);
    } else if (kind === 'logistics') {
      if (Array.isArray(data?.vendorNotes)) {
        workingDraft.vendorNotes = data.vendorNotes.map((n) => String(n).trim()).filter(Boolean);
      }
      if (Array.isArray(data?.extraChecklist) && data.extraChecklist.length > 0) {
        const existingTasks = new Set(workingDraft.checklist.map((c) => c.task.toLowerCase()));
        const additions = normalizeChecklistItems(data.extraChecklist).filter(
          (c) => c.task && !existingTasks.has(c.task.toLowerCase())
        );
        workingDraft.checklist = [...workingDraft.checklist, ...additions];
      }
    }

    const summary = String(data?.summary || `Completed ${step.title}`).trim();
    stepSummaries.push(summary);
    if (typeof onStepComplete === 'function') {
      await onStepComplete({ step, kind, summary, draft: workingDraft });
    }
  }

  return {
    draft: workingDraft,
    stepSummaries,
    skipped: false,
  };
}
