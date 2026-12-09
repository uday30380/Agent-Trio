# Agent Trio: AI Event Planner

**Three AI agents. One plan you can actually trust.**

Organising a college fest, workshop, birthday party, wedding, or corporate meetup requires juggling tight schedules, fixed budgets, and dozens of time-sensitive tasks. **A single AI prompt drafts fast, but silently misses overspending, clashing timings, and forgotten essentials.**

**Agent Trio** fixes this by pairing **Mastermind**, **Workhorse**, and **Devil's Advocate** inside a real-time orchestrated workflow backed by deterministic TypeScript-free JavaScript validators, live **Gemini Flash** structured JSON intelligence (`firebase/ai`), interactive **3D venue visualization**, and full admin governance.

- **Live Web App:** https://promptwars-agent-trio.web.app
- **Admin Login Portal:** https://promptwars-agent-trio.web.app/admin/login
- **GitHub Repository:** https://github.com/uday30380/Agent-Trio

---

## Jury Demo Access

Judges and reviewers can sign into both the user planner and the restricted **Admin Operations Console** directly on the live deployment:

- **Main App URL:** https://promptwars-agent-trio.web.app
- **Admin Login Page:** https://promptwars-agent-trio.web.app/admin/login
- **Demo Admin Email:** `agentai@admin.com`
- **Demo Admin Password:** ``agent12@``

> **What judges can inspect inside `/admin`:**
> 1. **Dashboard (`/admin`):** Platform plan volume, registered user count, average revision rounds, approval rate charts (`recharts`), top flagged risk categories, and one-click **Seed defaults**.
> 2. **All Plans (`/admin/plans`):** Searchable plan registry with full round-by-round agent conversation log drawer inspector and deletion controls.
> 3. **Users (`/admin/users`):** Organizer directory with saved plan counts and admin role promotion/demotion.
> 4. **Event Templates (`/admin/templates`):** Live budget split sliders (validated to sum to `100%`), default checklist items, typical hours, and notes per event type.
> 5. **Agent Settings (`/admin/agents`):** Live system prompt editor, temperature sliders, agent enable/disable toggles, max revision rounds (`1–5`), and Devil's Advocate strictness (`lenient` / `balanced` / `strict`).
> 6. **Issue Analytics (`/admin/analytics`):** Breakdown of recurring mistakes caught by Devil's Advocate across event types.

---

## What the Application Does

1. **Structured Event Brief & Live Preflight (`/plan`):**
   - Users enter **Event Type** (`College Fest`, `Workshop`, `Birthday Party`, `Wedding`, `Corporate Meetup`, `Other`), **Event Name**, **Date** (strictly future), **Total Budget** (`₹` INR), **Number of Guests**, **Venue Type** (`Indoor`, `Outdoor`, `Hybrid`), **Start / End Time**, and **Special Requirements**.
   - Shows a live **Estimated Cost per Guest** badge with event-type thresholds (`Healthy`, `Tight`, or `Low budget` warning), one-click event presets, admin template split preview, and an interactive **3D Venue Twin**.
2. **Real-Time 3-Agent Orchestration Workspace (`/workspace`):**
   - Live 5-stage progress stepper (`1. Planning` → `2. Building` → `3. Reviewing` → `4. Fixing` → `5. Approved`), individual status chips for all three agents, live dependency graph cards, three-pillar catch counters (**Overspending**, **Clashing Timings**, **Forgotten Items**), scrolling conversation feed, and collapsible Issues panel.
   - Auto-saves the finalized plan to Cloud Firestore and redirects to the interactive plan dossier.
3. **Practical, Checked & Ready-to-Use Event Plan (`/plan/:id`):**
   - **Schedule Tab:** Chronological run-of-show timeline with owner filtering, 12-hour formatted timings, and transition/AV soundcheck buffers.
   - **Budget Tab:** Interactive **Recharts** donut chart, per-category INR breakdown table with Indian digit grouping (`₹1,20,000`), per-guest cost column, 5–10% Contingency Buffer highlight, and Remaining Margin tracker.
   - **Checklist Tab:** Phased task board (`Before event`, `On the day`, `After`) with priority filters (`High`, `Med`, `Low`), interactive checkboxes persisted live to Firestore, custom task creation (preventing invalid due dates), and progress bar.
   - **Risk Report Tab:** Three-Pillar Safety Scorecard, live **Re-run Code Audit** button, resolved vs. unresolved risks badge cards, and the complete Mastermind / Workhorse / Devil's Advocate audit trail.
   - **Exports & Iteration:** **Download PDF** (multi-section A4 dossier via `jsPDF` + `html2canvas` plus print CSS), **Copy share text**, **Edit brief**, **3D Venue Twin** toggle, and **Regenerate**.
