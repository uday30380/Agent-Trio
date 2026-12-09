import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config.js';
import { DEFAULT_TEMPLATES } from '../utils/constants.js';
import { DEFAULT_AGENT_CONFIG } from '../agents/prompts.js';

function assertDb() {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Database persistence is not configured. Check your .env.local setup.');
  }
}

function slugify(str) {
  return String(str || 'general')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'general';
}

// ---------------- USERS ----------------

export async function getUserProfile(uid) {
  if (!isFirebaseConfigured || !db || !uid) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? { uid: snap.id, ...snap.data() } : null;
}

export async function ensureUserProfile(firebaseUser) {
  assertDb();
  const ref = doc(db, 'users', firebaseUser.uid);
  const existing = await getDoc(ref);

  if (existing.exists()) {
    const data = existing.data();
    await updateDoc(ref, {
      displayName: firebaseUser.displayName || data.displayName || firebaseUser.email?.split('@')[0] || 'Organizer',
      email: firebaseUser.email || data.email || '',
      lastLogin: serverTimestamp(),
    });
    return { uid: existing.id, ...data };
  }

  const newUser = {
    email: firebaseUser.email || '',
    displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Organizer',
    role: 'user',
    createdAt: serverTimestamp(),
    lastLogin: serverTimestamp(),
  };
  await setDoc(ref, newUser);
  return { uid: firebaseUser.uid, ...newUser };
}

export async function getAllUsers() {
  assertDb();
  const snap = await getDocs(collection(db, 'users'));
  return snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
}

export async function updateUserRole(uid, role) {
  assertDb();
  if (!['user', 'admin'].includes(role)) {
    throw new Error('Role must be "user" or "admin".');
  }
  await updateDoc(doc(db, 'users', uid), { role });
}

// ---------------- PLANS ----------------

