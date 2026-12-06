import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient, ApiError } from '../api/client';
import { usePageMeta } from '../hooks/usePageMeta';
import type { InventoryItem } from '../types/api';

const FILTERS = ['ALL', 'WEAPON', 'ARMOR', 'ARTIFACT', 'ACCESSORY', 'CONSUMABLE'] as const;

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

function rarityStyle(rarity: string) {
  switch (rarity) {
    case 'Legendary':
      return {
        ring: 'ring-2 ring-amber-400/40',
        badge: 'text-amber-400 bg-amber-900/30',
        border: 'rgba(245,158,11,0.4)',
      };
    case 'Epic':
      return {
        ring: 'ring-2 ring-purple-400/40',
        badge: 'text-purple-400 bg-purple-900/30',
        border: 'rgba(168,85,247,0.4)',
      };
    case 'Rare':
      return {
        ring: 'ring-2 ring-blue-400/40',
        badge: 'text-blue-400 bg-blue-900/30',
        border: 'rgba(59,130,246,0.4)',
      };
    default:
      return {
        ring: 'ring-2 ring-slate-400/40',
        badge: 'text-slate-400 bg-slate-800/50',
        border: '#475569',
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
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  const filteredItems = useMemo(() => {
    if (filter === 'ALL') return items;
    return items.filter((entry) => entry.item.item_type === filter);
  }, [items, filter]);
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
      setStatusMessage(
        res.is_equipped
          ? `Equipped ${target.item.name}! (HP: ${res.hp}, MP: ${res.mana})`
          : `Unequipped ${target.item.name}.`
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update equipment.');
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
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not use consumable.');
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
        <div className="flex items-center gap-3">
          <div className="rpg-panel px-4 py-2">
            <span className="rpg-muted text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
              Capacity: <span className="text-emerald-400 font-bold">{items.length}</span> Items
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
      {/* FILTER TABS */}
      <div className="flex flex-wrap gap-1.5 mb-6">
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
              Your Inventory is Empty
            </h3>
            <p className="rpg-muted text-sm max-w-sm mx-auto leading-relaxed mb-6">
              Walk to earn EXP. Every 5,000 steps grants a chance to find powerful artifacts, gear,
              and consumables.
            </p>
            <Link
              to="/dashboard"
              className="rpg-btn inline-flex items-center gap-2 text-emerald-400 border border-emerald-500/30 hover:border-emerald-500/50 px-5 py-2.5 text-sm tracking-widest"
            >
              ⚔️ Return to Stronghold
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredItems.map((entry) => {
            const meta = typeMeta(entry.item.item_type);
            const rarity = rarityStyle(entry.item.rarity);
            const isConsumable = entry.item.item_type === 'CONSUMABLE';

            return (
              <div
                key={entry.id}
                className={`rpg-panel p-4 transition-all duration-200 hover:-translate-y-0.5 group flex flex-col h-full ${
                  entry.is_equipped ? rarity.ring : ''
                }`}
              >
                {entry.is_equipped && !isConsumable && (
                  <div className="absolute top-2 right-2 z-20">
                    <div className="bg-emerald-600 text-white text-[8px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-sm flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                      Equipped
                    </div>
                  </div>
                )}
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-bold tracking-widest uppercase ${meta.colorClass}`}>
                      {meta.emoji} {meta.label}
                    </span>
                    {entry.quantity > 1 && (
                      <span
                        className="rpg-tag text-indigo-300"
                        style={{
                          borderColor: 'rgba(99,102,241,0.3)',
                          background: 'rgba(99,102,241,0.1)',
                        }}
                      >
                        x{entry.quantity}
                      </span>
                    )}
                  </div>
                  <span
                    className={`rpg-tag ${rarity.badge}`}
                    style={{ borderColor: rarity.border }}
                  >
                    {entry.item.rarity}
                  </span>
                </div>
                <h3 className="font-rpg text-sm font-bold rpg-heading mb-1 leading-tight group-hover:rpg-accent-text transition-colors">
                  {entry.item.name}
                </h3>
                <p className="text-xs rpg-muted italic mb-3 flex-grow leading-relaxed">
                  {entry.item.description}
                </p>
                <div className="flex flex-wrap gap-1 mb-3">
                  {entry.item.hp_bonus > 0 && (
                    <div
                      className="rpg-tag text-rose-400"
                      style={{
                        borderColor: 'rgba(220,38,38,0.3)',
                        background: 'rgba(220,38,38,0.1)',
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
                        borderColor: 'rgba(59,130,246,0.3)',
                        background: 'rgba(59,130,246,0.1)',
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
                        borderColor: 'rgba(212,160,23,0.3)',
                        background: 'rgba(212,160,23,0.1)',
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
                      className="rpg-btn w-full py-2 text-xs tracking-widest cursor-pointer disabled:opacity-50 text-amber-300 border border-amber-500/40 hover:border-amber-400 hover:bg-amber-500/15"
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
                          ? 'text-red-400 border border-red-500/30 hover:border-red-500/50 hover:bg-red-500/10'
                          : 'text-emerald-400 border border-emerald-500/30 hover:border-emerald-500/50 hover:bg-emerald-500/10'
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
