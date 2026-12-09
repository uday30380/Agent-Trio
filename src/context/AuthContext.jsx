import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, isFirebaseConfigured } from '../firebase/config.js';
import { ensureUserProfile, getUserProfile } from '../firebase/db.js';
import {
  logout as firebaseLogout,
  resetPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../firebase/auth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(Boolean(isFirebaseConfigured));

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      return undefined;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setUser(firebaseUser);
      try {
        let userProfile = await getUserProfile(firebaseUser.uid);
        if (!userProfile) {
          userProfile = await ensureUserProfile(firebaseUser);
        }
        setProfile(userProfile);
      } catch (error) {
        console.warn('Unable to load user profile from Firestore:', error?.message || error);
        setProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Organizer',
          role: 'user',
        });
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user) return null;
    const fresh = await getUserProfile(user.uid);
    if (fresh) setProfile(fresh);
    return fresh;
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      isAuthenticated: Boolean(user),
      isAdmin: profile?.role === 'admin',
      isFirebaseConfigured,
      signInWithGoogle: async () => {
        const res = await signInWithGoogle();
        setUser(res.user);
        setProfile(res.profile);
        return res;
      },
      signInWithEmail: async (email, password) => {
        const res = await signInWithEmail(email, password);
        setUser(res.user);
        setProfile(res.profile);
        return res;
      },
      signUpWithEmail: async (email, password, displayName) => {
        const res = await signUpWithEmail(email, password, displayName);
        setUser(res.user);
        setProfile(res.profile);
        return res;
      },
      resetPassword,
      logout: async () => {
        await firebaseLogout();
        setUser(null);
        setProfile(null);
      },
      refreshProfile,
    }),
    [user, profile, loading, refreshProfile]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
