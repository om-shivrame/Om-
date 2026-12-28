import { useState } from 'react';
import { Check, Crosshair, Shield, Sparkles, X } from 'lucide-react';
import { WEAPONS } from '../data/jalgaonData';
import type { WeaponCategory, WeaponId } from '../types/game';

interface ArmoryModalProps {
  wallet: number;
  ownedWeapons: WeaponId[];
  equippedWeapon: WeaponId;
  ammo: number;
  armor: number;
  pvpModeActive?: boolean;
  onUnlockAllForPvp?: () => void;
  onBuyWeapon: (id: WeaponId) => void;
  onEquipWeapon: (id: WeaponId) => void;
  onBuyArmor: () => void;
  onBuyAmmo: () => void;
  onClose: () => void;
}

const CAT_TABS: Array<{ id: 'all' | WeaponCategory; label: string }> = [
  { id: 'all', label: 'All (12)' },
  { id: 'rifle', label: 'Rifles' },
  { id: 'sniper', label: 'Sniper' },
  { id: 'heavy', label: 'LMG' },
  { id: 'smg', label: 'SMG' },
  { id: 'pistol', label: 'Pistols' },
  { id: 'shotgun', label: 'Shotgun' },
  { id: 'melee', label: 'Melee' },
];

export function ArmoryModal({
  wallet,
  ownedWeapons,
  equippedWeapon,
  ammo,
  armor,
  pvpModeActive,
  onUnlockAllForPvp,
  onBuyWeapon,
  onEquipWeapon,
  onBuyArmor,
  onBuyAmmo,
  onClose,
}: ArmoryModalProps) {
  const [cat, setCat] = useState<'all' | WeaponCategory>('all');
  const shown = cat === 'all' ? WEAPONS : WEAPONS.filter((w) => w.category === cat);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/70">
      <div
        className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-3xl overflow-hidden text-white"
        style={{
          background: 'linear-gradient(170deg, #1e2636 0%, #0d121a 100%)',
          border: '2px solid rgba(251,146,60,0.45)',
          boxShadow: '0 8px 0 #070a0f, 0 28px 56px rgba(0,0,0,0.8)',
        }}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-black/30">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-orange-500/20 border border-orange-400/40 flex items-center justify-center">
              <Crosshair className="w-4 h-4 text-orange-300" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-white leading-tight">
                Jalgaon Tactical Armory · Full Arsenal
              </h2>
              <p className="text-[10px] text-amber-300 font-marathi">
                AK-47 · M4A1 · SCAR-L · AWM Sniper · M249 · गन शॉप
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-num font-bold text-emerald-300">
              ₹{wallet.toLocaleString('en-IN')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              aria-label="Close Armory"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/10 bg-black/20 overflow-x-auto">
          {CAT_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setCat(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold whitespace-nowrap cursor-pointer ${
                cat === t.id
                  ? 'bg-orange-500/30 text-orange-200 border border-orange-400/55'
                  : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 space-y-2.5 overflow-y-auto hud-scroll">
          {/* Quick Armor & Ammo refills + Free PvP Unlock */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onBuyArmor}
              disabled={wallet < 200 || armor >= 100}
              className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 hover:bg-sky-500/25 disabled:opacity-40 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Shield className="w-4 h-4 text-sky-300" />
                <span className="text-[11px] font-mono-num font-bold text-emerald-300">₹200</span>
              </div>
              <div className="text-xs font-bold mt-1">Kevlar Armor</div>
              <div className="text-[10px] text-zinc-300">Now: {armor}% → 100%</div>
            </button>

            <button
              type="button"
              onClick={onBuyAmmo}
              disabled={wallet < 120}
              className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/35 hover:bg-amber-500/25 disabled:opacity-40 text-left cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span className="text-[11px] font-mono-num font-bold text-emerald-300">₹120</span>
              </div>
              <div className="text-xs font-bold mt-1">Ammo Pack (+60)</div>
              <div className="text-[10px] text-zinc-300">Current: {ammo} rounds</div>
            </button>
          </div>

          {onUnlockAllForPvp && (
            <button
              type="button"
              onClick={onUnlockAllForPvp}
              className="w-full py-2 rounded-xl bg-emerald-600/25 border border-emerald-400/55 hover:bg-emerald-600/35 text-xs font-bold text-emerald-200 cursor-pointer"
            >
              {pvpModeActive
                ? 'PvP Match Active · Equip All 12 Guns Free (+240 Ammo)'
                : 'Unlock Multiplayer PvP Loadout (AK-47, M4A1, SCAR, Sniper, LMG)'}
            </button>
          )}

          <div className="text-[10px] uppercase tracking-wider text-zinc-400 pt-1 px-1">
            Weapons ({shown.length}) · Press Z / Right-Click for Scope · Q / G / Fire
          </div>

          {shown.map((w) => {
            const owned = ownedWeapons.includes(w.id) || Boolean(pvpModeActive);
            const active = equippedWeapon === w.id;
            return (
              <div
                key={w.id}
                className={`flex items-center justify-between gap-3 p-3 rounded-xl border ${
                  active
                    ? 'bg-orange-500/20 border-orange-400/60'
                    : 'bg-white/5 border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-white truncate">{w.name}</span>
                    {w.scopeZoomLabel && (
                      <span className="text-[9px] font-mono-num font-semibold px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/35">
                        {w.scopeZoomLabel} Scope
                      </span>
                    )}
                    {active && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-300 border border-emerald-400/40">
                        IN HAND
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-amber-300/90 font-marathi">{w.marathi}</div>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    {w.description} · DMG {w.damage} · RNG {w.range}m
                  </p>
                </div>

                {owned ? (
                  <button
                    type="button"
                    onClick={() => onEquipWeapon(w.id)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 cursor-pointer flex items-center gap-1"
                    style={{
                      background: active ? '#15803d' : '#334155',
                      border: '1px solid rgba(255,255,255,0.2)',
                    }}
                  >
                    {active && <Check className="w-3 h-3" />}
                    <span>{active ? 'In Hand' : 'Equip'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={wallet < w.price}
                    onClick={() => onBuyWeapon(w.id)}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 text-white disabled:opacity-40 cursor-pointer"
                    style={{
                      background: 'linear-gradient(180deg, #f97316 0%, #c2410c 100%)',
                      border: '1px solid rgba(254,215,170,0.55)',
                    }}
                  >
                    ₹{w.price}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
