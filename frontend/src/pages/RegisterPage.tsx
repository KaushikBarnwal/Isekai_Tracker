import { useState, type SubmitEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';

interface RegisterPageProps {
  onAuthSuccess: (username: string) => void;
}

export function RegisterPage({ onAuthSuccess }: RegisterPageProps) {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiClient.register(username, password, passwordConfirm);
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
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
      <div className="rpg-panel rpg-ornament w-full max-w-md p-8">
        <div className="text-center mb-7">
          <div className="text-4xl mb-3">🛡️</div>
          <h1 className="font-rpg text-2xl font-bold rpg-accent-text tracking-wide">
            Forge Your Hero
          </h1>
          <p className="text-xs rpg-muted mt-1 uppercase tracking-widest font-rpg">
            Register at the Adventurer&apos;s Guild
          </p>
        </div>
        {error && (
          <div className="rpg-panel p-3.5 mb-5 border-rose-600 text-xs text-rose-400">
            ⚠️ {error}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5">
              Hero Username
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
              placeholder="Choose a hero name"
            />
          </div>
          <div>
            <label className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
              placeholder="••••••••"
            />
          </div>
          <div>
            <label className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5">
              Confirm Password
            </label>
            <input
              type="password"
              required
              value={passwordConfirm}
              onChange={(e) => setPasswordConfirm(e.target.value)}
              className="rpg-input w-full px-3.5 py-2.5 text-sm"
              placeholder="••••••••"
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
