/**
 * Central application constants for Agent Trio.
 * Keep the Gemini Flash model name in ONE single constant so upgrades are instant.
 */

// Current Firebase AI Logic Gemini Developer API Flash model (verified live on promptwars-agent-trio)
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';

export const EVENT_TYPES = [
  { id: 'College Fest', label: 'College Fest', emoji: '🎓', icon: 'school' },
  { id: 'Workshop', label: 'Workshop', emoji: '🛠️', icon: 'handyman' },
  { id: 'Birthday Party', label: 'Birthday Party', emoji: '🎂', icon: 'cake' },
  { id: 'Wedding', label: 'Wedding', emoji: '💍', icon: 'celebration' },
  { id: 'Corporate Meetup', label: 'Corporate Meetup', emoji: '💼', icon: 'business_center' },
  { id: 'Other', label: 'Other', emoji: '✨', icon: 'auto_awesome' },
];

export const VENUE_TYPES = ['Indoor', 'Outdoor', 'Hybrid'];

export const AGENT_META = {
  mastermind: {
    id: 'mastermind',
    name: 'Mastermind',
    role: 'Strategist',
    subtitle: 'Event Architect',
    icon: 'explore',
    color: '#4F46E5',
    bgClass: 'bg-agent-mastermind',
    containerClass: 'bg-agent-mastermind-container text-on-agent-mastermind-container',
    softBgClass: 'bg-agent-mastermind-container/40',
  },
  workhorse: {
    id: 'workhorse',
    name: 'Workhorse',
    role: 'Builder',
    subtitle: 'Budget & Ops',
    icon: 'handyman',
    color: '#0D9488',
    bgClass: 'bg-agent-workhorse',
    containerClass: 'bg-agent-workhorse-container text-on-agent-workhorse-container',
    softBgClass: 'bg-agent-workhorse-container/40',
  },
  devilsAdvocate: {
    id: 'devilsAdvocate',
    name: "Devil's Advocate",
    role: 'Risk Auditor',
    subtitle: 'Risk Auditor',
    icon: 'policy',
    color: '#EA580C',
    bgClass: 'bg-agent-advocate',
    containerClass: 'bg-agent-advocate-container text-on-agent-advocate-container',
    softBgClass: 'bg-agent-advocate-container/40',
  },
};

export const BUDGET_CHART_COLORS = [
  '#4F46E5', // Primary indigo
  '#14B8A6', // Secondary teal
  '#F59E0B', // Amber warning
  '#EA580C', // Red-orange advocate
  '#64748B', // Slate outline
  '#22C55E', // Green approved/buffer
  '#8B5CF6', // Violet fallback
  '#0EA5E9', // Sky fallback
];

export const PLAN_STATUS = {
  DRAFT: 'draft',
  REVIEWING: 'reviewing',
  NEEDS_FIX: 'needs_fix',
  APPROVED: 'approved',
  APPROVED_WITH_WARNINGS: 'approved_with_warnings',
};

export const STRICTNESS_LEVELS = ['lenient', 'balanced', 'strict'];

// Minimum plausible INR per-guest thresholds by event type (used in PlanEvent hint + validators.js)
export const EVENT_BUDGET_THRESHOLDS = {
  'College Fest': { minPerGuest: 100, tightPerGuest: 250, essentials: ['food', 'permission', 'av', 'first-aid'] },
  Workshop: { minPerGuest: 150, tightPerGuest: 350, essentials: ['av', 'wifi', 'materials'] },
  'Birthday Party': { minPerGuest: 200, tightPerGuest: 450, essentials: ['venue', 'food', 'cake'] },
  Wedding: { minPerGuest: 500, tightPerGuest: 1200, essentials: ['venue', 'catering', 'decor', 'invitations'] },
  'Corporate Meetup': { minPerGuest: 250, tightPerGuest: 600, essentials: ['venue', 'av', 'refreshments', 'registration'] },
  Other: { minPerGuest: 100, tightPerGuest: 250, essentials: ['venue', 'schedule', 'contingency'] },
};

