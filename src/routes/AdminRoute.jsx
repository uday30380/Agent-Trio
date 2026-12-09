import { useState } from 'react';
import { Navigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { PageLoadingSkeleton } from '../components/Skeletons.jsx';
import { useToast } from '../components/Toast.jsx';

export default function AdminRoute({ children }) {
  const { user, isAuthenticated, isAdmin, loading, refreshProfile, logout } = useAuth();
  const location = useLocation();
  const toast = useToast();
  const [checking, setChecking] = useState(false);

  if (loading) {
    return <PageLoadingSkeleton />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      toast.success('User UID copied to clipboard.');
    } catch {
      toast.error('Clipboard unavailable.');
    }
  };

  const handleRefresh = async () => {
    setChecking(true);
    try {
      const fresh = await refreshProfile();
      if (fresh?.role === 'admin') {
        toast.success('Admin role verified.');
      } else {
        toast.warning('Account role is still "user".');
      }
    } finally {
      setChecking(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center p-gutter-lg">
        <div className="max-w-md w-full bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-xl shadow-sm text-center flex flex-col items-center gap-gutter-md">
          <span className="w-12 h-12 rounded-full bg-error-container text-on-error-container flex items-center justify-center">
            <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">lock</span>
          </span>
          <h1 className="font-headline text-headline-md text-on-surface">Admin access required</h1>
          <p className="font-body text-body-md text-on-surface-variant">
            Signed in as <strong className="text-on-surface">{user?.email}</strong>. Ask a project owner to set{' '}
            <code className="font-mono text-mono-md bg-surface-container-low px-1.5 py-0.5 rounded">role: &quot;admin&quot;</code>{' '}
            on your profile (<code className="font-mono text-xs">{user?.uid}</code>).
          </p>
          <div className="flex flex-wrap items-center justify-center gap-gutter-sm mt-gutter-xs">
            <button
              type="button"
              onClick={handleCopyUid}
              className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-md hover:bg-surface-container-low"
            >
              Copy UID
            </button>
            <button
              type="button"
              disabled={checking}
              onClick={handleRefresh}
              className="px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 disabled:opacity-60"
            >
              {checking ? 'Checking…' : 'Refresh Role'}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-gutter-md pt-gutter-xs border-t border-outline-variant w-full">
            <Link to="/plans" className="font-label text-label-md text-primary hover:underline">
              Back to My Plans
            </Link>
            <Link to="/plan" className="font-label text-label-md text-on-surface-variant hover:underline">
              Plan an Event
            </Link>
            <button
              type="button"
              onClick={logout}
              className="font-label text-label-md text-error hover:underline"
            >
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
