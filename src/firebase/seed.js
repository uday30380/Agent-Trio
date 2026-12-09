import { DEFAULT_TEMPLATES } from '../utils/constants.js';
import { DEFAULT_AGENT_CONFIG } from '../agents/prompts.js';
import { saveAgentConfig, saveAllTemplates } from './db.js';

/**
 * Seed default event templates (College Fest, Workshop, Birthday Party,
 * Wedding, Corporate Meetup) and default config/agents into Firestore.
 * Called from the Admin Dashboard / Templates / Agent Settings "Seed defaults" action
 * or standalone admin scripts.
 */
export async function seedDefaults() {
  await saveAllTemplates(DEFAULT_TEMPLATES);
  await saveAgentConfig(DEFAULT_AGENT_CONFIG);
  return {
    templatesSeeded: Object.keys(DEFAULT_TEMPLATES),
    agentConfigSeeded: true,
  };
}
