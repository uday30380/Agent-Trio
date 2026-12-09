import { initializeApp, getApps } from 'firebase/app';
import {
  initializeAppCheck,
  ReCaptchaEnterpriseProvider,
  ReCaptchaV3Provider,
} from 'firebase/app-check';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getAI, GoogleAIBackend } from 'firebase/ai';

const firebaseConfig = {
  apiKey: import.meta.env?.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env?.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env?.VITE_FIREBASE_APP_ID || '',
  ...(import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID
    ? { measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID }
    : {}),
};

const isPlaceholder = (val) =>
  !val ||
  val.startsWith('your_') ||
  val.startsWith('your-') ||
  val === '123456789012';

export const isFirebaseConfigured = Boolean(
  !isPlaceholder(firebaseConfig.apiKey) &&
    !isPlaceholder(firebaseConfig.authDomain) &&
    !isPlaceholder(firebaseConfig.projectId) &&
    !isPlaceholder(firebaseConfig.appId)
);

let app = null;
let auth = null;
let db = null;
let ai = null;
let googleProvider = null;

if (isFirebaseConfigured) {
  app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
  const debugToken = import.meta.env?.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN || '';
  const enterpriseKey = import.meta.env?.VITE_FIREBASE_RECAPTCHA_ENTERPRISE_SITE_KEY || '';
  const recaptchaKey = import.meta.env?.VITE_FIREBASE_RECAPTCHA_SITE_KEY || '';
  if (typeof window !== 'undefined' && debugToken && !debugToken.startsWith('your_')) {
    // Must be set before initializeAppCheck so localhost exchanges debug tokens instead of reCAPTCHA
    window.FIREBASE_APPCHECK_DEBUG_TOKEN = debugToken === 'true' ? true : debugToken;
  }
  const activeEnterpriseKey = enterpriseKey && !enterpriseKey.startsWith('your_') ? enterpriseKey : '';
  const activeV3Key = recaptchaKey && !recaptchaKey.startsWith('your_') ? recaptchaKey : '';
  if (typeof window !== 'undefined' && (activeEnterpriseKey || activeV3Key)) {
    initializeAppCheck(app, {
      provider: activeEnterpriseKey
        ? new ReCaptchaEnterpriseProvider(activeEnterpriseKey)
        : new ReCaptchaV3Provider(activeV3Key),
      isTokenAutoRefreshEnabled: true,
    });
  }
  auth = getAuth(app);
  db = getFirestore(app);
  // Firebase AI Logic using Gemini Developer API backend (no API key hardcoded in frontend)
  ai = getAI(app, { backend: new GoogleAIBackend() });
  googleProvider = new GoogleAuthProvider();
  googleProvider.setCustomParameters({ prompt: 'select_account' });
}

export { app, auth, db, ai, googleProvider, firebaseConfig };
