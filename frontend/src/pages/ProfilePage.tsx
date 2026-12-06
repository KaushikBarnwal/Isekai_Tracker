import { useEffect, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { usePageMeta } from '../hooks/usePageMeta';
import type { ProfileData } from '../types/api';

export function ProfilePage() {
  usePageMeta(
    'Hero Profile & DNA | Isekai Tracker',
    'Customize your hero visual description and AI generation seed for Isekai Tracker chronicles.'
  );
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [visualDescription, setVisualDescription] = useState('');
  const [aiSeed, setAiSeed] = useState<string>('42');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    apiClient
      .getProfile()
      .then((res) => {
        if (!active) return;
        setProfile(res);
        setVisualDescription(res.visual_description);
        setAiSeed(String(res.ai_seed));
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Failed to load profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  async function handleSave(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmedDesc = visualDescription.trim();
    const parsedSeed = Number.parseInt(aiSeed, 10);
    if (trimmedDesc.length < 10) {
      setError('Visual description must be at least 10 characters.');
      setStatusMessage(null);
      return;
    }
    if (Number.isNaN(parsedSeed) || parsedSeed < 0) {
      setError('AI generation seed must be a non-negative integer.');
      setStatusMessage(null);
      return;
    }
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const updated = await apiClient.updateProfile({
        visual_description: trimmedDesc,
        ai_seed: parsedSeed,
      });
      setProfile(updated);
      setStatusMessage('Hero narrative DNA updated successfully!');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }
  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center rpg-muted font-rpg uppercase tracking-widest text-xs">
        Loading Hero Profile...
      </div>
    );
  }
  if (!profile) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16">
        <div role="alert" className="rpg-panel p-6 border-rose-600 text-rose-400">
          ⚠️ {error || 'Profile unavailable.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 pt-14 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className="w-12 h-12 rounded-sm border-2 flex items-center justify-center text-2xl flex-shrink-0"
            style={{ borderColor: 'var(--rpg-accent)', background: 'var(--rpg-accent-dim)' }}
          >
            🧙‍♂️
          </div>
          <div className="min-w-0">
            <h1 className="font-rpg text-2xl font-bold rpg-heading tracking-wide">
              Hero Profile &amp; DNA
            </h1>
            <p className="rpg-muted text-sm">
              Customize how your protagonist appears in AI-generated chronicle scenes
            </p>
          </div>
        </div>
        <Link
          to="/dashboard"
          className="rpg-btn rpg-panel px-4 py-2 text-sm rpg-accent-text hover:brightness-125 tracking-wide self-start flex-shrink-0"
        >
          ← Stronghold
        </Link>
      </div>
      {statusMessage && (
        <div role="status" className="rpg-panel p-4 border-emerald-600 text-sm text-emerald-400">
          ✨ {statusMessage}
        </div>
      )}
      {error && (
        <div role="alert" className="rpg-panel p-4 border-rose-600 text-sm text-rose-400">
          ⚠️ {error}
        </div>
      )}
      <div className="rpg-panel rpg-ornament p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div className="min-w-0">
          <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
            Username
          </span>
          <p className="font-rpg font-bold rpg-heading mt-0.5 break-words">{profile.username}</p>
        </div>
        <div className="min-w-0">
          <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
            Linked Email
          </span>
          <p className="rpg-heading mt-0.5 break-all">{profile.email || 'Not linked yet'}</p>
        </div>
        <div>
          <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
            Class
          </span>
          <p className="font-rpg font-bold rpg-accent-text mt-0.5">{profile.character_class}</p>
        </div>
        <div>
          <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
            Google Fit
          </span>
          <p className="font-bold mt-0.5">
            {profile.google_fit_connected ? (
              <span className="text-emerald-400">Connected</span>
            ) : (
              <span className="rpg-muted">Disconnected</span>
            )}
          </p>
        </div>
      </div>
      <form onSubmit={handleSave} noValidate className="rpg-panel p-6 space-y-4">
        <div>
          <label
            htmlFor="profile-visual-desc"
            className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
          >
            Visual Description (AI Prompt DNA)
          </label>
          <textarea
            id="profile-visual-desc"
            rows={4}
            required
            minLength={10}
            value={visualDescription}
            onChange={(e) => setVisualDescription(e.target.value)}
            className="rpg-input w-full px-3.5 py-2.5 text-sm"
          />
        </div>
        <div>
          <label
            htmlFor="profile-ai-seed"
            className="block text-[11px] font-rpg font-bold uppercase tracking-widest rpg-muted mb-1.5"
          >
            AI Generation Seed
          </label>
          <input
            id="profile-ai-seed"
            type="number"
            min={0}
            required
            value={aiSeed}
            onChange={(e) => setAiSeed(e.target.value)}
            className="rpg-input w-40 px-3.5 py-2 text-sm"
            style={{ fontFamily: 'var(--font-mono)' }}
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rpg-btn px-6 py-2.5 bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/40 text-white text-xs tracking-widest cursor-pointer disabled:opacity-50"
        >
          {saving ? 'Inscribing...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
