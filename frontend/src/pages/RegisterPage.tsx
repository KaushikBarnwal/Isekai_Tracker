import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { usePageMeta } from '../hooks/usePageMeta';

interface RegisterPageProps {
  onAuthSuccess: (username: string) => void;
}

export function RegisterPage({ onAuthSuccess }: RegisterPageProps) {
  usePageMeta(
    'Create Hero Account | Isekai Tracker',
    'Register at the Adventurer Guild to turn your daily steps into fantasy RPG progression.'
  );
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [website, setWebsite] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanUsername = username.trim();
    if (cleanUsername.length < 3) {
      setError('Hero username must be at least 3 characters long.');
      return;
    }
    if (!/^[\w.@+-]+$/.test(cleanUsername)) {
      setError('Username may only contain letters, numbers, and @/./+/-/_ characters.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.register(cleanUsername, password, passwordConfirm, website);
      if (res.authenticated && res.username) {
        onAuthSuccess(res.username);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to register.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-12">
      <div className="rpg-panel rpg-ornament w-full max-w-md p-6 sm:p-8">
        <div className="text-center mb-7">
          <div className="text-4xl mb-3" aria-hidden="true">🛡️</div>
          <h1 className="font-rpg text-2xl font-bold rpg-accent-text tracking-wide">
            Forge Your Hero
          </h1>
          <p className="text-xs rpg-muted mt-1 uppercase tracking-widest font-rpg">
            Register at the Adventurer&apos;s Guild
          </p>
        </div>
        {error && (
          <div role="alert" className="rpg-panel p-3.5 mb-5 border-rose-600 text-xs text-rose-400">
            ⚠️ {error}
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Honeypot field for bot/spam protection */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="reg-website">Website</label>
            <input
              id="reg-website"
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="reg-username"
              className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
            >
              Hero Username
            </label>
            <input
              id="reg-username"
              type="text"
              required
              minLength={3}
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
            />
            <p className="text-[11px] rpg-muted mt-1">At least 3 characters; letters, numbers, or @/./+/-/_.</p>
          </div>
          <div>
            <label
              htmlFor="reg-password"
              className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
            />
            <p className="text-[11px] rpg-muted mt-1">Minimum 8 characters.</p>
          </div>
          <div>
            <label
              htmlFor="reg-password-confirm"
              className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
            >
              Confirm Password
            </label>
            <input
              id="reg-password-confirm"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rpg-btn w-full py-3 bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/40 text-white text-xs tracking-widest cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Inscribing Tome...' : 'Begin Your Legacy'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs rpg-muted">
          Already registered?{' '}
          <Link to="/login" className="rpg-accent-text font-bold hover:underline">
            Return to Stronghold
          </Link>
        </p>
      </div>
    </div>
  );
}
