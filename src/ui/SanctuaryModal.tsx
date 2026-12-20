import { Award, Coins, FlaskConical, Hammer, Shield, Sparkles, Wand2, X } from 'lucide-react';
import { useState } from 'react';
import {
  localizeClass,
  localizeEnchant,
  localizeFaction,
  localizeFlask,
  localizeHeroName,
  localizeItemName,
  localizeSlot,
  localizeStanding,
  t,
} from '../i18n/locale';
import {
  FACTION_RELICS,
  FACTIONS,
  getStandingFromRep,
  SANCTUARY_FLASKS,
  WEAPON_ENCHANTS,
} from '../sim/data/journey';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { EquipSlot, GeneratedItem } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

type SanctuaryTab = 'FORGE' | 'ALCHEMY' | 'QUARTERMASTER';

const ALL_SLOTS: EquipSlot[] = ['MainHand', 'OffHand', 'Head', 'Chest', 'Hands', 'Legs', 'Trinket'];

function upgradeCost(item: GeneratedItem): { gold: number; dust: number } {
  const lvl = item.upgradeLevel ?? 0;
  return {
    gold: Math.round(35 + item.itemLevel * 5 + lvl * 45),
    dust: Math.round(5 + Math.floor(item.itemLevel / 4) + lvl * 8),
  };
}

