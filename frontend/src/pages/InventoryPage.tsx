import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { useToast } from '../components/ToastContext';
import { usePageMeta } from '../hooks/usePageMeta';
import type { InventoryItem } from '../types/api';

const FILTERS = ['ALL', 'WEAPON', 'ARMOR', 'ARTIFACT', 'ACCESSORY', 'CONSUMABLE'] as const;
type SortMode = 'equipped' | 'rarity' | 'newest' | 'name';

const RARITY_RANK: Record<string, number> = {
  Legendary: 4,
  Epic: 3,
  Rare: 2,
  Common: 1,
};

function typeMeta(itemType: string) {
  switch (itemType) {
    case 'WEAPON':
      return { emoji: '⚔️', label: 'Weapon', colorClass: 'text-rose-400' };
    case 'ARMOR':
      return { emoji: '🛡️', label: 'Armor', colorClass: 'text-emerald-400' };
    case 'ARTIFACT':
      return { emoji: '💎', label: 'Artifact', colorClass: 'text-purple-400' };
    case 'ACCESSORY':
      return { emoji: '💍', label: 'Accessory', colorClass: 'text-sky-400' };
    default:
      return { emoji: '🧪', label: 'Consumable', colorClass: 'text-amber-400' };
  }
}

function rarityMeta(rarity: string) {
  switch (rarity) {
    case 'Legendary':
      return {
        ring: 'ring-2 ring-amber-500/50',
        badgeClass: 'rpg-rarity-legendary',
      };
    case 'Epic':
      return {
        ring: 'ring-2 ring-purple-500/45',
        badgeClass: 'rpg-rarity-epic',
      };
    case 'Rare':
      return {
        ring: 'ring-2 ring-blue-500/45',
        badgeClass: 'rpg-rarity-rare',
      };
    default:
      return {
        ring: 'ring-2 ring-slate-500/40',
        badgeClass: 'rpg-rarity-common',
      };
  }
}