export async function createPlan(planData) {
  assertDb();
  const payload = {
    ...planData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const docRef = await addDoc(collection(db, 'plans'), payload);
  return docRef.id;
}

export async function updatePlan(planId, updates) {
  assertDb();
  await updateDoc(doc(db, 'plans', planId), {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

export async function getPlanById(planId) {
  assertDb();
  const snap = await getDoc(doc(db, 'plans', planId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export async function getUserPlans(userId) {
  assertDb();
  const q = query(
    collection(db, 'plans'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    // Fallback if composite index hasn't been deployed yet
    if (String(err?.message || '').toLowerCase().includes('index')) {
      const fallbackQ = query(collection(db, 'plans'), where('userId', '==', userId));
      const snap = await getDocs(fallbackQ);
      return snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    }
    throw err;
  }
}

export async function getAllPlans() {
  assertDb();
  try {
    const q = query(collection(db, 'plans'), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    const snap = await getDocs(collection(db, 'plans'));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }
}

export async function deletePlan(planId) {
  assertDb();
  await deleteDoc(doc(db, 'plans', planId));
}

export async function updatePlanChecklist(planId, checklist) {
  assertDb();
  await updateDoc(doc(db, 'plans', planId), {
    checklist,
    updatedAt: serverTimestamp(),
  });
}

// ---------------- TEMPLATES ----------------

export async function getTemplates() {
  if (!isFirebaseConfigured || !db) {
    return { ...DEFAULT_TEMPLATES };
  }
  const snap = await getDocs(collection(db, 'templates'));
  if (snap.empty) {
    return { ...DEFAULT_TEMPLATES };
  }
  const map = {};
  snap.docs.forEach((d) => {
    map[d.id] = { id: d.id, eventType: d.id, ...d.data() };
  });
  return { ...DEFAULT_TEMPLATES, ...map };
}

export async function getTemplateByType(eventType) {
  if (!isFirebaseConfigured || !db) {
    return DEFAULT_TEMPLATES[eventType] || DEFAULT_TEMPLATES['College Fest'];
  }
  try {
    const snap = await getDoc(doc(db, 'templates', eventType));
    if (snap.exists()) {
      return { id: snap.id, eventType: snap.id, ...snap.data() };
    }
  } catch {
    // Fall back gracefully to built-in default template if unseeded
  }
  return DEFAULT_TEMPLATES[eventType] || DEFAULT_TEMPLATES['College Fest'];
}

export async function saveTemplate(eventType, templateData) {
  assertDb();
  const payload = {
    budgetSplit: templateData.budgetSplit || {},
    defaultChecklist: Array.isArray(templateData.defaultChecklist) ? templateData.defaultChecklist : [],
    typicalDurationHours: Number(templateData.typicalDurationHours) || 6,
    notes: templateData.notes || '',
  };
  await setDoc(doc(db, 'templates', eventType), payload);
}

export async function saveAllTemplates(templatesMap) {
  assertDb();
  const entries = Object.entries(templatesMap);
  await Promise.all(entries.map(([eventType, data]) => saveTemplate(eventType, data)));
}

// ---------------- CONFIG / AGENTS ----------------

export async function getAgentConfig() {
  if (!isFirebaseConfigured || !db) {
    return structuredClone(DEFAULT_AGENT_CONFIG);
  }
  try {
    const snap = await getDoc(doc(db, 'config', 'agents'));
    if (!snap.exists()) {
      return structuredClone(DEFAULT_AGENT_CONFIG);
    }
    const raw = snap.data();
    return {
      mastermind: { ...DEFAULT_AGENT_CONFIG.mastermind, ...(raw.mastermind || {}) },
      workhorse: { ...DEFAULT_AGENT_CONFIG.workhorse, ...(raw.workhorse || {}) },
      devilsAdvocate: { ...DEFAULT_AGENT_CONFIG.devilsAdvocate, ...(raw.devilsAdvocate || {}) },
      maxRounds: Number(raw.maxRounds) || DEFAULT_AGENT_CONFIG.maxRounds,
      strictness: raw.strictness || DEFAULT_AGENT_CONFIG.strictness,
    };
  } catch {
    return structuredClone(DEFAULT_AGENT_CONFIG);
  }
}

export async function saveAgentConfig(config) {
  assertDb();
  const payload = {
    mastermind: {
      prompt: String(config.mastermind?.prompt || DEFAULT_AGENT_CONFIG.mastermind.prompt),
      temperature: Number(config.mastermind?.temperature ?? DEFAULT_AGENT_CONFIG.mastermind.temperature),
      enabled: config.mastermind?.enabled !== false,
    },
    workhorse: {
      prompt: String(config.workhorse?.prompt || DEFAULT_AGENT_CONFIG.workhorse.prompt),
      temperature: Number(config.workhorse?.temperature ?? DEFAULT_AGENT_CONFIG.workhorse.temperature),
      enabled: config.workhorse?.enabled !== false,
    },
    devilsAdvocate: {
      prompt: String(config.devilsAdvocate?.prompt || DEFAULT_AGENT_CONFIG.devilsAdvocate.prompt),
      temperature: Number(config.devilsAdvocate?.temperature ?? DEFAULT_AGENT_CONFIG.devilsAdvocate.temperature),
      enabled: config.devilsAdvocate?.enabled !== false,
    },
    maxRounds: Math.min(5, Math.max(1, Math.round(Number(config.maxRounds) || 3))),
    strictness: ['lenient', 'balanced', 'strict'].includes(config.strictness)
      ? config.strictness
      : 'balanced',
  };
  await setDoc(doc(db, 'config', 'agents'), payload);
  return payload;
}

// ---------------- ISSUE STATS ----------------

export async function recordIssueStats(issues, eventType) {
  if (!isFirebaseConfigured || !db || !Array.isArray(issues) || issues.length === 0) return;

  // Group counts per category so each category writes cleanly once per round
  const grouped = new Map();
  for (const issue of issues) {
    const category = String(issue?.category || 'General Risk').trim().slice(0, 120);
    grouped.set(category, (grouped.get(category) || 0) + 1);
  }

  const cleanEventType = String(eventType || 'Other').trim().slice(0, 80);

  await Promise.all(
    Array.from(grouped.entries()).map(async ([category, qty]) => {
      const id = `${slugify(cleanEventType)}__${slugify(category)}`;
      const ref = doc(db, 'issueStats', id);
      try {
        await setDoc(
          ref,
          {
            category,
            eventType: cleanEventType,
            count: increment(qty),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        // Never break orchestration if analytics recording fails
        console.warn('Could not record issueStats:', err?.message || err);
      }
    })
  );
}

export async function getIssueStats() {
  assertDb();
  const snap = await getDocs(collection(db, 'issueStats'));
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => (b.count || 0) - (a.count || 0));
}
