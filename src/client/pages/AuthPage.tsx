import { useEffect, useId, useState, type SubmitEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Haze } from '../components/Haze';
import { Logo } from '../components/Logo';
import { api } from '../lib/api';
import { usePageMeta } from '../lib/seo';
import { useSession } from '../lib/session';

const GOOGLE_ERRORS: Record<string, string> = {
  'google-unavailable': 'Google sign-in is not set up on this server yet.',
  'google-state': 'That Google sign-in expired. Please try again.',
  'google-token': 'Google did not confirm the sign-in. Please try again.',
  'google-email': 'Your Google account needs a verified email address.',
};

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"
      />
      <path
        fill="#34A853"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#FBBC05"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#EA4335"
        d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"
      />
    </svg>
  );
}

export function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const signup = mode === 'signup';
  usePageMeta({
    title: signup ? 'Create your account | Nivora' : 'Sign in | Nivora',
    description: signup
      ? 'Create a free Nivora account and get a smog plan built for your household.'
      : 'Sign in to see today’s air plan for your household.',
    path: signup ? '/signup' : '/login',
    noindex: true,
  });
  const { me, refresh } = useSession();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const ids = { name: useId(), email: useId(), password: useId() };
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(GOOGLE_ERRORS[params.get('error') ?? ''] ?? '');
  const [busy, setBusy] = useState(false);
  const [google, setGoogle] = useState(false);

  useEffect(() => {
    api
      .health()
      .then((h) => setGoogle(h.google))
      .catch(() => setGoogle(false));
  }, []);

  if (me) {
    const from = (location.state as { from?: string } | null)?.from;
    return <Navigate to={me.hasProfile ? (from ?? '/app') : '/onboarding'} replace />;
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    setError('');
    if (signup && password.length < 8) {
      setError('Use at least 8 characters for your password.');
      return;
    }
    setBusy(true);
    try {
      const result = signup
        ? await api.signup({ name: name.trim(), email, password })
        : await api.login({ email, password });
      await refresh();
      navigate(result.hasProfile ? '/app' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
      setBusy(false);
    }
  }

  return (
    <div className="auth">
      <div className="auth__art">
        <Logo dark draw />
        <div>
          <h2>{signup ? 'A plan for the air your family actually breathes.' : 'Welcome back.'}</h2>
          <p>
            Live CPCB readings, the cleanest hours of the day, and steps that fit your home. Free.
          </p>
        </div>
        <Haze />
      </div>

      <main className="auth__panel" id="main">
        <h1>{signup ? 'Create your account' : 'Sign in'}</h1>
        <form className="auth__form" onSubmit={submit} noValidate>
          {google && (
            <>
              <a className="button button--google" href="/api/auth/google">
                <GoogleIcon />
                Continue with Google
              </a>
              <p className="auth__divider">or use email</p>
            </>
          )}
          {signup && (
            <label className="field" htmlFor={ids.name}>
              <span>Your name</span>
              <input
                id={ids.name}
                type="text"
                required
                maxLength={60}
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          <label className="field" htmlFor={ids.email}>
            <span>Email</span>
            <input
              id={ids.email}
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <div className="field">
            <label className="field-label" htmlFor={ids.password}>
              Password
            </label>
            <input
              id={ids.password}
              type="password"
              required
              minLength={signup ? 8 : 1}
              autoComplete={signup ? 'new-password' : 'current-password'}
              value={password}
              aria-describedby={signup ? `${ids.password}-hint` : undefined}
              onChange={(e) => setPassword(e.target.value)}
            />
            {signup && (
              <small id={`${ids.password}-hint`} className="field-hint">
                At least 8 characters.
              </small>
            )}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button button--full" disabled={busy}>
            {busy ? 'One moment' : signup ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth__switch">
          {signup ? (
            <>
              Already have an account? <Link to="/login">Sign in</Link>
            </>
          ) : (
            <>
              New to Nivora? <Link to="/signup">Create an account</Link>
            </>
          )}
        </p>
      </main>
    </div>
  );
}