export const DEFAULT_TEMPLATES = {
  'College Fest': {
    id: 'College Fest',
    eventType: 'College Fest',
    budgetSplit: {
      'Venue & AV': 35,
      'Food & Water': 30,
      'Prizes & Kits': 15,
      'Decor & Signage': 10,
      'Promo & Ops': 5,
      'Contingency Buffer': 5,
    },
    defaultChecklist: [
      'Confirm auditorium permit & college security clearance',
      'Book catering vendor & confirm food hygiene/water stations',
      'Reserve silent generator & test AV sound rig',
      'Prepare first-aid kit & volunteer emergency contacts',
      'Set up QR check-in desks & participant badges',
    ],
    typicalDurationHours: 11,
    notes: 'High footfall campus event; reserve at least 5% buffer, 15-min stage transitions, and staggered lunch counters.',
  },
  Workshop: {
    id: 'Workshop',
    eventType: 'Workshop',
    budgetSplit: {
      'Room & Wi-Fi': 30,
      'Snacks & Coffee': 35,
      'Print & Kits': 25,
      'Contingency Buffer': 10,
    },
    defaultChecklist: [
      'Verify venue Wi-Fi capacity & bandwidth for all participants',
      'Test projector, HDMI/USB-C adapters & backup mics',
      'Pack power extension strips for every table',
      'Print workshop handouts & attendee name badges',
      'Confirm refreshments & dietary meal counts',
    ],
    typicalDurationHours: 6,
    notes: 'Hands-on learning session; prioritize reliable internet, seating power sockets, and clear break timings.',
  },
  'Birthday Party': {
    id: 'Birthday Party',
    eventType: 'Birthday Party',
    budgetSplit: {
      'Venue Rental': 25,
      'Food & Cake': 40,
      'Decor & Music': 20,
      'Return Gifts': 10,
      'Contingency Buffer': 5,
    },
    defaultChecklist: [
      'Confirm venue reservation & deposit receipt',
      'Order custom birthday cake & confirm delivery slot',
      'Finalize catering menu & vegetarian/allergy counts',
      'Prepare playlist, Bluetooth speaker & backdrop decor',
      'Pack return favors & candles/lighter kit',
    ],
    typicalDurationHours: 4,
    notes: 'Intimate celebration; lock venue confirmation and cake cold-storage early.',
  },
  Wedding: {
    id: 'Wedding',
    eventType: 'Wedding',
    budgetSplit: {
      'Venue & Mandap': 30,
      'Catering & Feast': 35,
      'Decor & Floral': 15,
      'Photography & AV': 10,
      'Invitations & Logistics': 5,
      'Contingency Buffer': 5,
    },
    defaultChecklist: [
      'Lock banquet/mandap venue contract & rain backup',
      'Finalize multi-course catering menu & tasting approval',
      'Confirm florist, stage decor & lighting vendor schedule',
      'Book photographer/videographer & send shot list',
      'Send invitations & coordinate guest shuttle/parking',
    ],
    typicalDurationHours: 10,
    notes: 'Multi-ceremony milestone event; vendor lead times and weather contingency are critical.',
  },
  'Corporate Meetup': {
    id: 'Corporate Meetup',
    eventType: 'Corporate Meetup',
    budgetSplit: {
      'Venue & Conference AV': 35,
      'Food & Networking Drinks': 35,
      'Badges & Swag': 15,
      'Speaker & Ops': 10,
      'Contingency Buffer': 5,
    },
    defaultChecklist: [
      'Confirm conference venue & AV technician on-site',
      'Test livestream/slides & lapel microphones',
      'Finalize registration badge printing & check-in list',
      'Confirm networking refreshments & dietary labels',
      'Send speaker agenda & parking instructions',
    ],
    typicalDurationHours: 5,
    notes: 'Professional networking meetup; crisp registration flow, reliable AV, and labeled vegetarian/vegan catering matter most.',
  },
};
