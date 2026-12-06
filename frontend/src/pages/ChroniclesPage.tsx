import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { usePageMeta } from '../hooks/usePageMeta';
import type { StoryArc } from '../types/api';

export function ChroniclesPage() {
  usePageMeta(
    'The Chronicles | Isekai Tracker',
    'Read your AI-illustrated adventure saga generated from your daily real-world steps.'
  );
  const [arcs, setArcs] = useState<StoryArc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    apiClient
      .getChronicles()
      .then((res) => {
        if (active) setArcs(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Failed to load chronicles.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pt-14">
      {/* HEADER */}
      <div className="mb-10 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-sm border-2 flex items-center justify-center text-2xl"
            style={{ borderColor: 'var(--rpg-accent)', background: 'var(--rpg-accent-dim)' }}
          >
            📜
          </div>
          <div>
            <h1 className="font-rpg text-2xl font-bold rpg-heading tracking-wide">The Chronicles</h1>
            <p className="rpg-muted text-sm tracking-wide">Your legend, written in the stars</p>
          </div>
        </div>
        <Link
          to="/dashboard"
          className="rpg-btn rpg-panel px-4 py-2 text-sm rpg-accent-text hover:brightness-125 flex items-center gap-2 tracking-wide"
        >
          ← Stronghold
        </Link>
      </div>
      {error && (
        <div className="rpg-panel p-4 mb-6 border-rose-600 text-sm text-rose-400">⚠️ {error}</div>
      )}
      {loading ? (
        <div className="rpg-panel p-12 text-center rpg-muted font-rpg uppercase tracking-widest text-xs">
          Unrolling ancient scrolls...
        </div>
      ) : arcs.length === 0 ? (
        <div className="py-16 text-center">
          <div className="rpg-panel p-10 max-w-xl mx-auto">
            <span className="text-6xl mb-5 block opacity-40 grayscale">📖</span>
            <h3 className="font-rpg text-xl font-bold rpg-heading mb-3 tracking-wide">
              The Pages Are Blank
            </h3>
            <p className="rpg-muted text-sm max-w-sm mx-auto leading-relaxed mb-6">
              No chronicles have been written yet. Return to the Stronghold and begin walking to
              forge your legend!
            </p>
            <Link
              to="/dashboard"
              className="rpg-btn inline-flex items-center gap-2 rpg-accent-text border px-5 py-2.5 text-sm tracking-widest"
              style={{ borderColor: 'var(--rpg-accent)' }}
            >
              ⚔️ Return to Stronghold
            </Link>
          </div>
        </div>
      ) : (
        <div>
          {arcs.map((arc) => (
            <div key={arc.region} className="mb-14">
              {/* ARC HEADER */}
              <div className="relative mb-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full" style={{ borderTop: '1px solid var(--rpg-border)' }} />
                </div>
                <div className="relative flex justify-center">
                  <div
                    className="rpg-panel px-5 py-2.5"
                    style={{ border: '2px solid var(--rpg-border)' }}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl">🗺️</span>
                      <div>
                        <p className="rpg-accent-text font-rpg font-bold tracking-widest uppercase text-xs">
                          {arc.region}
                        </p>
                        <p className="rpg-heading font-rpg font-bold text-sm">{arc.location}</p>
                      </div>
                      <span
                        className="rpg-tag rpg-muted ml-2"
                        style={{
                          borderColor: 'var(--rpg-border)',
                          background: 'var(--rpg-accent-dim)',
                        }}
                      >
                        {arc.stories.length} {arc.stories.length === 1 ? 'Entry' : 'Entries'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              {/* STORY ENTRIES */}
              <div className="space-y-5">
                {arc.stories.map((log) => (
                  <div
                    key={log.id}
                    className="rpg-panel overflow-hidden transition-all duration-300 hover:-translate-y-0.5 group"
                  >
                    <div className="flex flex-col md:flex-row">
                      {/* IMAGE (Left 40%) */}
                      <div className="md:w-[40%] relative overflow-hidden">
                        {log.image_url ? (
                          <>
                            <div
                              className="absolute inset-0 z-10 hidden md:block"
                              style={{
                                background:
                                  'linear-gradient(to right, transparent, transparent 60%, var(--rpg-surface))',
                              }}
                            />
                            <div
                              className="absolute inset-0 z-10 md:hidden"
                              style={{
                                background: 'linear-gradient(to bottom, transparent, var(--rpg-surface))',
                              }}
                            />
                            <img
                              src={log.image_url}
                              alt={`${log.memory_summary || 'Adventure Scene'} (${log.date})`}
                              loading="lazy"
                              decoding="async"
                              className="h-56 md:h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                          </>
                        ) : (
                          <div
                            className="h-56 md:h-full flex items-center justify-center min-h-[14rem]"
                            style={{
                              background:
                                'linear-gradient(135deg, var(--rpg-surface), var(--rpg-bg))',
                            }}
                          >
                            <div className="text-center">
                              <div className="text-4xl mb-2 opacity-20">🌫️</div>
                              <span className="text-[10px] uppercase tracking-widest font-bold rpg-muted">
                                Image Lost in the Void
                              </span>
                            </div>
                          </div>
                        )}
                        <div
                          className="absolute top-3 left-3 z-20 rpg-panel px-2.5 py-1 text-center"
                          style={{
                            borderColor: 'var(--rpg-accent)',
                            borderWidth: '2px',
                            background: 'rgba(0,0,0,0.7)',
                          }}
                        >
                          <span className="text-[8px] rpg-accent-text font-bold uppercase tracking-widest block font-rpg">
                            Lv
                          </span>
                          <span className="text-lg font-bold text-white leading-none block font-rpg">
                            {log.level_at_time}
                          </span>
                        </div>
                      </div>
                      {/* CONTENT (Right 60%) */}
                      <div className="md:w-[60%] p-5 md:p-7 flex flex-col">
                        <div className="flex flex-wrap items-center gap-1.5 mb-4">
                          <span
                            className="rpg-tag text-indigo-300"
                            style={{
                              borderColor: 'rgba(99,102,241,0.3)',
                              background: 'rgba(99,102,241,0.1)',
                            }}
                          >
                            📅 {log.date}
                          </span>
                          {log.steps_taken > 0 && (
                            <span
                              className="rpg-tag text-emerald-300"
                              style={{
                                borderColor: 'rgba(16,185,129,0.3)',
                                background: 'rgba(16,185,129,0.1)',
                              }}
                            >
                              👟 {log.steps_taken} Steps
                            </span>
                          )}
                          {log.exp_gained > 0 && (
                            <span
                              className="rpg-tag rpg-accent-text"
                              style={{
                                borderColor: 'rgba(212,160,23,0.3)',
                                background: 'rgba(212,160,23,0.1)',
                              }}
                            >
                              ✨ +{log.exp_gained} EXP
                            </span>
                          )}
                          {log.found_item_name && (
                            <span
                              className="rpg-tag text-purple-300"
                              style={{
                                borderColor: 'rgba(168,85,247,0.3)',
                                background: 'rgba(168,85,247,0.1)',
                              }}
                            >
                              🎁 {log.found_item_name}
                            </span>
                          )}
                        </div>
                        <h2 className="font-rpg text-lg font-bold rpg-heading mb-3 leading-snug tracking-wide">
                          {log.memory_summary}
                        </h2>
                        <div className="relative pl-4 flex-grow">
                          <div
                            className="absolute left-0 top-0 bottom-0 w-0.5"
                            style={{
                              background: 'linear-gradient(to bottom, var(--rpg-accent), transparent)',
                            }}
                          />
                          <p className="rpg-muted leading-relaxed text-sm whitespace-pre-line break-words">
                            {log.content}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