export function InventoryPage() {
  usePageMeta(
    'The Armory & Inventory | Isekai Tracker',
    'Equip weapons, armor, and artifacts or consume potions and scrolls to empower your hero.'
  );
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('ALL');
  const [sortBy, setSortBy] = useState<SortMode>('equipped');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  useEffect(() => {
    let active = true;
    apiClient
      .getInventory()
      .then((res) => {
        if (active) setItems(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'Failed to load inventory.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const equippedCount = useMemo(
    () => items.filter((entry) => entry.is_equipped).length,
    [items]
  );

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = items.filter((entry) => {
      if (filter !== 'ALL' && entry.item.item_type !== filter) return false;
      if (!q) return true;
      return (
        entry.item.name.toLowerCase().includes(q) ||
        entry.item.description.toLowerCase().includes(q) ||
        entry.item.rarity.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'newest') return list;

    return [...list].sort((a, b) => {
      if (sortBy === 'equipped') {
        if (a.is_equipped !== b.is_equipped) return a.is_equipped ? -1 : 1;
        const rDiff = (RARITY_RANK[b.item.rarity] || 0) - (RARITY_RANK[a.item.rarity] || 0);
        if (rDiff !== 0) return rDiff;
        return a.item.name.localeCompare(b.item.name);
      }
      if (sortBy === 'rarity') {
        const rDiff = (RARITY_RANK[b.item.rarity] || 0) - (RARITY_RANK[a.item.rarity] || 0);
        if (rDiff !== 0) return rDiff;
        return a.item.name.localeCompare(b.item.name);
      }
      return a.item.name.localeCompare(b.item.name);
    });
  }, [items, filter, searchTerm, sortBy]);

  async function handleToggleEquip(target: InventoryItem) {
    setBusyId(target.id);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.toggleEquip(target.id);
      setItems((prev) =>
        prev.map((entry) => {
          if (entry.id === target.id) {
            return { ...entry, is_equipped: res.is_equipped };
          }
          if (res.is_equipped && entry.item.item_type === target.item.item_type) {
            return { ...entry, is_equipped: false };
          }
          return entry;
        })
      );
      const msg = res.is_equipped
        ? `Equipped ${target.item.name}! (HP: ${res.hp}, MP: ${res.mana})`
        : `Unequipped ${target.item.name}.`;
      setStatusMessage(msg);
      showToast(msg, 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not update equipment.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUseConsumable(target: InventoryItem) {
    setBusyId(target.id);
    setError(null);
    setStatusMessage(null);
    try {
      const res = await apiClient.useConsumable(target.id);
      setItems((prev) =>
        res.removed
          ? prev.filter((entry) => entry.id !== target.id)
          : prev.map((entry) =>
              entry.id === target.id ? { ...entry, quantity: res.remaining_quantity } : entry
            )
      );
      setStatusMessage(res.message);
      showToast(res.message, 'success');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not use consumable.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 pt-14">
      {/* HEADER */}
      <div className="mb-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div
            className="w-12 h-12 rounded-sm border-2 flex items-center justify-center text-2xl"
            style={{ borderColor: 'var(--rpg-accent)', background: 'var(--rpg-accent-dim)' }}
          >
            🎒
          </div>
          <div>
            <h1 className="font-rpg text-2xl font-bold rpg-heading tracking-wide">The Armory</h1>
            <p className="rpg-muted text-sm tracking-wide">
              Equip gear or consume potions, elixirs, and scrolls
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rpg-panel px-4 py-2 flex items-center gap-3">
            <span className="rpg-muted text-xs sm:text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
              Equipped: <span className="rpg-accent-text font-bold">{equippedCount}</span>
            </span>
            <span className="rpg-muted">·</span>
            <span className="rpg-muted text-xs sm:text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
              Items: <span className="text-emerald-400 font-bold">{items.length}</span>
            </span>
          </div>
          <Link
            to="/dashboard"
            className="rpg-btn rpg-panel px-4 py-2 text-sm rpg-accent-text hover:brightness-125 flex items-center gap-2 tracking-wide"
          >
            ← Stronghold
          </Link>
        </div>
      </div>

      {/* FILTER, SEARCH & SORT BAR */}
      <div className="rpg-panel p-4 mb-6 space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <label htmlFor="armory-search" className="sr-only">
            Search armory items
          </label>
          <input
            id="armory-search"
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by item name, rarity, or bonus..."
            className="rpg-input flex-1 px-3.5 py-2 text-sm"
          />

          <div className="flex items-center gap-2">
            <label htmlFor="armory-sort" className="text-[11px] font-rpg font-bold uppercase tracking-wider rpg-muted">
              Sort
            </label>
            <select
              id="armory-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              className="rpg-input px-3 py-2 text-xs font-semibold"
            >
              <option value="equipped">Equipped First</option>
              <option value="rarity">Rarity (High → Low)</option>
              <option value="name">Name (A → Z)</option>
              <option value="newest">Newest Acquired</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rpg-btn px-3 py-1.5 text-[11px] cursor-pointer ${
                filter === tab
                  ? 'rpg-accent-text border'
                  : 'rpg-panel rpg-muted hover:brightness-110'
              }`}
              style={
                filter === tab
                  ? { background: 'var(--rpg-accent-dim)', borderColor: 'var(--rpg-accent)' }
                  : undefined
              }
            >
              {tab}
            </button>
          ))}
        </div>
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
          Opening your pack...
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="py-16 text-center">
          <div className="rpg-panel p-10 max-w-xl mx-auto">
            <span className="text-6xl mb-5 block opacity-40 grayscale">🎒</span>
            <h3 className="font-rpg text-xl font-bold rpg-heading mb-3 tracking-wide">
              {items.length === 0 ? 'Your Inventory is Empty' : 'No Matching Items'}
            </h3>
            <p className="rpg-muted text-sm max-w-sm mx-auto leading-relaxed mb-6">
              {items.length === 0
                ? 'Walk to earn EXP. Every 5,000 steps grants a chance to find powerful artifacts, gear, and consumables.'
                : 'Try clearing your search or switching category tabs.'}
            </p>
            {items.length === 0 ? (
              <Link
                to="/dashboard"
                className="rpg-btn inline-flex items-center gap-2 text-emerald-400 border border-emerald-500/40 px-5 py-2.5 text-sm tracking-widest"
              >
                ⚔️ Return to Stronghold
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter('ALL');
                  setSearchTerm('');
                }}
                className="rpg-btn inline-flex items-center gap-2 rpg-accent-text border px-5 py-2.5 text-sm tracking-widest cursor-pointer"
                style={{ borderColor: 'var(--rpg-accent)' }}
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredItems.map((entry) => {
            const meta = typeMeta(entry.item.item_type);
            const rarity = rarityMeta(entry.item.rarity);
            const isConsumable = entry.item.item_type === 'CONSUMABLE';

            return (
              <div
                key={entry.id}
                className={`rpg-panel p-4 transition-all duration-200 hover:-translate-y-0.5 group flex flex-col h-full ${
                  entry.is_equipped ? rarity.ring : ''
                }`}
              >
                {/* CARD HEADER: Type + Quantity (Left), Equipped + Rarity (Right, non-overlapping) */}
                <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className={`text-[10px] font-bold tracking-widest uppercase ${meta.colorClass}`}>
                      {meta.emoji} {meta.label}
                    </span>
                    {entry.quantity > 1 && (
                      <span
                        className="rpg-tag text-indigo-300"
                        style={{
                          borderColor: 'rgba(99,102,241,0.35)',
                          background: 'rgba(99,102,241,0.12)',
                        }}
                      >
                        x{entry.quantity}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-1">
                    {entry.is_equipped && !isConsumable && (
                      <span className="bg-emerald-600 text-white text-[9px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                        Equipped
                      </span>
                    )}
                    <span className={`rpg-tag ${rarity.badgeClass}`}>
                      {entry.item.rarity}
                    </span>
                  </div>
                </div>

                <h3 className="font-rpg text-sm font-bold rpg-heading mb-1 leading-tight group-hover:rpg-accent-text transition-colors">
                  {entry.item.name}
                </h3>

                <p className="text-xs rpg-muted italic mb-3 flex-grow leading-relaxed">
                  {entry.item.description}
                </p>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {entry.item.hp_bonus > 0 && (
                    <div
                      className="rpg-tag text-rose-400"
                      style={{
                        borderColor: 'rgba(220,38,38,0.35)',
                        background: 'rgba(220,38,38,0.12)',
                      }}
                    >
                      <span>❤️</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>+{entry.item.hp_bonus}</span>
                    </div>
                  )}
                  {entry.item.mana_bonus > 0 && (
                    <div
                      className="rpg-tag text-blue-400"
                      style={{
                        borderColor: 'rgba(59,130,246,0.35)',
                        background: 'rgba(59,130,246,0.12)',
                      }}
                    >
                      <span>✨</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        +{entry.item.mana_bonus}
                      </span>
                    </div>
                  )}
                  {entry.item.exp_multiplier > 1.0 && (
                    <div
                      className="rpg-tag text-amber-400"
                      style={{
                        borderColor: 'rgba(212,160,23,0.4)',
                        background: 'rgba(212,160,23,0.14)',
                      }}
                    >
                      <span>🌟</span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>
                        {entry.item.exp_multiplier}x
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-2" style={{ borderTop: '1px solid var(--rpg-border)' }}>
                  {isConsumable ? (
                    <button
                      type="button"
                      onClick={() => handleUseConsumable(entry)}
                      disabled={busyId === entry.id}
                      className="rpg-btn w-full py-2 text-xs tracking-widest cursor-pointer disabled:opacity-50 text-amber-400 border border-amber-500/45 bg-amber-500/10 hover:bg-amber-500/20"
                    >
                      {busyId === entry.id ? 'Using...' : '🧪 Consume'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleToggleEquip(entry)}
                      disabled={busyId === entry.id}
                      className={`rpg-btn w-full py-2 text-xs tracking-widest cursor-pointer disabled:opacity-50 ${
                        entry.is_equipped
                          ? 'text-red-400 border border-red-500/40 bg-red-500/10 hover:bg-red-500/20'
                          : 'text-emerald-400 border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20'
                      }`}
                    >
                      {busyId === entry.id
                        ? 'Updating...'
                        : entry.is_equipped
                          ? 'Unequip'
                          : 'Equip'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
