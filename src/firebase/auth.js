import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { auth, googleProvider, isFirebaseConfigured } from './config.js';
import { ensureUserProfile } from './db.js';

const FRIENDLY_AUTH_ERRORS = {
  'auth/invalid-credential': 'Incorrect email or password. Please check your credentials and try again.',
  'auth/user-not-found': 'No account found with that email. Switch to Sign up to create one.',
  'auth/wrong-password': 'Incorrect password. Try again or use Forgot password.',
  'auth/email-already-in-use': 'An account already exists with this email. Try logging in instead.',
  'auth/weak-password': 'Password should be at least 6 characters long.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/popup-closed-by-user': 'Google sign-in popup was closed before finishing.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Please allow popups and try again.',
  'auth/network-request-failed': 'Network error while reaching authentication service. Check your connection.',
  'auth/too-many-requests': 'Too many attempts. Please wait a minute before trying again.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in authentication settings.',
};

export function getFriendlyAuthError(error) {
  if (!error) return 'Authentication failed. Please try again.';
  if (error.code && FRIENDLY_AUTH_ERRORS[error.code]) {
    return FRIENDLY_AUTH_ERRORS[error.code];
  }
  return error.message || 'Unable to sign in right now. Please try again.';
}

function assertConfigured() {
  if (!isFirebaseConfigured || !auth) {
    throw new Error(
      'Authentication is not configured yet. Copy .env.example to .env.local and add your project credentials.'
    );
  }
}

export async function signInWithGoogle() {
  assertConfigured();
  const credential = await signInWithPopup(auth, googleProvider);
  const profile = await ensureUserProfile(credential.user);
  return { user: credential.user, profile };
}

export async function signInWithEmail(email, password) {
  assertConfigured();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const profile = await ensureUserProfile(credential.user);
  return { user: credential.user, profile };
}

export async function signUpWithEmail(email, password, displayName) {
  assertConfigured();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  const cleanName = displayName?.trim() || email.split('@')[0];
  if (cleanName) {
    await updateProfile(credential.user, { displayName: cleanName });
  }
  const profile = await ensureUserProfile({
    ...credential.user,
    displayName: cleanName,
  });
  return { user: credential.user, profile };
}

export async function resetPassword(email) {
  assertConfigured();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logout() {
  if (!auth) return;
  await signOut(auth);
}