export function SanctuaryModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const lang = useGameStore((s) => s.lang);
  const upgradeItem = useGameStore((s) => s.upgradeItem);
  const enchantWeapon = useGameStore((s) => s.enchantWeapon);
  const activateFlask = useGameStore((s) => s.activateFlask);
  const purchaseRelic = useGameStore((s) => s.purchaseRelic);

  const [tab, setTab] = useState<SanctuaryTab>('FORGE');

  if (activeModal !== 'SANCTUARY' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];

  return (
    <div
      data-testid="sanctuary-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/30 bg-[#0d1018]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Hammer className="w-5 h-5 text-[#c89b3c]" />
              {t(lang, 'sanctuaryTitle')}
            </h2>
            <p className="text-[11px] text-[#9b9587]">{t(lang, 'sanctuarySub')}</p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono text-[#ffd166] flex items-center gap-1 tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              {snapshot.gold}
              {t(lang, 'goldUnit')}
            </span>
            <span className="text-xs font-mono text-[#c084fc] flex items-center gap-1 tabular-nums">
              <Sparkles className="w-3.5 h-3.5" />
              {snapshot.arcaneDust} {t(lang, 'dustLabel')}
            </span>
            <button
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded text-[#9b9587] hover:text-white hover:bg-white/10"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#111520]">
          <button
            data-testid="sanctuary-tab-forge"
            onClick={() => setTab('FORGE')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              tab === 'FORGE'
                ? 'bg-[#2a2216] border-[#f0d078] text-[#f0d078]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            {t(lang, 'tabForge')}
          </button>
          <button
            data-testid="sanctuary-tab-alchemy"
            onClick={() => setTab('ALCHEMY')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              tab === 'ALCHEMY'
                ? 'bg-[#16272e] border-[#38bdf8] text-[#7dd3fc]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            {t(lang, 'tabAlchemy')}
          </button>
          <button
            data-testid="sanctuary-tab-quartermaster"
            onClick={() => setTab('QUARTERMASTER')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors ${
              tab === 'QUARTERMASTER'
                ? 'bg-[#241830] border-[#c084fc] text-[#e9d5ff]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            {t(lang, 'tabQuartermaster')}
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'FORGE' && hero && (
            <div className="space-y-4">
              {/* Hero Selector */}
              <div className="flex flex-wrap gap-2">
                {snapshot.party.map((h) => {
                  const cls = localizeClass(lang, h.classId ?? 'VANGUARD');
                  return (
                    <button
                      key={h.id}
                      onClick={() => selectHero(h.id)}
                      className={`px-3 py-1.5 rounded text-xs font-semibold border ${
                        h.id === hero.id
                          ? 'bg-[#2a2216] border-[#f0d078] text-[#f0d078]'
                          : 'bg-[#141722] border-white/10 text-[#9b9587] hover:text-white'
                      }`}
                    >
                      {localizeHeroName(lang, h.classId, h.name)} ({cls.className})
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Equipped Slots Forge Upgrade (+1 to +5) */}
                <div className="lg:col-span-7 space-y-2">
                  {ALL_SLOTS.map((slot) => {
                    const item = hero.equipment[slot];
                    if (!item) {
                      return (
                        <div
                          key={slot}
                          className="p-2.5 rounded border border-white/5 bg-[#10131c] flex items-center justify-between text-xs text-[#5d5a52]"
                        >
                          <span>{localizeSlot(lang, slot)}</span>
                          <span>{t(lang, 'emptySlot')}</span>
                        </div>
                      );
                    }
                    const lvl = item.upgradeLevel ?? 0;
                    const cost = upgradeCost(item);
                    const canAfford = snapshot.gold >= cost.gold && snapshot.arcaneDust >= cost.dust;
                    return (
                      <div
                        key={slot}
                        className="p-2.5 rounded border border-white/10 bg-[#131724] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] uppercase text-[#8d877a] w-16 shrink-0">
                              {localizeSlot(lang, slot)}
                            </span>
                            <span
                              className="text-xs font-bold truncate"
                              style={{ color: RARITY_COLORS[item.rarity] }}
                            >
                              {localizeItemName(lang, item)}
                            </span>
                            <span className="text-[10px] font-mono text-[#9b9587]">
                              iLvl {item.itemLevel}
                            </span>
                          </div>
                          {item.enchantId && (
                            <div className="text-[10px] text-[#4ade80] ml-18">
                              ✦ {localizeEnchant(lang, item.enchantId).name}
                            </div>
                          )}
                        </div>
                        <button
                          disabled={lvl >= 5 || !canAfford}
                          onClick={() => upgradeItem(hero.id, slot)}
                          className={`px-3 py-1 rounded text-[11px] font-bold border shrink-0 ${
                            lvl >= 5
                              ? 'bg-[#1a1d27] border-white/10 text-[#4ade80]'
                              : canAfford
                              ? 'bg-[#2a2216] border-[#c89b3c] text-[#f0d078] hover:brightness-110'
                              : 'bg-[#161922] border-white/10 text-[#6e6a62] cursor-not-allowed'
                          }`}
                        >
                          {lvl >= 5
                            ? t(lang, 'maxUpgrade')
                            : `${t(lang, 'upgradeGear')} (${cost.gold}${t(lang, 'goldUnit')} / ${cost.dust})`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Weapon Enchanting */}
                <div className="lg:col-span-5 p-3.5 rounded border border-[#c89b3c]/30 bg-[#0e111a] space-y-2.5">
                  <div className="text-xs font-bold text-[#f0d078] flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-[#38bdf8]" />
                    {t(lang, 'weaponEnchantHeader')}
                  </div>
                  {WEAPON_ENCHANTS.map((enc) => {
                    const loc = localizeEnchant(lang, enc.id);
                    const active = hero.equipment.MainHand?.enchantId === enc.id;
                    const canAfford = snapshot.gold >= enc.goldCost && snapshot.arcaneDust >= enc.dustCost;
                    return (
                      <div
                        key={enc.id}
                        className={`p-2.5 rounded border ${
                          active
                            ? 'bg-[#1a2232] border-[#4ade80]/70'
                            : 'bg-[#141824] border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold flex items-center gap-1.5" style={{ color: enc.glowHex }}>
                            <span
                              className="w-2.5 h-2.5 rounded-full inline-block"
                              style={{ backgroundColor: enc.glowHex }}
                            />
                            {loc.name}
                          </span>
                          <button
                            disabled={!hero.equipment.MainHand || !canAfford || active}
                            onClick={() => enchantWeapon(hero.id, enc.id)}
                            className={`px-2.5 py-1 rounded text-[10px] font-bold border ${
                              active
                                ? 'bg-[#13291b] border-[#4ade80] text-[#4ade80]'
                                : canAfford && hero.equipment.MainHand
                                ? 'bg-[#1d283a] border-[#38bdf8] text-[#bae6fd] hover:brightness-110'
                                : 'bg-[#161922] border-white/10 text-[#6e6a62] cursor-not-allowed'
                            }`}
                          >
                            {active
                              ? t(lang, 'active')
                              : `${t(lang, 'applyEnchant')} (${enc.goldCost}${t(lang, 'goldUnit')}/${enc.dustCost})`}
                          </button>
                        </div>
                        <div className="text-[11px] text-[#b8b1a3] mt-1">{loc.desc}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'ALCHEMY' && (
            <div className="space-y-4">
              {/* Active World Buffs */}
              <div className="p-3 rounded border border-[#38bdf8]/35 bg-[#0f1724]">
                <div className="text-xs font-bold text-[#7dd3fc] mb-2">
                  {t(lang, 'activeWorldBuffs')}
                </div>
                {snapshot.activeWorldBuffs.length === 0 ? (
                  <div className="text-xs text-[#9b9587]">{t(lang, 'noActiveBuffs')}</div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {snapshot.activeWorldBuffs.map((b) => {
                      const loc = localizeFlask(lang, b.flaskId);
                      const mins = Math.max(1, Math.ceil(b.remainingTicks / 600));
                      return (
                        <span
                          key={b.flaskId}
                          className="px-2.5 py-1 rounded bg-[#16273a] border border-[#38bdf8]/60 text-xs text-[#bae6fd] font-semibold"
                        >
                          ✦ {loc.name} — {t(lang, 'activeBuffBadge', { min: mins })}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Flask Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {SANCTUARY_FLASKS.map((f) => {
                  const loc = localizeFlask(lang, f.id);
                  const active = snapshot.activeWorldBuffs.find((b) => b.flaskId === f.id);
                  const canAfford = snapshot.gold >= f.goldCost && snapshot.arcaneDust >= f.dustCost;
                  return (
                    <div
                      key={f.id}
                      className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                        active
                          ? 'bg-[#132230] border-[#38bdf8]/70'
                          : 'bg-[#131724] border-white/10'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-sm text-[#f0d078]">
                            {loc.name}
                          </span>
                          {active && (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#0c4a6e] text-[#7dd3fc]">
                              {t(lang, 'activeBuffBadge', {
                                min: Math.max(1, Math.ceil(active.remainingTicks / 600)),
                              })}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#b8b1a3] mt-1">{loc.desc}</p>
                      </div>
                      <button
                        disabled={!canAfford}
                        onClick={() => activateFlask(f.id)}
                        className={`w-full py-1.5 rounded text-xs font-bold border ${
                          canAfford
                            ? 'bg-gradient-to-b from-[#0ea5e9] to-[#0369a1] border-[#7dd3fc] text-white hover:brightness-110'
                            : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                        }`}
                      >
                        {t(lang, 'brewFlask')} ({f.goldCost}
                        {t(lang, 'goldUnit')} · {f.dustCost} {t(lang, 'dustLabel')})
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'QUARTERMASTER' && (
            <div className="space-y-4">
              <p className="text-xs text-[#b8b1a3]">{t(lang, 'quartermasterSub')}</p>

              {/* 4 Faction Standing Bars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {FACTIONS.map((fac) => {
                  const rep = snapshot.reputation[fac.id] ?? 0;
                  const st = getStandingFromRep(rep);
                  const loc = localizeFaction(lang, fac.id);
                  const relic = FACTION_RELICS.find((r) => r.factionId === fac.id);
                  const owned = relic ? snapshot.purchasedRelicIds.includes(relic.id) : false;
                  const meetsRep = relic ? rep >= relic.requiredRep : false;
                  const canAfford = relic
                    ? snapshot.gold >= relic.goldCost && snapshot.arcaneDust >= relic.dustCost
                    : false;

                  return (
                    <div
                      key={fac.id}
                      className="p-3.5 rounded-lg border border-white/10 bg-[#131724] space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold" style={{ color: fac.color }}>
                            {loc.name}
                          </div>
                          <div className="text-[10px] text-[#9b9587]">{loc.desc}</div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-black/50 border border-white/15 text-xs font-bold text-[#f0d078]">
                          {localizeStanding(lang, st.standing)} ({rep})
                        </span>
                      </div>

                      <div className="h-2 rounded bg-black/70 overflow-hidden border border-white/10">
                        <div
                          className="h-full"
                          style={{ width: `${Math.min(100, st.pct)}%`, backgroundColor: fac.color }}
                        />
                      </div>

                      {relic && (
                        <div className="p-2.5 rounded bg-black/35 border border-[#a335ee]/45 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#c084fc] flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5" />
                              {relic.name}
                            </span>
                            <span className="text-[10px] font-mono text-[#9b9587]">
                              iLvl {relic.itemLevel}
                            </span>
                          </div>
                          <div className="text-[10px] text-[#4ade80]">{relic.proc.description}</div>
                          <button
                            disabled={owned || !meetsRep || !canAfford}
                            onClick={() => purchaseRelic(relic.id)}
                            className={`w-full py-1.5 rounded text-[11px] font-bold border ${
                              owned
                                ? 'bg-[#12261a] border-[#4ade80]/50 text-[#4ade80]'
                                : meetsRep && canAfford
                                ? 'bg-gradient-to-b from-[#9333ea] to-[#6b21a8] border-[#d8b4fe] text-white hover:brightness-110'
                                : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                            }`}
                          >
                            {owned
                              ? t(lang, 'ownedRelic')
                              : !meetsRep
                              ? t(lang, 'requiresStanding', {
                                  standing: `${localizeStanding(
                                    lang,
                                    getStandingFromRep(relic.requiredRep).standing,
                                  )} (${relic.requiredRep})`,
                                })
                              : `${t(lang, 'purchaseRelic')} (${relic.goldCost}${t(lang, 'goldUnit')} · ${relic.dustCost})`}
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