4. **Portfolio Management (`/plans`):**
   - Portfolio summary strip, search, event-type & status filters, sorting (newest, soonest, highest budget, checklist progress), one-click brief cloning, and confirmation-guarded deletion.

---

## AI Model & Multi-Agent Architecture

### Model & SDK Configuration
- **SDK:** Firebase AI Logic SDK (`import { ... } from 'firebase/ai'`) using **`GoogleAIBackend()`** (no Gemini API keys are stored in frontend source code).
- **Single Config Constant:** `export const GEMINI_MODEL = 'gemini-3.5-flash-lite'` in [`src/utils/constants.js`](src/utils/constants.js) — keeps model upgrades in one place.
- **Structured JSON Outputs:** Every LLM call uses `responseMimeType: 'application/json'` paired with strict typed schemas built using Firebase AI Logic's `Schema.object()`, `Schema.array()`, `Schema.enumString()`, `Schema.string()`, and `Schema.number()`.
- **Runtime Config Loading:** Custom system prompts, temperatures, enabled toggles, `maxRounds`, and `strictness` are stored in Firestore `config/agents` and editable live from `/admin/agents` without redeploying.
- **Fault Tolerance (`src/firebase/ai.js`):**
  - Retries once cleanly if JSON parsing fails (plus fallback JSON object extraction).
  - Automatically retries without `temperature` if a model endpoint rejects sampling parameters (`400`).
  - Translates `401` (App Check), `403` (AI API disabled), and `429` (rate limit / Free Tier quota exceeded) into actionable guidance, paired with an optional **Run Demo Preview** deterministic simulation in `/workspace`.

### How the Three Agents Work Together

```mermaid
flowchart LR
  User["User Brief + Admin Template"] --> Orch["Orchestrator (orchestrator.js)"]
  Orch -->|"1. Decompose workstreams"| MM["Mastermind (Indigo · #4F46E5)"]
  MM -->|"steps[] with dependsOn[]"| WH["Workhorse (Teal · #14B8A6)"]
  WH -->|"Draft: schedule, budget, checklist, notes"| LayerA["Devil's Advocate · Layer A\nDeterministic Checks (validators.js)"]
  LayerA -->|"Deterministic flags + draft"| LayerB["Devil's Advocate · Layer B\nGemini Flash Qualitative Audit"]
  LayerB -->|"REJECTED (round < maxRounds)\nOnly affectedStep IDs + issues[]"| WH
  LayerB -->|"APPROVED or maxRounds reached\n(approved_with_warnings)"| DB["Cloud Firestore (plans + issueStats)"]
  DB --> UI["PlanView · PDF · Admin Analytics"]
```

| Agent | Role & Color | Input | Output Schema & Guarantees |
|---|---|---|---|
| **Mastermind** (`src/agents/mastermind.js`) | **Strategist** (`#4F46E5`) | Event brief + Firestore event template | Dependency-ordered `steps[]` (`step-schedule`, `step-budget`, `step-checklist`, `step-logistics`) with `dependsOn[]` links |
| **Workhorse** (`src/agents/workhorse.js`) | **Builder** (`#0D9488`) | Assigned steps sorted topologically + prior step outputs + (on fixes) Devil's Advocate issues | Executes each step cleanly into `schedule[]`, `budget[]`, `checklist[]`, and `vendorNotes[]`; re-runs **only affected steps** on revisions |
| **Devil's Advocate** (`src/agents/devilsAdvocate.js` & `src/agents/validators.js`) | **Risk Auditor** (`#EA580C`) | Complete Workhorse draft + brief + admin `strictness` | **Layer A (Pure Code):** budget ceiling (`<= 100%` and within `2%` below), positive amounts, zero schedule overlaps, within start/end bounds, plausible `₹/guest`, guest-catering quantity match, event-type essentials, `"before"` due dates strictly before event date.<br>**Layer B (Gemini Flash):** checks weather/rain backups (`Outdoor`/`Hybrid`), backup silent generator power, crowd queues, vendor lead times, dietary requests, and `5–10%` contingency buffer. Returns `APPROVED` or `REJECTED` + `issues[]` |

If `maxRounds` (default `3`) is reached without full approval, the orchestrator saves the plan with status `approved_with_warnings` and surfaces every unresolved issue inside the **Risk Report** tab.

---

## Everything Included in This Build

