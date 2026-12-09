/**
 * Console verification harness for the Agent Trio orchestrator loop.
 * Simulates Mastermind -> Workhorse (Round 1 overspend) -> Devil's Advocate REJECT ->
 * Workhorse (Round 2 targeted revision of affected steps only) -> Devil's Advocate APPROVE.
 *
 * Run via: npm run test:orchestrator
 */
import { runOrchestration } from '../src/agents/orchestrator.js';
import { DEFAULT_TEMPLATES } from '../src/utils/constants.js';
import { DEFAULT_AGENT_CONFIG } from '../src/agents/prompts.js';

const eventInput = {
  eventType: 'College Fest',
  name: 'TechNova College Fest',
  date: '2027-02-15',
  budget: 80000,
  guests: 300,
  venueType: 'Hybrid',
  startTime: '08:30',
  endTime: '19:30',
  requirements: 'Vegetarian catering only, dual projector setup in Main Auditorium, 4 QR check-in desks.',
};

let budgetStepCalls = 0;

async function mockAiClient({ prompt }) {
  // 1. Mastermind decomposition
  if (prompt.includes('Decompose this event into clear, ordered execution steps')) {
    return {
      data: {
        summary: 'Structured TechNova College Fest into 4 ordered execution steps within ₹80,000.',
        steps: [
          {
            id: 'step-schedule',
            title: 'Schedule & Stage Transitions',
            assignedTo: 'workhorse',
            instructions: 'Build non-overlapping 08:30–19:30 flow for 300 guests.',
            dependsOn: [],
          },
          {
            id: 'step-budget',
            title: 'Allocate ₹80,000 Budget Split',
            assignedTo: 'workhorse',
            instructions: 'Split ₹80,000 across AV, Veg catering for 300 guests, prizes, decor, and 5% buffer.',
            dependsOn: ['step-schedule'],
          },
          {
            id: 'step-checklist',
            title: 'Build Phased Preparation Checklist',
            assignedTo: 'workhorse',
            instructions: 'Create before/day/after tasks with due dates before 2027-02-15.',
            dependsOn: ['step-schedule', 'step-budget'],
          },
          {
            id: 'step-logistics',
            title: 'Vendor, Safety & Power Notes',
            assignedTo: 'workhorse',
            instructions: 'Add silent generator backup and hybrid weather notes.',
            dependsOn: ['step-checklist'],
          },
        ],
      },
    };
  }

  // 2. Workhorse: Schedule
  if (prompt.includes('Step Output Domain: schedule')) {
    return {
      data: {
        summary: 'Sequenced 4 main blocks from 08:30 to 19:30 with 15-min AV buffers.',
        schedule: [
          { start: '08:30', end: '09:45', activity: 'Registration & QR Check-in', owner: 'Volunteer Lead', notes: '4 desks' },
          { start: '10:00', end: '12:30', activity: 'Keynote & Hackathon Kickoff', owner: 'Aarav Sharma', notes: 'Includes 15m AV test' },
          { start: '13:00', end: '14:15', activity: 'Staggered Lunch (3 Express Counters)', owner: 'Catering Lead', notes: 'Veg only for 300 guests' },
          { start: '17:30', end: '19:30', activity: 'Awards Ceremony & Live Band', owner: 'Stage Crew', notes: 'Silent generator standby' },
        ],
      },
    };
  }

  // 3. Workhorse: Budget (Round 1 deliberately overspends ₹86,000; Round 2 trims decor by ₹6,000 -> ₹80,000!)
  if (prompt.includes('Step Output Domain: budget')) {
    budgetStepCalls += 1;
    if (budgetStepCalls === 1) {
      return {
        data: {
          summary: 'Initial budget draft totaled ₹86,000 across 6 categories.',
          budget: [
            { category: 'Venue & AV Rig', percentage: 35, amount: 28000, notes: 'Dual projectors & mics' },
            { category: 'Veg Catering', percentage: 30, amount: 24000, notes: '₹80/plate × 300 guests' },
            { category: 'Prizes & Kits', percentage: 15, amount: 12000, notes: 'Top 3 teams + badges' },
            { category: 'Decor & Signage', percentage: 17, amount: 14000, notes: 'Full quad stage arch' },
            { category: 'Promo & Generator', percentage: 5, amount: 4000, notes: 'Posters + silent generator' },
            { category: 'Contingency Buffer', percentage: 5, amount: 4000, notes: '5% emergency reserve' },
          ],
        },
      };
    }

    return {
      data: {
        summary: 'Revised: cut Stage Decor by ₹6,000 so total equals exact ₹80,000 ceiling.',
        budget: [
          { category: 'Venue & AV Rig', percentage: 35, amount: 28000, notes: 'Dual projectors & mics' },
          { category: 'Veg Catering', percentage: 30, amount: 24000, notes: '₹80/plate × 300 guests' },
          { category: 'Prizes & Kits', percentage: 15, amount: 12000, notes: 'Top 3 teams + badges' },
          { category: 'Decor & Signage', percentage: 10, amount: 8000, notes: 'Reduced by ₹6,000 in Round 2' },
          { category: 'Promo & Generator', percentage: 5, amount: 4000, notes: 'Posters + silent generator' },
          { category: 'Contingency Buffer', percentage: 5, amount: 4000, notes: '5% emergency reserve' },
        ],
      },
    };
  }

  // 4. Workhorse: Checklist
  if (prompt.includes('Step Output Domain: checklist')) {
    return {
      data: {
        summary: 'Built phased before/day/after checklist with due dates prior to 15 Feb.',
        checklist: [
          { task: 'Confirm auditorium permit & college security clearance', phase: 'before', priority: 'High', dueDate: '2027-02-10' },
          { task: 'Book vegetarian food catering for 300 guests & water stations', phase: 'before', priority: 'High', dueDate: '2027-02-11' },
          { task: 'Book silent generator backup & first-aid kit', phase: 'before', priority: 'Med', dueDate: '2027-02-12' },
          { task: 'Test 4 QR check-in scanners and projectors at 08:00 AM', phase: 'day', priority: 'High', dueDate: '2027-02-15' },
          { task: 'Settle final catering & AV invoices', phase: 'after', priority: 'Low', dueDate: '2027-02-17' },
        ],
      },
    };
  }

  // 5. Workhorse: Logistics
  if (prompt.includes('Step Output Domain: logistics')) {
    return {
      data: {
        summary: 'Verified hybrid rain canopy standby and 3 express catering lines.',
        vendorNotes: [
          'Keep auditorium lobby open as rain fallback for Main Quad check-in desks.',
          'Run 3 parallel express vegetarian serving counters to clear 300 guests in 45 mins.',
        ],
        extraChecklist: [],
      },
    };
  }

  // 6. Devil's Advocate critique
  if (prompt.includes('DETERMINISTIC VALIDATOR RESULTS')) {
    const hasDeterministicErrors = prompt.includes('Overspending');
    if (hasDeterministicErrors) {
      return {
        data: {
          verdict: 'REJECTED',
          summary: 'Budget total ₹86,000 exceeds ₹80,000 cap by ₹6,000.',
          issues: [],
        },
      };
    }
    return {
      data: {
        verdict: 'APPROVED',
        summary: 'All timings, ₹80,000 ceiling, 5% buffer, veg catering, and backup power verified.',
        issues: [],
      },
    };
  }

  throw new Error(`Unhandled prompt in mockAiClient: ${prompt.slice(0, 80)}`);
}

