import { useEffect, useMemo, useState } from 'react';
import { apiClient, ApiError, getCached } from '../api/client';
import type { DailyStepPoint, StepAnalyticsData } from '../types/api';

const RANGES: Array<7 | 14 | 30> = [7, 14, 30];

interface StepAnalyticsPanelProps {
  refreshTrigger?: number;
}

export function StepAnalyticsPanel({ refreshTrigger = 0 }: StepAnalyticsPanelProps) {
  const [days, setDays] = useState<7 | 14 | 30>(14);
  const initialAnalytics = getCached<StepAnalyticsData>('/api/analytics?days=14') ?? null;
  const [analytics, setAnalytics] = useState<StepAnalyticsData | null>(initialAnalytics);
  const [selectedDay, setSelectedDay] = useState<DailyStepPoint | null>(
    initialAnalytics ? (initialAnalytics.history[initialAnalytics.history.length - 1] ?? null) : null
  );
  const [loading, setLoading] = useState(!initialAnalytics);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    apiClient
      .getAnalytics(days)
      .then((res) => {
        if (!active) return;
        setError(null);
        setAnalytics(res);
        setSelectedDay(res.history[res.history.length - 1] ?? null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof ApiError ? err.message : 'Unable to load step analytics.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days, refreshTrigger]);
  function handleRangeChange(range: 7 | 14 | 30) {
    if (range === days) return;
    const cached = getCached<StepAnalyticsData>(`/api/analytics?days=${range}`);
    if (cached) {
      setAnalytics(cached);
      setSelectedDay(cached.history[cached.history.length - 1] ?? null);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);
    setDays(range);
  }
  const maxSteps = useMemo(() => {
    if (!analytics) return 10000;
    const peak = Math.max(...analytics.history.map((d) => d.steps), analytics.step_goal);
    return Math.max(peak, 1000);
  }, [analytics]);

  const goalLinePercent = analytics
    ? Math.min((analytics.step_goal / maxSteps) * 100, 100)
    : 100;

  return (
    <section className="rpg-panel p-5 md:p-6 mb-6" aria-label="Step streaks and history chart">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-[11px] font-rpg font-bold rpg-muted uppercase tracking-widest flex items-center gap-2">
            <span className="text-emerald-400" aria-hidden="true">📊</span>
            JOURNEY CHRONICLE &amp; STREAKS
          </h3>
          <p className="text-xs rpg-muted mt-1">
            Hit {analytics ? analytics.step_goal.toLocaleString() : '10,000'} steps daily to extend
            your guild streak
          </p>
        </div>
        <div className="flex items-center gap-1.5 self-start sm:self-auto" role="group" aria-label="Chart range">
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => handleRangeChange(r)}
              className={`rpg-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                days === r ? 'rpg-accent-text border' : 'rpg-panel rpg-muted hover:brightness-110'
              }`}
              style={
                days === r
                  ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                  : undefined
              }
            >
              {r}D
            </button>
          ))}
        </div>
      </div>
      {error && (
        <div role="alert" className="rpg-panel p-3.5 mb-4 border-rose-600 text-xs text-rose-400">
          ⚠️ {error}
        </div>
      )}
      {loading && !analytics ? (
        <div className="py-12 text-center rpg-muted font-rpg text-xs uppercase tracking-widest">
          Charting your footsteps...
        </div>
      ) : analytics ? (
        <div className="space-y-5">
          {/* STREAK & SUMMARY CARDS */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rpg-panel p-3.5">
              <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted block">
                🔥 Current Streak
              </span>
              <p
                className="text-xl font-bold text-amber-400 mt-1"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {analytics.current_streak}{' '}
                <span className="text-xs font-normal rpg-muted">
                  {analytics.current_streak === 1 ? 'day' : 'days'}
                </span>
              </p>
            </div>
            <div className="rpg-panel p-3.5">
              <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted block">
                🏆 Best Streak
              </span>
              <p
                className="text-xl font-bold rpg-heading mt-1"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {analytics.longest_streak}{' '}
                <span className="text-xs font-normal rpg-muted">
                  {analytics.longest_streak === 1 ? 'day' : 'days'}
                </span>
              </p>
            </div>
            <div className="rpg-panel p-3.5">
              <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted block">
                👟 {analytics.days}D Avg
              </span>
              <p
                className="text-xl font-bold text-emerald-400 mt-1"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {analytics.period_average.toLocaleString()}
              </p>
            </div>
            <div className="rpg-panel p-3.5">
              <span className="text-[10px] font-rpg font-bold uppercase tracking-widest rpg-muted block">
                🗺️ Total Steps
              </span>
              <p
                className="text-xl font-bold rpg-accent-text mt-1"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                {analytics.total_steps.toLocaleString()}
              </p>
            </div>
          </div>
          {/* SELECTED DAY INSPECTOR */}
          {selectedDay && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-sm border text-xs"
              style={{ borderColor: 'var(--rpg-border)', background: 'var(--rpg-bg)' }}
            >
              <span className="font-bold rpg-heading" style={{ fontFamily: 'var(--font-mono)' }}>
                📅 {selectedDay.date}
              </span>
              <div className="flex items-center gap-3" style={{ fontFamily: 'var(--font-mono)' }}>
                <span className="text-emerald-400 font-bold">
                  {selectedDay.steps.toLocaleString()} steps
                </span>
                <span
                  className={`rpg-tag ${
                    selectedDay.goal_met
                      ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
                      : 'rpg-muted border-slate-600/40'
                  }`}
                >
                  {selectedDay.goal_met ? 'Goal Met' : `${Math.round((selectedDay.steps / analytics.step_goal) * 100)}%`}
                </span>
              </div>
            </div>
          )}
          {/* BAR CHART */}
          <div className="relative pt-6 pb-2">
            {/* Chart Plot Area */}
            <div className="relative h-44 flex items-end gap-1 sm:gap-1.5 border-b pb-1" style={{ borderColor: 'var(--rpg-border)' }}>
              {/* Goal Line */}
              <div
                className="absolute left-0 right-0 border-t border-dashed border-emerald-500/50 pointer-events-none z-10 flex justify-end"
                style={{ bottom: `${goalLinePercent}%` }}
              >
                <span
                  className="text-[9px] uppercase tracking-wider text-emerald-400 px-1.5 -mt-4 rounded-sm"
                  style={{ background: 'var(--rpg-surface)', fontFamily: 'var(--font-mono)' }}
                >
                  Goal {analytics.step_goal.toLocaleString()}
                </span>
              </div>
              {analytics.history.map((point) => {
                const heightPct = point.steps > 0 ? Math.max((point.steps / maxSteps) * 100, 4) : 2;
                const isSelected = selectedDay?.date === point.date;
                return (
                  <button
                    key={point.date}
                    type="button"
                    onMouseEnter={() => setSelectedDay(point)}
                    onFocus={() => setSelectedDay(point)}
                    onClick={() => setSelectedDay(point)}
                    aria-label={`${point.date}: ${point.steps.toLocaleString()} steps`}
                    className="flex-1 min-w-0 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
                  >
                    <div
                      className={`w-full rounded-t-sm transition-all duration-300 ${
                        point.goal_met
                          ? 'bg-gradient-to-t from-emerald-700 to-emerald-400'
                          : point.steps > 0
                            ? 'bg-gradient-to-t from-amber-700 to-amber-400'
                            : 'bg-slate-700/30'
                      } ${isSelected ? 'ring-2 ring-amber-300 brightness-110' : 'group-hover:brightness-115'}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </button>
                );
              })}
            </div>
            {/* X-Axis Labels */}
            <div className="flex items-center gap-1 sm:gap-1.5 mt-2">
              {analytics.history.map((point, idx) => {
                const showLabel =
                  days === 7 ||
                  (days === 14 && (idx % 2 === 0 || idx === analytics.history.length - 1)) ||
                  (days === 30 && (idx % 5 === 0 || idx === analytics.history.length - 1));
                return (
                  <div
                    key={point.date}
                    className="flex-1 min-w-0 text-center text-[9px] rpg-muted truncate"
                    style={{ fontFamily: 'var(--font-mono)' }}
                  >
                    {showLabel ? point.label : ''}
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] rpg-muted pt-1">
            <span>
              <strong className="text-emerald-400">{analytics.goal_days_in_period}</strong> of{' '}
              {analytics.days} days hit daily step goal
            </span>
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider font-rpg">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block rounded-xs bg-emerald-500" /> Goal Met
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 inline-block rounded-xs bg-amber-500" /> In Progress
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
