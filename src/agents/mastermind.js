import { Schema } from 'firebase/ai';
import { generateStructuredJson } from '../firebase/ai.js';
import { DEFAULT_AGENT_CONFIG } from './prompts.js';

export const MASTERMIND_SCHEMA = Schema.object({
  properties: {
    summary: Schema.string(),
    steps: Schema.array({
      items: Schema.object({
        properties: {
          id: Schema.string(),
          title: Schema.string(),
          assignedTo: Schema.string(),
          instructions: Schema.string(),
          dependsOn: Schema.array({
            items: Schema.string(),
          }),
        },
      }),
    }),
  },
});

function buildFallbackSteps(eventInput, template) {
  const splitText = Object.entries(template?.budgetSplit || {})
    .map(([k, v]) => `${k} (${v}%)`)
    .join(', ');

  return {
    summary: `Decomposed ${eventInput.name || eventInput.eventType} into 4 sequenced execution steps within ₹${Number(eventInput.budget).toLocaleString('en-IN')}.`,
    steps: [
      {
        id: 'step-schedule',
        title: 'Build Event Schedule & Time Buffers',
        assignedTo: 'workhorse',
        instructions: `Create a non-overlapping schedule for ${eventInput.guests} guests between ${eventInput.startTime} and ${eventInput.endTime} with 15-minute AV/transition buffers.`,
        dependsOn: [],
      },
      {
        id: 'step-budget',
        title: `Allocate ₹${Number(eventInput.budget).toLocaleString('en-IN')} Budget Split`,
        assignedTo: 'workhorse',
        instructions: `Split exactly ₹${eventInput.budget} across ${splitText || 'Venue, Catering, Logistics, and 5–10% Contingency Buffer'} for ${eventInput.guests} guests. Never exceed ₹${eventInput.budget}.`,
        dependsOn: ['step-schedule'],
      },
      {
        id: 'step-checklist',
        title: 'Build Phased Preparation Checklist',
        assignedTo: 'workhorse',
        instructions: `Generate before/day/after checklist tasks for a ${eventInput.eventType} on ${eventInput.date}. All "before" dueDates must precede ${eventInput.date}. Include: ${(template?.defaultChecklist || []).join('; ')}.`,
        dependsOn: ['step-schedule', 'step-budget'],
      },
      {
        id: 'step-logistics',
        title: 'Vendor, Safety & Venue Contingency Notes',
        assignedTo: 'workhorse',
        instructions: `Finalize practical vendor lead times, ${eventInput.venueType} weather/power contingencies, and special requirements: ${eventInput.requirements || 'None'}.`,
        dependsOn: ['step-schedule', 'step-budget', 'step-checklist'],
      },
    ],
  };
}

function normalizeMastermindResult(raw, eventInput, template) {
  const fallback = buildFallbackSteps(eventInput, template);
  const rawSteps = Array.isArray(raw?.steps) && raw.steps.length >= 3 ? raw.steps : fallback.steps;

  const normalized = rawSteps.map((step, index) => ({
    id: String(step?.id || `step-${index + 1}`).trim(),
    title: String(step?.title || `Step ${index + 1}`).trim(),
    assignedTo: 'workhorse',
    instructions: String(step?.instructions || '').trim(),
    dependsOn: Array.isArray(step?.dependsOn) ? step.dependsOn.map(String) : [],
  }));

  // Ensure the 4 core domains exist cleanly so Workhorse & Devil's Advocate always have crisp targets
  const hasSchedule = normalized.some((s) => /schedule|timeline|flow/i.test(`${s.id} ${s.title}`));
  const hasBudget = normalized.some((s) => /budget|cost|split/i.test(`${s.id} ${s.title}`));
  const hasChecklist = normalized.some((s) => /check|task|prep/i.test(`${s.id} ${s.title}`));
  const hasLogistics = normalized.some((s) => /vendor|logistic|risk|note|safety/i.test(`${s.id} ${s.title}`));

  if (!hasSchedule) normalized.unshift(fallback.steps[0]);
  if (!hasBudget) normalized.push(fallback.steps[1]);
  if (!hasChecklist) normalized.push(fallback.steps[2]);
  if (!hasLogistics) normalized.push(fallback.steps[3]);

  return {
    summary: String(raw?.summary || fallback.summary).trim(),
    steps: normalized,
  };
}

/**
 * Run the Mastermind agent to decompose the event into dependency-ordered steps.
 */
export async function runMastermind({
  eventInput,
  template,
  agentConfig = DEFAULT_AGENT_CONFIG,
  aiClient = generateStructuredJson,
}) {
  const cfg = agentConfig?.mastermind || DEFAULT_AGENT_CONFIG.mastermind;

  if (cfg.enabled === false) {
    return {
      ...buildFallbackSteps(eventInput, template),
      skipped: true,
    };
  }

  const prompt = `EVENT BRIEF:
${JSON.stringify(eventInput, null, 2)}

ADMIN EVENT TEMPLATE (${eventInput.eventType}):
${JSON.stringify(template || {}, null, 2)}

Decompose this event into clear, ordered execution steps assigned to "workhorse".
Make sure steps cover:
1. "step-schedule" (schedule within ${eventInput.startTime}–${eventInput.endTime})
2. "step-budget" (budget split totaling exactly ₹${eventInput.budget} including 5–10% Contingency Buffer)
3. "step-checklist" (before/day/after tasks with before dueDates strictly before ${eventInput.date})
4. "step-logistics" (vendor, venueType=${eventInput.venueType}, safety & contingency notes)`;

  const { data } = await aiClient({
    systemInstruction: cfg.prompt || DEFAULT_AGENT_CONFIG.mastermind.prompt,
    prompt,
    responseSchema: MASTERMIND_SCHEMA,
    temperature: cfg.temperature,
  });

  return {
    ...normalizeMastermindResult(data, eventInput, template),
    skipped: false,
  };
}
