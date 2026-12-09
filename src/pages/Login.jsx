import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { getFriendlyAuthError } from '../firebase/auth.js';
import { BrandLogo } from '../components/Navbar.jsx';
import StoryScene3D from '../components/StoryScene3D.jsx';
import { useToast } from '../components/Toast.jsx';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Login() {
  const {
    isAuthenticated,
    isFirebaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const redirectTo = location.state?.from?.pathname || '/plans';

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectTo]);

  const validateFields = () => {
    const errs = {};
    if (mode === 'signup' && fullName.trim().length < 2) {
      errs.fullName = 'Enter your full name (at least 2 characters).';
    }
    if (!email.trim() || !EMAIL_REGEX.test(email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (!password) {
      errs.password = 'Enter your password.';
    } else if (mode === 'signup' && password.length < 6) {
      errs.password = 'Password must be at least 6 characters long.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setInfoMsg('');
    setFieldErrors({});
    setSubmitting(true);
    try {
      await signInWithGoogle();
      toast.success('Signed in with Google.');
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setErrorMsg(getFriendlyAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');

    if (!validateFields()) return;

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        await signUpWithEmail(email, password, fullName);
        toast.success('Account created! Ready to plan your event.');
      } else {
        await signInWithEmail(email, password);
        toast.success('Welcome back to Agent Trio.');
      }
      navigate(redirectTo, { replace: true });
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
      setFieldErrors({ email: 'Enter a valid email address first to receive a reset link.' });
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

  const passwordStrength =
    password.length === 0
      ? null
      : password.length < 6
      ? { label: 'Too short', color: 'text-error' }
      : password.length < 10
      ? { label: 'Fair', color: 'text-on-warning-container' }
      : { label: 'Strong', color: 'text-on-success-container' };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-surface">
      {/* Left Value Pitch + Plan Preview */}
      <section className="lg:col-span-6 bg-sidebar text-on-sidebar p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-xl">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link to="/" className="self-start rounded-md">
            <BrandLogo dark />
          </Link>
          <Link to="/" className="font-label text-label-md text-sidebar-muted hover:text-on-sidebar">
            ← Back to overview
          </Link>
        </div>

        <div className="max-w-lg flex flex-col gap-gutter-lg">
          <h1 className="font-headline text-headline-lg text-on-sidebar text-balance">
            Plan your next fest or workshop without budget panic.
          </h1>
          <p className="font-body text-body-lg text-sidebar-muted">
            Save your event drafts, watch Mastermind, Workhorse, and Devil&apos;s Advocate stress-test every rupee, and share a locked checklist with your team.
          </p>

          {/* 3D Venue Twin + Preview Plan Card */}
          <StoryScene3D
            storyPhase="approved"
            venueType="Hybrid"
            guests={300}
            eventName="TechNova College Fest · Verified"
            heightClass="h-44"
            showCaption={false}
          />

          <article className="bg-surface-container-lowest text-on-surface rounded-lg p-gutter-lg shadow-lg flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-gutter-sm">
              <div>
                <p className="font-title text-title-md text-on-surface">TechNova College Fest</p>
                <p className="font-body text-body-md text-on-surface-variant tabular-nums">
                  15 Feb · 300 guests · ₹80,000
                </p>
              </div>
              <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-success-container text-on-success-container font-label text-label-md shrink-0">
                <span className="material-symbols-outlined text-label-md" aria-hidden="true">check_circle</span>
                Approved
              </span>
            </header>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-outline-variant">
              <div>
                <p className="font-label text-label-md text-on-surface-variant">Schedule</p>
                <p className="font-label text-label-lg text-on-surface mt-gutter-xs">8 blocks</p>
              </div>
              <div>
                <p className="font-label text-label-md text-on-surface-variant">Buffer</p>
                <p className="font-mono text-mono-md text-on-surface tabular-nums mt-gutter-xs">₹4,000</p>
              </div>
              <div>
                <p className="font-label text-label-md text-on-surface-variant">Risks fixed</p>
                <p className="font-label text-label-lg text-on-surface mt-gutter-xs">2 / 2</p>
              </div>
            </div>
          </article>
        </div>

        <p className="font-label text-label-md text-sidebar-muted">
          Role-protected event workspace with saved drafts and collaborative checklists.
        </p>
      </section>

      {/* Right Auth Form */}
      <main className="lg:col-span-6 flex items-center justify-center p-gutter-lg sm:p-gutter-xl">
        <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl card-shadow flex flex-col gap-gutter-lg">
          {!isFirebaseConfigured && (
            <div
              role="alert"
              className="p-gutter-md rounded-md bg-warning-container text-on-warning-container border border-warning text-sm flex flex-col gap-1"
            >
              <p className="font-label text-label-md">Environment setup needed</p>
              <p className="font-body text-body-md">
                Copy <code className="font-mono">.env.example</code> to <code className="font-mono">.env.local</code> with your project credentials to enable live sign-in.
              </p>
            </div>
          )}

          {/* Toggle Tabs */}
          <div
            className="grid grid-cols-2 p-gutter-xs rounded-md bg-surface-container-low border border-outline-variant"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setErrorMsg('');
                setFieldErrors({});
              }}
              className={`py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                mode === 'login'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
                setFieldErrors({});
              }}
              className={`py-gutter-sm rounded-sm font-label text-label-lg transition-colors duration-state-change ${
                mode === 'signup'
                  ? 'bg-surface-container-lowest text-on-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              Sign up
            </button>
          </div>

          <div>
            <h2 className="font-headline text-headline-md text-on-surface">
              {mode === 'signup' ? 'Create your account' : 'Welcome back'}
            </h2>
            <p className="font-body text-body-md text-on-surface-variant mt-gutter-xs">
              {mode === 'signup'
                ? 'Start planning your first event with all three AI agents.'
                : 'Sign in to open your saved event plans.'}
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

          {/* Google Sign-in */}
          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleSignIn}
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
            <span>Continue with Google</span>
          </button>

          <div className="flex items-center gap-gutter-sm">
            <div className="flex-1 border-t border-outline-variant" />
            <span className="font-label text-label-md text-outline">or with email</span>
            <div className="flex-1 border-t border-outline-variant" />
          </div>

          <form className="flex flex-col gap-gutter-md" onSubmit={handleEmailSubmit} noValidate>
            {mode === 'signup' && (
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="full-name" className="font-label text-label-md text-on-surface">
                  Full name
                </label>
                <input
                  id="full-name"
                  type="text"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setFieldErrors((f) => ({ ...f, fullName: '' }));
                  }}
                  placeholder="Aarav Sharma"
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
                />
                {fieldErrors.fullName && (
                  <p className="font-label text-label-md text-error">{fieldErrors.fullName}</p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="email" className="font-label text-label-md text-on-surface">
                Email address
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setFieldErrors((f) => ({ ...f, email: '' }));
                }}
                placeholder="aarav@technova.edu"
                aria-invalid={Boolean(fieldErrors.email)}
                className="w-full rounded border-outline-variant bg-surface-container-lowest text-on-surface font-body text-body-md focus:border-primary focus:ring-primary"
              />
              {fieldErrors.email && (
                <p className="font-label text-label-md text-error">{fieldErrors.email}</p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label htmlFor="password" className="font-label text-label-md text-on-surface">
                  Password
                </label>
                {mode === 'login' ? (
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="font-label text-label-md text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                ) : (
                  passwordStrength && (
                    <span className={`font-label text-label-md ${passwordStrength.color}`}>
                      {passwordStrength.label}
                    </span>
                  )
                )}
              </div>

              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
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
              {submitting
                ? 'Please wait…'
                : mode === 'signup'
                ? 'Create account'
                : 'Log in to Agent Trio'}
            </button>
          </form>

          <div className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-2 text-xs text-on-surface-variant">
            <span>Managing prompts or templates?</span>
            <Link to="/admin/login" className="font-label text-label-md text-primary hover:underline">
              Admin Portal →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
