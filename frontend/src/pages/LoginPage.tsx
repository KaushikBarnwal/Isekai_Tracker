import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { usePageMeta } from '../hooks/usePageMeta';

interface LoginPageProps {
  onLoginSuccess: (username: string) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  usePageMeta(
    'Sign In | Isekai Tracker',
    'Sign in to your Isekai Tracker hero account to view your stronghold, inventory, and adventure chronicles.'
  );
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const cleanUsername = username.trim();
    if (!cleanUsername) {
      setError('Please enter your hero username.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.login(cleanUsername, password);
      if (res.authenticated && res.username) {
        onLoginSuccess(res.username);
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-[78vh] flex items-center justify-center px-4 py-12">
      <div className="rpg-panel rpg-ornament w-full max-w-md p-6 sm:p-8">
        <div className="text-center mb-7">
          <div className="text-4xl mb-3" aria-hidden="true">⚔️</div>
          <h1 className="font-rpg text-2xl font-bold rpg-accent-text tracking-wide">
            Return to Stronghold
          </h1>
          <p className="text-xs rpg-muted mt-1 uppercase tracking-widest font-rpg">
            Sign in to continue your chronicle
          </p>
        </div>
        {error && (
          <div role="alert" className="rpg-panel p-3.5 mb-5 border-rose-600 text-xs text-rose-400">
            ⚠️ {error}
          </div>
        )}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="login-username"
              className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
            >
              Hero Username
            </label>
            <input
              id="login-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label
              htmlFor="login-password"
              className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="rpg-btn w-full py-3 bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/40 text-white text-xs tracking-widest cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'Summoning...' : 'Enter the Realm'}
          </button>
        </form>
        <p className="mt-6 text-center text-xs rpg-muted">
          New adventurer?{' '}
          <Link to="/register" className="rpg-accent-text font-bold hover:underline">
            Begin Your Legacy
          </Link>
        </p>
      </div>
    </div>
  );
}
