import { useEffect, useState, type SubmitEvent } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { useToast } from '../components/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { ChroniclesPageData } from '../types/api';

export function ChroniclesPage() {
  usePageMeta(
    'The Chronicles | Isekai Tracker',
    'Read, filter, and search your AI-illustrated adventure saga generated from your daily steps.'
  );
  const [data, setData] = useState<ChroniclesPageData | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string>('');
  const [searchInput, setSearchInput] = useState<string>('');
  const [appliedSearch, setAppliedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [compactMode, setCompactMode] = useState<boolean>(false);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [regenStoryId, setRegenStoryId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();
  useEffect(() => {
    let active = true;
    apiClient
      .getChronicles({
        region: selectedRegion || undefined,
        search: appliedSearch || undefined,
        page,
        pageSize: 6,
      })
      .then((res) => {
        if (!active) return;
        setError(null);
        setData(res);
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
  }, [selectedRegion, appliedSearch, page]);
  function handleRegionSelect(region: string) {
    setLoading(true);
    setSelectedRegion(region);
    setPage(1);
  }
  function handleSearchSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setAppliedSearch(searchInput.trim());
    setPage(1);
  }
  function handleClearFilters() {
    setLoading(true);
    setSelectedRegion('');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  }
  function handlePageChange(nextPage: number) {
    setLoading(true);
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function toggleStoryExpand(id: number) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  async function handleRegenerateImage(storyId: number) {
    setRegenStoryId(storyId);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.regenerateStoryImage(storyId);
      setData((prev) =>
        prev
          ? {
              ...prev,
              arcs: prev.arcs.map((arc) => ({
                ...arc,
                stories: arc.stories.map((s) =>
                  s.id === storyId ? { ...s, image_url: res.image_url } : s
                ),
              })),
            }
          : prev
      );
      setStatusMessage(res.message);
      showToast(res.message, 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to regenerate scene.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setRegenStoryId(null);
    }
  }
  const totalStoriesAll = data
    ? data.regions.reduce((acc, r) => acc + r.count, 0)
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pt-14">
      {/* HEADER */}
      <div className="mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-sm border-2 flex items-center justify-center text-2xl"
            style={{ borderColor: 'var(--rpg-accent)', background: 'var(--rpg-accent-dim)' }}
          >
            📜
          </div>
          <div>
            <h1 className="font-rpg text-2xl font-bold rpg-heading tracking-wide">The Chronicles</h1>
            <p className="rpg-muted text-sm tracking-wide">
              Your legend, written in the stars
              {data ? ` · ${data.total_stories} matching ${data.total_stories === 1 ? 'chapter' : 'chapters'}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompactMode((prev) => !prev)}
            className="rpg-btn rpg-panel px-3.5 py-2 text-xs rpg-muted hover:rpg-accent-text cursor-pointer"
          >
            {compactMode ? '📖 Full View' : '📑 Compact View'}
          </button>
          <Link
            to="/dashboard"
            className="rpg-btn rpg-panel px-4 py-2 text-sm rpg-accent-text hover:brightness-125 flex items-center gap-2 tracking-wide"
          >
            ← Stronghold
          </Link>
        </div>
      </div>
      {/* SEARCH & REALM ARC FILTERS */}
      <div className="rpg-panel p-4 mb-8 space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2">
          <label htmlFor="chronicles-search" className="sr-only">
            Search chronicles
          </label>
          <input
            id="chronicles-search"
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search chapters, locations, or loot..."
            className="rpg-input flex-1 px-3.5 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rpg-btn px-4 py-2 text-xs bg-gradient-to-br from-indigo-700 to-indigo-900 border border-indigo-400/40 text-white cursor-pointer"
            >
              Search
            </button>
            {(selectedRegion || appliedSearch) && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rpg-btn rpg-panel px-3.5 py-2 text-xs rpg-muted hover:text-rose-400 cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </form>
        {data && data.regions.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by realm arc">
            <button
              type="button"
              onClick={() => handleRegionSelect('')}
              className={`rpg-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                selectedRegion === '' ? 'rpg-accent-text border' : 'rpg-panel rpg-muted'
              }`}
              style={
                selectedRegion === ''
                  ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                  : undefined
              }
            >
              All Realms ({totalStoriesAll})
            </button>
            {data.regions.map((item) => (
              <button
                key={item.region}
                type="button"
                onClick={() => handleRegionSelect(item.region)}
                className={`rpg-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                  selectedRegion === item.region ? 'rpg-accent-text border' : 'rpg-panel rpg-muted'
                }`}
                style={
                  selectedRegion === item.region
                    ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                    : undefined
                }
              >
                {item.region} ({item.count})
              </button>
            ))}
          </div>
        )}
      </div>
      {statusMessage && (
        <div role="status" className="rpg-panel p-4 mb-6 border-emerald-600 text-sm text-emerald-400">
          ✨ {statusMessage}
        </div>
      )}

      {error && (
        <div role="alert" className="rpg-panel p-4 mb-6 border-rose-600 text-sm text-rose-400">
          ⚠️ {error}
        </div>
      )}
      {loading ? (
        <div className="rpg-panel p-12 text-center rpg-muted font-rpg uppercase tracking-widest text-xs">
          Unrolling ancient scrolls...
        </div>
      ) : !data || data.arcs.length === 0 ? (
        <div className="py-16 text-center">
          <div className="rpg-panel p-10 max-w-xl mx-auto">
            <span className="text-6xl mb-5 block opacity-40 grayscale">📖</span>
            <h3 className="font-rpg text-xl font-bold rpg-heading mb-3 tracking-wide">
              {selectedRegion || appliedSearch ? 'No Matching Chapters' : 'The Pages Are Blank'}
            </h3>
            <p className="rpg-muted text-sm max-w-sm mx-auto leading-relaxed mb-6">
              {selectedRegion || appliedSearch
                ? 'Try clearing your search or selecting another realm arc.'
                : 'No chronicles have been written yet. Return to the Stronghold and begin walking to forge your legend!'}
            </p>
            {selectedRegion || appliedSearch ? (
              <button
                type="button"
                onClick={handleClearFilters}
                className="rpg-btn inline-flex items-center gap-2 rpg-accent-text border px-5 py-2.5 text-sm tracking-widest cursor-pointer"
                style={{ borderColor: 'var(--rpg-accent)' }}
              >
                Reset Filters
              </button>
            ) : (
              <Link
                to="/dashboard"
                className="rpg-btn inline-flex items-center gap-2 rpg-accent-text border px-5 py-2.5 text-sm tracking-widest"
                style={{ borderColor: 'var(--rpg-accent)' }}
              >
                ⚔️ Return to Stronghold
              </Link>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-12">
          {data.arcs.map((arc) => (
            <div key={arc.region}>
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
                {arc.stories.map((log) => {
                  const isExpanded = !compactMode || Boolean(expandedIds[log.id]);
                  return (
                    <div
                      key={log.id}
                      className="rpg-panel overflow-hidden transition-all duration-300 hover:-translate-y-0.5 group"
                    >
                      <div className="flex flex-col md:flex-row">
                        {!compactMode && (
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
                                    background:
                                      'linear-gradient(to bottom, transparent, var(--rpg-surface))',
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
                                className="h-56 md:h-full flex items-center justify-center min-h-[14rem] p-4"
                                style={{
                                  background:
                                    'linear-gradient(135deg, var(--rpg-surface), var(--rpg-bg))',
                                }}
                              >
                                <div className="text-center space-y-2.5">
                                  <div className="text-4xl opacity-20">🌫️</div>
                                  <span className="block text-[10px] uppercase tracking-widest font-bold rpg-muted">
                                    Image Lost in the Void
                                  </span>
                                  <button
                                    type="button"
                                    disabled={regenStoryId === log.id}
                                    onClick={() => handleRegenerateImage(log.id)}
                                    className="rpg-btn rpg-panel px-3 py-1.5 text-[10px] rpg-accent-text hover:brightness-125 cursor-pointer disabled:opacity-50"
                                  >
                                    {regenStoryId === log.id ? 'Painting...' : '🎨 Regenerate Scene'}
                                  </button>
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

                            {log.image_url && (
                              <button
                                type="button"
                                disabled={regenStoryId === log.id}
                                onClick={() => handleRegenerateImage(log.id)}
                                title="Re-roll scene illustration"
                                className="absolute bottom-3 left-3 z-20 rpg-btn rpg-panel px-2.5 py-1 text-[10px] rpg-accent-text opacity-85 hover:opacity-100 cursor-pointer disabled:opacity-50"
                                style={{ background: 'rgba(10,10,15,0.8)' }}
                              >
                                {regenStoryId === log.id ? 'Painting...' : '🎨 Re-roll'}
                              </button>
                            )}
                          </div>
                        )}
                        <div
                          className={`${compactMode ? 'w-full' : 'md:w-[60%]'} p-5 md:p-6 flex flex-col`}
                        >
                          <div className="flex flex-wrap items-center gap-1.5 mb-3">
                            <span
                              className="rpg-tag text-indigo-300"
                              style={{
                                borderColor: 'rgba(99,102,241,0.3)',
                                background: 'rgba(99,102,241,0.1)',
                              }}
                            >
                              📅 {log.date}
                            </span>
                            {compactMode && (
                              <span
                                className="rpg-tag rpg-accent-text"
                                style={{
                                  borderColor: 'var(--rpg-accent)',
                                  background: 'var(--rpg-accent-dim)',
                                }}
                              >
                                Lv. {log.level_at_time}
                              </span>
                            )}
                            {log.steps_taken > 0 && (
                              <span
                                className="rpg-tag text-emerald-300"
                                style={{
                                  borderColor: 'rgba(16,185,129,0.3)',
                                  background: 'rgba(16,185,129,0.1)',
                                }}
                              >
                                👟 {log.steps_taken.toLocaleString()} Steps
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
                          <div className="flex items-start justify-between gap-3">
                            <h2 className="font-rpg text-lg font-bold rpg-heading mb-2 leading-snug tracking-wide">
                              {log.memory_summary}
                            </h2>
                            {compactMode && (
                              <button
                                type="button"
                                onClick={() => toggleStoryExpand(log.id)}
                                className="rpg-btn rpg-panel px-2.5 py-1 text-[10px] rpg-accent-text flex-shrink-0 cursor-pointer"
                              >
                                {isExpanded ? 'Hide' : 'Read'}
                              </button>
                            )}
                          </div>
                          {isExpanded && (
                            <div className="relative pl-4 flex-grow mt-1">
                              <div
                                className="absolute left-0 top-0 bottom-0 w-0.5"
                                style={{
                                  background:
                                    'linear-gradient(to bottom, var(--rpg-accent), transparent)',
                                }}
                              />
                              <p className="rpg-muted leading-relaxed text-sm whitespace-pre-line break-words">
                                {log.content}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
          {/* PAGINATION & BACK TO TOP */}
          <div className="rpg-panel p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={data.page <= 1}
                onClick={() => handlePageChange(data.page - 1)}
                className="rpg-btn rpg-panel px-4 py-2 text-xs rpg-heading disabled:opacity-40 cursor-pointer"
              >
                ← Prev
              </button>
              <span
                className="text-xs rpg-muted px-2"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                Page {data.page} of {data.total_pages}
              </span>
              <button
                type="button"
                disabled={data.page >= data.total_pages}
                onClick={() => handlePageChange(data.page + 1)}
                className="rpg-btn rpg-panel px-4 py-2 text-xs rpg-heading disabled:opacity-40 cursor-pointer"
              >
                Next →
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="rpg-btn rpg-panel px-4 py-2 text-xs rpg-accent-text cursor-pointer"
            >
              ↑ Back to Top
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