console.log('=== Agent Trio Console Orchestrator Test ===\n');

const result = await runOrchestration({
  eventInput,
  template: DEFAULT_TEMPLATES['College Fest'],
  agentConfig: DEFAULT_AGENT_CONFIG,
  aiClient: mockAiClient,
  onEvent: (evt) => {
    console.log(`[EVENT] stage=${evt.stage} round=${evt.round}/${evt.maxRounds} | ${evt.statusMessage}`);
  },
});

console.log('\n=== Final Result ===');
console.log('Status:', result.status);
console.log('Revision Rounds:', result.revisionRounds);
console.log('Budget Step Calls:', budgetStepCalls);
console.log('Total Allocated INR:', result.budget.reduce((sum, b) => sum + b.amount, 0));
console.log('Risks Tracked:', result.risks.length);
console.log('\n=== Agent Log ===');
for (const entry of result.agentLog) {
  console.log(`[R${entry.round} | ${entry.timestamp}] ${entry.agent.toUpperCase()} (${entry.status}): ${entry.message}`);
}

if (result.status !== 'approved' || result.revisionRounds !== 2 || budgetStepCalls !== 2) {
  console.error('Unexpected orchestrator result!');
  process.exit(1);
}
console.log('\nPASS: Orchestrator loop ran end-to-end cleanly.');
