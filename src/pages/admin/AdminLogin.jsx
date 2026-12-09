import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getFriendlyAuthError } from '../../firebase/auth.js';
import { BrandLogo } from '../../components/Navbar.jsx';
import { useToast } from '../../components/Toast.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AdminLogin() {
  const {
    user,
    profile,
    isAuthenticated,
    isAdmin,
    isFirebaseConfigured,
    signInWithEmail,
    signInWithGoogle,
    resetPassword,
    refreshProfile,
    logout,
  } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const requestedPath = location.state?.from?.pathname;
  const redirectTarget =
    requestedPath && requestedPath.startsWith('/admin') && requestedPath !== '/admin/login'
      ? requestedPath
      : '/admin';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkingRole, setCheckingRole] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      navigate(redirectTarget, { replace: true });
    }
  }, [isAuthenticated, isAdmin, navigate, redirectTarget]);

  const validateFields = () => {
    const errs = {};
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      errs.email = 'Enter a valid administrator email address.';
    }
    if (!password) {
      errs.password = 'Enter your password.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!validateFields()) return;

    setSubmitting(true);
    try {
      const res = await signInWithEmail(email, password);
      if (res?.profile?.role === 'admin') {
        toast.success('Admin clearance verified.');
      } else {
        setInfoMsg('Signed in, waiting for admin role verification.');
      }
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setFieldErrors({});
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (res?.profile?.role === 'admin') {
        toast.success('Admin clearance verified.');
      } else {
        setInfoMsg('Signed in with Google. Your account currently holds standard organizer access.');
      }
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      setFieldErrors({ email: 'Enter your admin email address first to receive a reset link.' });
      return;
    }
    try {
      await resetPassword(email);
      setInfoMsg(`Password reset email sent to ${email.trim()}.`);
      toast.info('Password reset link sent.');
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    }
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      toast.success('User UID copied to clipboard.');
    } catch {
      toast.error('Clipboard access unavailable in this browser.');
    }
  };

  const handleRefreshRole = async () => {
    setCheckingRole(true);
    setErrorMsg('');
    try {
      const updated = await refreshProfile();
      if (updated?.role === 'admin') {
        toast.success('Admin role detected — entering console.');
        navigate(redirectTarget, { replace: true });
      } else {
        toast.warning('Account still has role "user". Update role to "admin" first.');
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to verify updated role.');
    } finally {
      setCheckingRole(false);
    }
  };

  const handleSwitchAccount = async () => {
    setErrorMsg('');
    setInfoMsg('');
    await logout();
  };

  return (
    <div className="min-h-screen bg-sidebar text-on-sidebar flex flex-col justify-between p-gutter-md sm:p-gutter-xl">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-gutter-md">
        <Link to="/" className="rounded-md">
          <BrandLogo dark />
        </Link>
        <div className="flex items-center gap-gutter-md">
          <Link to="/login" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
            Organizer Login
          </Link>
          <Link to="/" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
            ← Home
          </Link>
        </div>
      </header>

      {/* Center Split Card */}
      <main className="max-w-5xl w-full mx-auto my-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        {/* Left Security & Capability Brief */}
        <section className="lg:col-span-5 flex flex-col gap-gutter-md">
          <span className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-1 rounded-full bg-sidebar-surface border border-white/10 font-mono text-label-sm text-primary-container">
            <span className="material-symbols-outlined text-label-md text-primary" aria-hidden="true">
              admin_panel_settings
            </span>
            RESTRICTED OPERATIONS PORTAL
          </span>
          <h1 className="font-headline text-headline-lg text-on-sidebar text-balance">
            Admin Console Access
          </h1>
          <p className="font-body text-body-md text-sidebar-muted">
            Sign in with your administrator email and password to manage prompt templates, agent temperatures, strictness policy, user roles, and Devil&apos;s Advocate issue telemetry.
          </p>

          <ul className="space-y-2.5 pt-gutter-sm border-t border-sidebar-surface font-body text-body-md text-sidebar-muted">
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-secondary text-title-md shrink-0" aria-hidden="true">
                verified_user
              </span>
              <span>Role-verified access enforced server-side via database rules (<code className="font-mono text-xs text-on-sidebar">role == &quot;admin&quot;</code>).</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-primary text-title-md shrink-0" aria-hidden="true">
                tune
              </span>
              <span>Live tuning for Mastermind, Workhorse, and Devil&apos;s Advocate prompts &amp; max rounds.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="material-symbols-outlined text-agent-advocate text-title-md shrink-0" aria-hidden="true">
                analytics
              </span>
              <span>Full plan audit log inspector, default template seeding, and analytics.</span>
            </li>
          </ul>
        </section>

        {/* Right Auth Panel */}
        <section className="lg:col-span-7 bg-surface-container-lowest text-on-surface border border-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl shadow-2xl flex flex-col gap-gutter-md">
          {!isFirebaseConfigured && (
            <div
              role="alert"
              className="p-gutter-md rounded-md bg-warning-container text-on-warning-container border border-warning text-sm"
            >
              Environment configuration missing. Populate <code className="font-mono">.env.local</code> to enable admin sign-in.
            </div>
          )}

          {isAuthenticated && !isAdmin ? (
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-start gap-gutter-sm">
                <span className="w-10 h-10 rounded-full bg-warning-container text-on-warning-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">lock</span>
                </span>
                <div>
                  <h2 className="font-headline text-headline-md text-on-surface">
                    Admin clearance required
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant mt-1">
                    Signed in as <strong className="text-on-surface">{user?.email}</strong>, whose current role is{' '}
                    <code className="font-mono text-xs bg-surface-container-low px-1.5 py-0.5 rounded">
                      {profile?.role || 'user'}
                    </code>
                    . Clients cannot self-promote to admin.
                  </p>
                </div>
              </div>

              <div className="p-gutter-md rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-sm">
                <p className="font-label text-label-md text-on-surface">How to grant admin access to this account:</p>
                <ol className="list-decimal pl-5 space-y-1 font-body text-body-md text-on-surface-variant">
                  <li>
                    Open your project database console → <code className="font-mono text-xs text-on-surface">users</code> collection.
                  </li>
                  <li>
                    Open the document with your User UID and change <code className="font-mono text-xs text-on-surface">role</code> from <code className="font-mono text-xs">&quot;user&quot;</code> to <code className="font-mono text-xs">&quot;admin&quot;</code>.
                  </li>
                  <li>Click <strong>Refresh Role Check</strong> below.</li>
                </ol>

                <div className="flex items-center justify-between gap-2 bg-surface-container-lowest border border-outline-variant rounded px-gutter-sm py-1.5 mt-1">
                  <code className="font-mono text-xs text-on-surface truncate">UID: {user?.uid}</code>
                  <button
                    type="button"
                    onClick={handleCopyUid}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-primary-container text-on-primary-container font-label text-label-sm shrink-0 hover:opacity-90"
                  >
                    <span className="material-symbols-outlined text-label-md" aria-hidden="true">content_copy</span>
                    Copy UID
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    disabled={checkingRole}
                    onClick={handleRefreshRole}
                    className="inline-flex items-center gap-1.5 px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-95 disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">refresh</span>
                    {checkingRole ? 'Checking…' : 'Refresh Role Check'}
                  </button>
                  <Link
                    to="/plans"
                    className="px-gutter-md py-gutter-sm rounded border border-outline-variant bg-surface-container-lowest text-on-surface font-label text-label-lg hover:bg-surface-container-low"
                  >
                    My Plans
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  className="font-label text-label-md text-error hover:underline"
                >
                  Switch account
                </button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h2 className="font-headline text-headline-md text-on-surface">Sign in as Admin</h2>
                <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
                  Enter an email &amp; password (or Google account) with <code className="font-mono text-xs">role: &quot;admin&quot;</code>.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-gutter-md rounded-md bg-error-container text-on-error-container font-body text-body-md flex items-start gap-gutter-sm"
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">error</span>
                  <span>{errorMsg}</span>
                </div>
              )}

              {infoMsg && (
                <div
                  role="status"
                  className="p-gutter-md rounded-md bg-success-container text-on-success-container font-body text-body-md flex items-start gap-gutter-sm"
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">check_circle</span>
                  <span>{infoMsg}</span>
                </div>
              )}

              <form className="flex flex-col gap-gutter-md" onSubmit={handleSubmit} noValidate>
                <div className="flex flex-col gap-gutter-xs">
                  <label htmlFor="admin-email" className="font-label text-label-md text-on-surface">
                    Admin email address
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setFieldErrors((f) => ({ ...f, email: '' }));
                    }}
                    placeholder="admin@technova.edu"
                    aria-invalid={Boolean(fieldErrors.email)}
                    className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                  />
                  {fieldErrors.email && (
                    <p className="font-label text-label-md text-error">{fieldErrors.email}</p>
                  )}
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between">
                    <label htmlFor="admin-password" className="font-label text-label-md text-on-surface">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="font-label text-label-md text-primary hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFieldErrors((f) => ({ ...f, password: '' }));
                      }}
                      placeholder="••••••••"
                      aria-invalid={Boolean(fieldErrors.password)}
                      className="w-full pr-10 rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="font-label text-label-md text-error">{fieldErrors.password}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-primary text-on-primary shadow-sm hover:opacity-95 font-label text-label-lg transition-opacity duration-state-change disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">login</span>
                  <span>{submitting ? 'Verifying…' : 'Log in to Admin Console'}</span>
                </button>
              </form>

              <div className="flex items-center gap-gutter-sm">
                <div className="flex-1 border-t border-outline-variant" />
                <span className="font-label text-label-md text-outline">or</span>
                <div className="flex-1 border-t border-outline-variant" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleLogin}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-surface-container-lowest border border-outline-variant text-on-surface hover:bg-surface-container-low font-label text-label-lg transition-colors duration-state-change disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.25 0-6.01-2.19-6.99-5.14H1.01v3.14C3.05 21.2 7.21 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.01 14.01A7.21 7.21 0 0 1 4.62 12c0-.7.13-1.37.39-2.01V6.85H1.01A11.98 11.98 0 0 0 0 12c0 1.93.46 3.76 1.01 5.15l4-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.79 0 3.4.62 4.67 1.83l3.5-3.5C18.07 1.19 15.3 0 12 0 7.21 0 3.05 2.8 1.01 6.85l4 3.14c.98-2.95 3.74-5.24 6.99-5.24Z"
                  />
                </svg>
                <span>Continue with Google (Admin)</span>
              </button>
            </>
          )}
        </section>
      </main>

      <footer className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-2 font-label text-label-md text-sidebar-muted">
        <span>Agent Trio · Admin Operations Console</span>
        <span>Protected by server-side database role checks</span>
      </footer>
    </div>
  );
}