### Interactive 3D Storytelling & Craft
- **`StoryScene3D.jsx` (`three`):** Interactive WebGL architectural venue diorama rendered across Landing, Login, Plan Event, Agent Workspace, and Plan View (togglable 3D Venue Twin). Animates **5 story chapters**:
  1. Stage & dual-screen architectural footprint (*Mastermind*)
  2. Dynamic guest seating pods scaled to guest count, QR check-in desks & catering counters (*Workhorse*)
  3. Sweeping red-orange risk scan ring & hazard beacons over missing backup power & bottlenecks (*Devil's Advocate*)
  4. Animated silent generator drop-in, 3rd express lunch counter, and translucent weather canopy for `Outdoor`/`Hybrid` venues (*Targeted Remediation*)
  5. Emerald verification ring (*Approved*)
- **`Motion3D.jsx`:** `ScrollReveal3D` (IntersectionObserver depth transitions honoring `prefers-reduced-motion`) and `TiltCard` pointer-tracked 3D elevation cards.

### Complete Tech Stack
- **Frontend:** React 18 (JavaScript only — no TypeScript), Vite 6, React Router v6, Tailwind CSS v3 (`@tailwindcss/forms`)
- **Backend & AI:** Firebase Authentication (Google + Email/Password), Cloud Firestore, Firebase Hosting, Firebase AI Logic (`firebase/ai` → Gemini Flash `gemini-3.5-flash-lite`)
- **Visualizations & Export:** Three.js (`three`), Recharts (`PieChart`, `LineChart`, `BarChart`), `jsPDF` + `html2canvas` + `@media print` CSS
- **Testing & Security:** Vitest (`validators.test.js`, `orchestrator.test.js`), standalone console orchestrator harness (`scripts/test-orchestrator.mjs`), strict field-level `firestore.rules`, composite `firestore.indexes.json`

### Folder Structure

```text
PROMPTWARS/
├── .env.example                 # Environment variable template (never commit .env.local)
├── eslint.config.js             # ESLint 9 + React Hooks + JSX quality enforcement
├── firebase.json                # Hosting SPA rewrites, security headers, firestore rules & indexes
├── firestore.indexes.json       # Composite index for userId + createdAt plan queries
├── firestore.rules              # RBAC, owner isolation, strict schema & role-escalation locks
├── scripts/
│   └── test-orchestrator.mjs    # Standalone console verification of multi-round revision loop
└── src/
    ├── agents/
    │   ├── mastermind.js        # Step decomposition & normalization
    │   ├── workhorse.js         # Topological step execution & targeted revision patching
    │   ├── devilsAdvocate.js    # Layer A deterministic + Layer B Gemini critique
    │   ├── orchestrator.js      # Real-time event-emitting collaboration loop
    │   ├── demoClient.js        # Isolated offline Demo Preview agent simulation
    │   ├── prompts.js           # Role prompts, constraints, good/bad JSON examples
    │   ├── validators.js        # Pure deterministic verification & pillar categorization
    │   ├── validators.test.js   # Vitest deterministic validator tests
    │   ├── agents.test.js       # Vitest Mastermind/Workhorse/Devil's Advocate unit tests
    │   └── orchestrator.test.js # Vitest orchestration revision & max-rounds tests
    ├── components/              # AppShell, Navbar, AgentCard, BudgetDonut, ChecklistSection,
    │                            # PlanReportDocument, Timeline, Scene3D, StoryScene3D, Motion3D,
    │                            # ConfirmDialog, ErrorBoundary, Icons, Skeletons, StatusBadge,
    │                            # Toast & ui.test.jsx component tests
    ├── context/                 # AuthContext.jsx & AgentConfigContext.jsx
    ├── firebase/                # config.js, auth.js, db.js, ai.js, ai.test.js, seed.js
    ├── pages/
    │   ├── Landing.jsx          # Hero 3D twin, Single AI vs Trio inspector, 3 failure pillars
    │   ├── Login.jsx            # Google + Email/Password login, signup, reset + admin link
    │   ├── PlanEvent.jsx        # Validated event brief + live ₹/guest & 3D preflight
    │   ├── AgentWorkspace.jsx   # Live stepper, 3 agent cards, DAG steps, log feed & Demo Preview
    │   ├── PlanView.jsx         # Schedule, Budget Donut, Persisted Checklist, Risk Report, PDF
    │   ├── MyPlans.jsx          # Saved plans portfolio, search, filter, sort, clone & delete
    │   └── admin/
    │       ├── AdminLogin.jsx   # Dedicated Email/Password & Google Admin Portal (`/admin/login`)
    │       ├── AdminLayout.jsx  # Dark sidebar console layout & live policy telemetry
    │       ├── Dashboard.jsx    # KPI cards, Line/Bar charts, recent plans, Seed defaults
    │       ├── AllPlans.jsx     # Admin table + Agent Log Inspector drawer
    │       ├── Users.jsx        # User directory & role promotion/demotion controls
    │       ├── Templates.jsx    # Interactive 100%-validated budget split sliders & checklists
    │       ├── AgentSettings.jsx# Live prompts, temperatures, agent toggles, strictness & rounds
    │       └── IssueAnalytics.jsx# Flagged risk frequency charts by category & event type
    ├── routes/                  # ProtectedRoute.jsx & AdminRoute.jsx
    └── utils/                   # constants.js (GEMINI_MODEL), formatters.js & formatters.test.js
```

---

## Firestore Data Model & Security Rules

- `users/{uid}` — `{ email, displayName, role: "user" | "admin", createdAt, lastLogin }`
- `plans/{planId}` — `{ userId, userName, input, schedule[], budget[], checklist[], vendorNotes[], risks[], status, revisionRounds, agentLog[], createdAt, updatedAt }`
- `templates/{eventType}` — `{ budgetSplit{category: percent}, defaultChecklist[], typicalDurationHours, notes }` *(College Fest, Workshop, Birthday Party, Wedding, Corporate Meetup)*
- `config/agents` — `{ mastermind{prompt,temperature,enabled}, workhorse{...}, devilsAdvocate{...}, maxRounds, strictness }`
- `issueStats/{id}` — `{ category, eventType, count, updatedAt }`

**Security Highlights (`firestore.rules`):**
- Newly created user docs can **only** initialize `role: "user"`; users can never modify their own `role`.
- `isAdmin()` verifies `users/{request.auth.uid}.role == 'admin'` server-side in Firestore rules.
- Every `plans/{planId}` write validates field types (`guests is int`, `budget is number`, `revisionRounds is int`) and array bounds.
- Unmatched paths deny all reads and writes by default.

---

## Local Setup, Testing & Deployment

### 1. Install Dependencies & Configure Environment
```bash
npm install
cp .env.example .env.local
```
Populate `.env.local` with your Firebase Web App config (`VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`). Never hardcode raw Gemini API keys in `src/`.

### 2. Enable Required Console Services
1. **Authentication → Sign-in method:** Enable **Email/Password** and **Google**.
2. **Firestore Database:** Create database and deploy `firestore.rules` + `firestore.indexes.json`.
3. **Firebase AI Logic (Build → AI Logic):** Enable **Gemini Developer API** *(if enabling App Check enforcement, set either `VITE_FIREBASE_RECAPTCHA_SITE_KEY` or `VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY` in `.env.local`)*.

### 3. Run Lint, Tests, Orchestrator Simulation & Build
```bash
# Run ESLint across src/
npm run lint

# Run unit & component Vitest suite (validators, agents, orchestrator, ai, formatters, UI)
npm test

# Run standalone console multi-agent loop test
npm run test:orchestrator

# Start local dev server
npm run dev

# Build code-split production bundle into dist/
npm run build
```

### 4. Promote an Admin & Seed Templates
1. Sign up/sign in once on `/login`.
2. In **Firebase Console → Firestore Database → `users` → `{uid}`**, set `role` from `"user"` to `"admin"` (or have an existing admin promote the user inside `/admin/users`).
3. Sign in at `/admin/login` and click **Seed defaults** on the Dashboard.

### 5. Deploy to Firebase
```bash
firebase deploy
# Or individually:
firebase deploy --only firestore:rules,firestore:indexes
firebase deploy --only hosting
```

---

## 2-Minute Live Demo Script

1. **Hook (`/`):** Interact with the 5-chapter **3D Venue Twin** showing Mastermind's blueprint → Workhorse's assembly → Devil's Advocate spotting a missing silent generator and lunch line queue → targeted fix → Verified build, plus the Round 1 vs. Round 2 Inspector.
2. **Input Brief (`/plan`):** Pick **College Fest** (`300 guests`, `₹80,000`, `Hybrid`, `08:30–19:30`), inspect the live cost-per-guest hint and template split baseline, then click **Assemble the agents**.
3. **Live Workspace (`/workspace`):** Watch Mastermind's DAG steps execute in topological order, see Devil's Advocate audit both deterministic rules and operational hazards, and inspect the live conversation feed.
4. **Verified Deliverable (`/plan/:id`):** Explore the **Schedule**, **Budget Donut**, persistent **Checklist**, **Risk Report** (click **Re-run Code Audit**), **3D Venue Twin**, and export with **Download PDF** or **Copy share text**.
5. **Admin Governance (`/admin/login` → `/admin`):** Sign in with `agentai@admin.com` / `agent12@`, inspect conversation logs in **All Plans**, tune strictness in **Agent Settings**, and inspect risk trends in **Issue Analytics**.
