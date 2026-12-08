import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError, getCached } from '../api/client';
import { useToast } from '../components/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { AchievementBadge, AchievementsData } from '../types/api';

const CATEGORIES = ['ALL', 'STREAK', 'LOOT', 'STEPS', 'EXPLORATION'] as const;

function rarityClass(rarity: string): string {
  switch (rarity) {
    case 'Legendary':
      return 'rpg-rarity-legendary';
    case 'Epic':
      return 'rpg-rarity-epic';
    case 'Rare':
      return 'rpg-rarity-rare';
    default:
      return 'rpg-rarity-common';
  }
}

export function AchievementsPage() {
  usePageMeta(
    'Trophy Hall & Achievements | Isekai Tracker',
    'Unlock milestone badges and bonus EXP for step streaks, rare loot discoveries, and realm progression.'
  );
  const [data, setData] = useState<AchievementsData | null>(() => getCached<AchievementsData>('/api/achievements') ?? null);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('ALL');
  const [loading, setLoading] = useState(() => !getCached<AchievementsData>('/api/achievements'));
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    apiClient
      .getAchievements()
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.newly_unlocked.length > 0) {
          const first = res.newly_unlocked[0];
          const extra =
            res.newly_unlocked.length > 1 ? ` (+${res.newly_unlocked.length - 1} more)` : '';
          showToast(
            `🏆 Unlocked ${first.title}${extra}! (+${res.newly_unlocked.reduce((s, b) => s + b.reward_exp, 0)} EXP)`,
            'success'
          );
        }
      })
      .catch((err) => {
        if (active) {
          showToast(
            err instanceof ApiError ? err.message : 'Failed to load achievements.',
            'error'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const visibleBadges = useMemo<AchievementBadge[]>(() => {
    if (!data) return [];
    const list =
      category === 'ALL'
        ? data.badges
        : data.badges.filter((b) => b.category === category);
    return [...list].sort((a, b) => Number(b.unlocked) - Number(a.unlocked));
  }, [data, category]);
  const completionPct = data && data.total_count > 0
    ? Math.round((data.unlocked_count / data.total_count) * 100)
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pt-14">
      <div className="mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-sm border-2 flex items-center justify-center text-2xl"
            style={{ borderColor: 'var(--rpg-accent)', background: 'var(--rpg-accent-dim)' }}
          >
            🏆
          </div>
          <div>
            <h1 className="font-rpg text-2xl font-bold rpg-heading tracking-wide">
              Trophy Hall
            </h1>
            <p className="rpg-muted text-sm tracking-wide">
              Earn milestone badges and bonus EXP across streaks, loot, and exploration
            </p>
          </div>
        </div>
        <Link
          to="/dashboard"
          className="rpg-btn rpg-panel px-4 py-2 text-sm rpg-accent-text hover:brightness-125 tracking-wide"
        >
          ← Stronghold
        </Link>
      </div>
      {/* COMPLETION PROGRESS + FILTER TABS */}
      <div className="rpg-panel p-5 mb-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-rpg font-bold uppercase tracking-widest rpg-heading">
            Guild Mastery
          </span>
          <span style={{ fontFamily: 'var(--font-mono)' }} className="rpg-accent-text font-bold">
            {data ? `${data.unlocked_count} / ${data.total_count}` : '0 / 15'} Unlocked ({completionPct}%)
          </span>
        </div>
        <div className="stat-bar-track relative" style={{ height: '18px' }}>
          <div
            className="stat-bar-fill bg-gradient-to-r from-amber-700 to-amber-500"
            style={{ width: `${completionPct}%` }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1" role="group" aria-label="Achievement categories">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rpg-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                category === cat
                  ? 'rpg-accent-text border'
                  : 'rpg-panel rpg-muted hover:brightness-110'
              }`}
              style={
                category === cat
                  ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                  : undefined
              }
            >
              {cat}
            </button>
          ))}
        </div>
      </div>
      {loading ? (
        <div className="rpg-panel p-12 text-center rpg-muted font-rpg uppercase tracking-widest text-xs">
          Polishing Guild Trophies...
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBadges.map((badge) => (
            <div
              key={badge.slug}
              className={`rpg-panel p-5 flex flex-col justify-between transition-all ${
                badge.unlocked ? 'ring-1 ring-amber-500/40' : 'opacity-80'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-sm border-2 flex items-center justify-center text-2xl flex-shrink-0 ${
                        badge.unlocked ? '' : 'grayscale opacity-50'
                      }`}
                      style={{
                        borderColor: badge.unlocked ? 'var(--rpg-accent)' : 'var(--rpg-border)',
                        background: badge.unlocked ? 'var(--rpg-accent-dim)' : 'transparent',
                      }}
                    >
                      {badge.icon}
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-bold uppercase tracking-widest rpg-muted block">
                        {badge.category}
                      </span>
                      <h2 className="font-rpg text-sm font-bold rpg-heading leading-tight">
                        {badge.title}
                      </h2>
                    </div>
                  </div>
                  <span className={`rpg-tag flex-shrink-0 ${rarityClass(badge.rarity)}`}>
                    {badge.rarity}
                  </span>
                </div>
                <p className="text-xs rpg-muted leading-relaxed mb-4">{badge.description}</p>
              </div>
              <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--rpg-border)' }}>
                <div className="flex items-center justify-between text-[11px]" style={{ fontFamily: 'var(--font-mono)' }}>
                  <span className="rpg-accent-text font-bold">+{badge.reward_exp} EXP</span>
                  {badge.unlocked ? (
                    <span className="text-emerald-400 font-bold uppercase tracking-wider text-[10px]">
                      ✓ Unlocked
                    </span>
                  ) : (
                    <span className="rpg-muted">
                      {badge.progress.toLocaleString()} / {badge.target.toLocaleString()}
                    </span>
                  )}
                </div>
                <div className="stat-bar-track" style={{ height: '10px' }}>
                  <div
                    className={`stat-bar-fill ${
                      badge.unlocked
                        ? 'bg-gradient-to-r from-emerald-700 to-emerald-400'
                        : 'bg-gradient-to-r from-amber-700 to-amber-500'
                    }`}
                    style={{ width: `${badge.progress_percentage}%` }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
