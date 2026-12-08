import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError, getCached } from '../api/client';
import { StepAnalyticsPanel } from '../components/StepAnalyticsPanel';
import { useToast } from '../components/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { DashboardData, InventoryItem } from '../types/api';

function ActiveGearTile({
  label,
  emoji,
  slot,
  activeColorClass,
  activeBorderClass,
}: {
  label: string;
  emoji: string;
  slot: InventoryItem | null;
  activeColorClass: string;
  activeBorderClass: string;
}) {

  return (
    <div className="flex flex-col items-center gap-1.5 group">
      <div
        className={`w-13 h-13 rounded-sm border-2 flex items-center justify-center transition-all duration-200 group-hover:scale-105 ${
          slot ? activeBorderClass : 'border-dashed bg-black/10'
        }`}
        style={!slot ? { borderColor: 'var(--rpg-border)' } : undefined}
      >
        <span className={`text-2xl ${!slot ? 'opacity-20 grayscale' : ''}`}>{emoji}</span>
      </div>
      <span
        className={`text-[9px] font-bold uppercase tracking-wider text-center leading-tight ${
          slot ? activeColorClass : 'rpg-muted'
        }`}
      >
        {slot ? slot.item.name : label}
      </span>
    </div>
  );
}

export function DashboardPage() {
  usePageMeta(
    'Stronghold Dashboard | Isekai Tracker',
    'View your hero level, HP, MP, EXP progression, active gear, and daily Google Fit step quest.'
  );
  const [data, setData] = useState<DashboardData | null>(() => getCached<DashboardData>('/api/dashboard') ?? null);
  const [loading, setLoading] = useState(() => !getCached<DashboardData>('/api/dashboard'));
  const [syncing, setSyncing] = useState(false);
  const [scouting, setScouting] = useState(false);
  const [analyticsRefreshKey, setAnalyticsRefreshKey] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { showToast } = useToast();
  useEffect(() => {
    let active = true;
    apiClient
      .getDashboard()
      .then((res) => {
        if (!active) return;
        setData(res);
        if (res.newly_unlocked_badges.length > 0) {
          const first = res.newly_unlocked_badges[0];
          const extra =
            res.newly_unlocked_badges.length > 1
              ? ` (+${res.newly_unlocked_badges.length - 1} more)`
              : '';
          showToast(`🏆 Unlocked ${first.title}${extra}!`, 'success');
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof ApiError ? err.message : 'Failed to load stronghold.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);
  async function handleSyncDestiny() {
    if (!data?.player.google_fit_connected) {
      window.location.href = '/login-fit/';
      return;
    }
    setSyncing(true);
    try {
      const res = await apiClient.syncFit();
      if (res.needs_oauth) {
        window.location.href = '/login-fit/';
        return;
      }
      showToast(res.message, 'success');
      const refreshed = await apiClient.getDashboard();
      setData(refreshed);
      setAnalyticsRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to sync Google Fit.';
      showToast(msg, 'error');
    } finally {
      setSyncing(false);
    }
  }
  async function handleSeverConnection() {
    try {
      const res = await apiClient.unsyncFit();
      showToast(res.message, 'success');
      const refreshed = await apiClient.getDashboard();
      setData(refreshed);
      setAnalyticsRefreshKey((k) => k + 1);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to disconnect Google Fit.';
      showToast(msg, 'error');
    }
  }

  async function handleScoutMission() {
    setScouting(true);
    try {
      const mission = await apiClient.scoutMission();
      setData((prev) => (prev ? { ...prev, today_mission: mission } : prev));
      if (mission.status === 'ACTIVE') {
        showToast(
          `⚔️ ${mission.tier} Encounter: ${mission.enemy_name} (${mission.target_steps.toLocaleString()} steps)!`,
          'success'
        );
      } else {
        showToast('🕊️ Scouts report peaceful roads today — +10% natural recovery tonight.', 'success');
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to scout mission.', 'error');
    } finally {
      setScouting(false);
    }
  }
  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-16 text-center rpg-muted font-rpg tracking-widest uppercase text-xs">
        Summoning your Stronghold...
      </div>
    );
  }
  if (!data) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16">
        <div className="rpg-panel rpg-ornament p-8 text-center">
          <span className="text-6xl mb-4 block">🌌</span>
          <h2 className="font-rpg text-2xl font-bold rpg-heading mb-2">An Empty Destiny</h2>
          <p className="text-sm rpg-muted">{loadError || 'Unable to load hero data.'}</p>
        </div>
      </div>
    );
  }
  const { player, today_steps, step_goal, step_progress_percentage, equipment } = data;

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pt-14">
      {/* HERO BANNER */}
      <div className="rpg-panel rpg-ornament overflow-hidden mb-6">
        <div className="p-6 md:p-8">
          <div className="flex flex-col md:flex-row items-center gap-6">
            {/* LEFT: Avatar + Identity */}
            <div className="flex items-center gap-5 flex-shrink-0">
              <div className="relative">
                <div
                  className="w-20 h-20 md:w-24 md:h-24 rounded bg-black/30 border-2 flex items-center justify-center text-4xl md:text-5xl relative"
                  style={{ borderColor: 'var(--rpg-accent)' }}
                >
                  <div
                    className="absolute inset-0 rounded"
                    style={{ boxShadow: 'inset 0 0 20px var(--rpg-glow)' }}
                  />
                  {player.avatar_emoji || '🧙‍♂️'}
                </div>
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold rpg-heading tracking-wide">
                  @{player.username}
                </h1>
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span
                    className="inline-block px-2.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-widest rpg-accent-text"
                    style={{
                      background: 'var(--rpg-accent-dim)',
                      border: '1px solid var(--rpg-accent)',
                    }}
                  >
                    {player.character_class}
                  </span>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-sm text-[10px] font-bold uppercase tracking-widest border ${
                      player.current_streak > 0
                        ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                        : 'rpg-muted'
                    }`}
                    style={
                      player.current_streak > 0
                        ? undefined
                        : { borderColor: 'var(--rpg-border)' }
                    }
                  >
                    🔥 {player.current_streak > 0 ? `${player.current_streak}-Day Streak` : '0-Day Streak'}
                  </span>
                </div>
              </div>
            </div>
            {/* CENTER: Location */}
            <div className="flex-1 flex items-center gap-3 md:justify-center">
              <span className="text-3xl md:text-4xl hidden md:block">🗺️</span>
              <div className="text-center md:text-left">
                <p className="rpg-muted text-[10px] md:text-xs font-bold uppercase tracking-widest mb-0.5">
                  {player.world_region}
                </p>
                <h2 className="font-rpg text-base md:text-lg font-bold rpg-heading tracking-wide">
                  {player.current_location}
                </h2>
              </div>
            </div>
            {/* RIGHT: Hero Level */}
            <div className="flex-shrink-0">
              <div
                className="rpg-panel px-6 py-4 text-center"
                style={{ borderColor: 'var(--rpg-accent)', borderWidth: '2px' }}
              >
                <p className="text-[9px] rpg-muted font-bold uppercase tracking-widest mb-1 font-rpg">
                  Hero Level
                </p>
                <p
                  className="text-4xl md:text-5xl font-bold rpg-accent-text font-rpg leading-none"
                  style={{ textShadow: '0 0 20px var(--rpg-glow)' }}
                >
                  {player.level}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ACTIVE CONSUMABLE BUFFS */}
      {(player.active_buffs.exp_multiplier > 1 ||
        player.active_buffs.vitality_hp_bonus > 0 ||
        player.active_buffs.vitality_mana_bonus > 0) && (
        <div
          className="rpg-panel p-4 mb-6 flex flex-wrap items-center justify-between gap-3 border-amber-500/50"
          role="status"
        >
          <span className="font-rpg text-xs font-bold uppercase tracking-widest rpg-accent-text">
            🧪 Active Guild Buffs
          </span>
          <div className="flex flex-wrap gap-2">
            {player.active_buffs.exp_multiplier > 1 && (
              <span
                className="rpg-tag text-amber-300"
                style={{
                  borderColor: 'rgba(212,160,23,0.45)',
                  background: 'rgba(212,160,23,0.12)',
                }}
              >
                🌟 {Math.round((player.active_buffs.exp_multiplier - 1) * 100)}% EXP Boost (24h)
              </span>
            )}
            {player.active_buffs.vitality_hp_bonus > 0 && (
              <span
                className="rpg-tag text-rose-300"
                style={{
                  borderColor: 'rgba(220,38,38,0.4)',
                  background: 'rgba(220,38,38,0.12)',
                }}
              >
                ❤️ +{player.active_buffs.vitality_hp_bonus} HP Surge
              </span>
            )}
            {player.active_buffs.vitality_mana_bonus > 0 && (
              <span
                className="rpg-tag text-blue-300"
                style={{
                  borderColor: 'rgba(59,130,246,0.4)',
                  background: 'rgba(59,130,246,0.12)',
                }}
              >
                ✨ +{player.active_buffs.vitality_mana_bonus} MP Surge
              </span>
            )}
          </div>
        </div>
      )}

      {/* ACTIVE MISSION / DAILY ENCOUNTER */}
      <div className="rpg-panel p-5 mb-6">
        {data.today_mission ? (
          data.today_mission.status === 'ACTIVE' ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-2xl" aria-hidden="true">⚔️</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-rpg font-bold uppercase tracking-widest text-rose-400">
                        Daily Bounty
                      </span>
                      <span
                        className={`rpg-tag ${
                          data.today_mission.tier === 'BOSS'
                            ? 'rpg-rarity-legendary'
                            : data.today_mission.tier === 'ELITE'
                              ? 'rpg-rarity-epic'
                              : 'rpg-rarity-rare'
                        }`}
                      >
                        {data.today_mission.tier}
                      </span>
                    </div>
                    <h3 className="font-rpg text-lg font-bold rpg-heading truncate">
                      {data.today_mission.enemy_name}
                    </h3>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
                  <span
                    className="rpg-tag text-emerald-300"
                    style={{ borderColor: 'rgba(16,185,129,0.35)', background: 'rgba(16,185,129,0.1)' }}
                  >
                    ✨ +{data.today_mission.reward_exp} EXP
                  </span>
                  <span
                    className="rpg-tag text-rose-300"
                    style={{ borderColor: 'rgba(220,38,38,0.35)', background: 'rgba(220,38,38,0.1)' }}
                  >
                    💔 -{data.today_mission.hp_penalty} HP Risk
                  </span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
                  <span className="rpg-muted">
                    Steps to defeat ({today_steps >= data.today_mission.target_steps ? 'Victory secured at midnight!' : 'Resolves at midnight'})
                  </span>
                  <span className="rpg-accent-text font-bold">
                    {today_steps.toLocaleString()} / {data.today_mission.target_steps.toLocaleString()}
                  </span>
                </div>
                <div className="stat-bar-track relative" style={{ height: '18px' }}>
                  <div
                    className={`stat-bar-fill ${
                      today_steps >= data.today_mission.target_steps
                        ? 'bg-gradient-to-r from-emerald-700 to-emerald-400'
                        : 'bg-gradient-to-r from-rose-700 to-amber-500'
                    }`}
                    style={{ width: `${data.today_mission.progress_percentage}%` }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span
                      className="text-[9px] font-bold text-white/90 uppercase tracking-widest"
                      style={{ fontFamily: 'var(--font-mono)' }}
                    >
                      {data.today_mission.progress_percentage.toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : data.today_mission.status === 'PEACEFUL' ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">🕊️</span>
                <div>
                  <p className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
                    Daily Patrol
                  </p>
                  <p className="font-rpg text-sm font-bold rpg-heading">
                    Peaceful Roads Today — No enemy ambush spawned (+10% HP rest tonight)
                  </p>
                </div>
              </div>
              <span className="rpg-tag rpg-rarity-common">Safe Travel</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-2xl" aria-hidden="true">
                  {data.today_mission.status === 'VICTORY' ? '🏆' : '💔'}
                </span>
                <div>
                  <p className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
                    Encounter Resolved
                  </p>
                  <p className="font-rpg text-sm font-bold rpg-heading">
                    {data.today_mission.status === 'VICTORY'
                      ? `Defeated ${data.today_mission.enemy_name} (+${data.today_mission.reward_exp} EXP)`
                      : `Escaped ${data.today_mission.enemy_name} (-${data.today_mission.hp_penalty} HP)`}
                  </p>
                </div>
              </div>
              <span
                className={`rpg-tag ${
                  data.today_mission.status === 'VICTORY' ? 'rpg-rarity-epic' : 'rpg-rarity-common'
                }`}
              >
                {data.today_mission.status}
              </span>
            </div>
          )
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">🧭</span>
              <div>
                <p className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted">
                  Daily Encounter
                </p>
                <p className="text-sm rpg-heading font-semibold">
                  Send guild scouts ahead to check for today&apos;s enemy ambush (55% spawn chance).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={scouting}
              onClick={handleScoutMission}
              className="rpg-btn px-4 py-2 text-xs bg-gradient-to-br from-rose-700 to-rose-900 border border-rose-400/40 text-white cursor-pointer disabled:opacity-50 self-start sm:self-center flex-shrink-0"
            >
              {scouting ? 'Scouting...' : '⚔️ Scout Ahead'}
            </button>
          </div>
        )}
      </div>

      {/* STATS ROW (3 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        {/* COLUMN 1: Combat Vitals */}
        <div className="rpg-panel p-5">
          <h3 className="text-[11px] font-rpg font-bold rpg-muted mb-5 uppercase tracking-widest flex items-center gap-2">
            <span className="text-rose-400">❤️</span> COMBAT VITALS
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between items-end mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-rose-400 font-bold tracking-widest uppercase text-xs font-rpg">
                    HP
                  </span>
                  {player.current_hp < player.hp && (
                    <Link
                      to="/inventory"
                      className="text-[10px] font-bold uppercase tracking-wider rpg-accent-text underline"
                    >
                      🧪 Heal
                    </Link>
                  )}
                </div>
                <span className="text-rose-300 font-mono text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
                  {player.current_hp} <span className="rpg-muted">/ {player.hp}</span>
                </span>
              </div>
              <div className="stat-bar-track" style={{ borderColor: 'rgba(220,38,38,0.3)' }}>
                <div
                  className="stat-bar-fill bg-gradient-to-r from-rose-700 to-rose-500"
                  style={{ width: `${Math.min((player.current_hp / Math.max(player.hp, 1)) * 100, 100)}%` }}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-end mb-1.5">
                <span className="text-blue-400 font-bold tracking-widest uppercase text-xs font-rpg">
                  MP
                </span>
                <span className="text-blue-300 font-mono text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
                  {player.mana}
                </span>
              </div>
              <div className="stat-bar-track" style={{ borderColor: 'rgba(59,130,246,0.3)' }}>
                <div className="stat-bar-fill bg-gradient-to-r from-blue-700 to-blue-500 w-full" />
              </div>
            </div>
          </div>
        </div>

        {/* COLUMN 2: Progression */}
        <div className="rpg-panel p-5">
          <h3 className="text-[11px] font-rpg font-bold rpg-muted mb-5 uppercase tracking-widest flex items-center gap-2">
            <span className="text-amber-400">⚡</span> PROGRESSION
          </h3>
          <div className="space-y-4">
            <div>
              <div className="flex justify-between items-end mb-1.5">
                <span className="rpg-accent-text font-bold tracking-widest uppercase text-[10px] font-rpg">
                  ✨ Experience
                </span>
                <span
                  className="font-mono text-xs"
                  style={{ fontFamily: 'var(--font-mono)', color: 'var(--rpg-accent)' }}
                >
                  {player.exp} <span className="rpg-muted">/ {player.exp_to_next_level}</span>
                </span>
              </div>
              <div
                className="stat-bar-track relative"
                style={{ borderColor: 'rgba(212,160,23,0.3)', height: '20px' }}
              >
                <div
                  className="stat-bar-fill bg-gradient-to-r from-amber-700 to-amber-500"
                  style={{ width: `${player.exp_progress_percentage}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span
                    className="text-[9px] font-bold text-white/80 drop-shadow-md uppercase tracking-widest"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {player.exp_progress_percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
            <div>
              <div className="flex justify-between items-end mb-1.5">
                <span className="text-emerald-400 font-bold tracking-widest uppercase text-[10px] font-rpg">
                  👟 Daily Journey
                </span>
                <span
                  className="text-emerald-300 font-mono text-xs"
                  style={{ fontFamily: 'var(--font-mono)' }}
                >
                  {today_steps} <span className="rpg-muted">/ {step_goal}</span>
                </span>
              </div>
              <div
                className="stat-bar-track relative"
                style={{ borderColor: 'rgba(16,185,129,0.3)', height: '20px' }}
              >
                <div
                  className="stat-bar-fill bg-gradient-to-r from-emerald-700 to-emerald-500"
                  style={{ width: `${step_progress_percentage}%` }}
                />
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <span
                    className="text-[9px] font-bold text-white/80 drop-shadow-md uppercase tracking-widest"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {step_progress_percentage.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* COLUMN 3: Active Gear */}
        <div className="rpg-panel p-5">
          <h3 className="text-[11px] font-rpg font-bold rpg-muted mb-4 uppercase tracking-widest flex items-center gap-2">
            <span className="text-purple-400">🛡️</span> ACTIVE GEAR
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <ActiveGearTile
              label="Weapon"
              emoji="⚔️"
              slot={equipment.weapon}
              activeColorClass="text-blue-400"
              activeBorderClass="border-blue-500/50 bg-blue-500/10"
            />
            <ActiveGearTile
              label="Armor"
              emoji="🛡️"
              slot={equipment.armor}
              activeColorClass="text-emerald-400"
              activeBorderClass="border-emerald-500/50 bg-emerald-500/10"
            />
            <ActiveGearTile
              label="Artifact"
              emoji="💎"
              slot={equipment.artifact}
              activeColorClass="text-purple-400"
              activeBorderClass="border-purple-500/50 bg-purple-500/10"
            />
            <ActiveGearTile
              label="Consumable"
              emoji="🧪"
              slot={equipment.consumable}
              activeColorClass="text-amber-400"
              activeBorderClass="border-amber-500/50 bg-amber-500/10"
            />
          </div>
        </div>
      </div>
      {/* STREAKS & STEP CHART */}
      <StepAnalyticsPanel refreshTrigger={analyticsRefreshKey} />
      {/* TROPHY SHOWCASE */}
      <div className="rpg-panel p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <h3 className="text-[11px] font-rpg font-bold rpg-muted uppercase tracking-widest flex items-center gap-2">
            <span aria-hidden="true">🏆</span>
            TROPHY SHOWCASE ({data.unlocked_badges_count} / {data.total_badges_count})
          </h3>
          {data.recent_badges.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {data.recent_badges.map((badge) => (
                <span
                  key={badge.slug}
                  className="rpg-tag rpg-accent-text"
                  style={{
                    borderColor: 'var(--rpg-accent)',
                    background: 'var(--rpg-accent-dim)',
                  }}
                >
                  <span>{badge.icon}</span>
                  <span>{badge.title}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs rpg-muted">
              Complete step streaks, find rare loot, or unlock regions to earn badges!
            </p>
          )}
        </div>
        <Link
          to="/achievements"
          className="rpg-btn rpg-panel px-4 py-2 text-xs rpg-accent-text hover:brightness-125 tracking-wider self-start sm:self-center flex-shrink-0"
        >
          View Trophy Hall →
        </Link>
      </div>
      {/* ACTION BAR */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-3">
        <button
          onClick={handleSyncDestiny}
          disabled={syncing}
          className="rpg-btn group bg-gradient-to-br from-indigo-700 to-indigo-900 border-2 border-indigo-400/40 hover:border-indigo-300 p-5 flex items-center justify-center gap-3 text-center cursor-pointer disabled:opacity-60"
          style={{ boxShadow: '0 4px 20px rgba(79,70,229,0.2)' }}
        >
          <span className="text-2xl group-hover:rotate-12 transition-transform duration-300 relative z-10">
            🔄
          </span>
          <span className="font-rpg tracking-widest text-sm text-white relative z-10">
            {syncing
              ? 'Syncing...'
              : player.google_fit_connected
                ? 'Sync Destiny'
                : 'Connect Google Fit'}
          </span>
        </button>
        <Link
          to="/inventory"
          className="rpg-btn group rpg-panel border-2 hover:border-emerald-500/50 p-5 flex items-center justify-center gap-3 text-center"
        >
          <span className="text-2xl group-hover:scale-110 transition-transform duration-300">🎒</span>
          <span className="font-rpg tracking-widest text-sm rpg-heading">Open Bag</span>
        </Link>
        <Link
          to="/chronicles"
          className="rpg-btn group rpg-panel border-2 hover:border-amber-500/50 p-5 flex items-center justify-center gap-3 text-center"
        >
          <span className="text-2xl group-hover:scale-110 transition-transform duration-300">📜</span>
          <span className="font-rpg tracking-widest text-sm rpg-heading">Read Lore</span>
        </Link>
      </div>
      {/* Sever Connection */}
      {player.google_fit_connected && (
        <div className="text-center pt-2 pb-4">
          <button
            onClick={handleSeverConnection}
            className="rpg-muted hover:text-rose-400 text-[10px] font-bold uppercase tracking-widest transition-colors duration-200 inline-flex items-center gap-2 group font-rpg cursor-pointer"
          >
            <span className="group-hover:rotate-12 transition-transform">🔌</span> Sever Connection
          </button>
        </div>
      )}
    </div>
  );
}
