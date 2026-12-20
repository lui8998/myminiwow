import React, { useState } from 'react';
import { Shield, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { getItemIconUrl } from '../art/WarcraftIconGenerator';
import {
  localizeClass,
  localizeEnchant,
  localizeHeroName,
  localizeItemName,
  localizeItemProc,
  localizeRarity,
  localizeSalvageOption,
  localizeSlot,
  localizeStat,
  t,
  type Locale,
} from '../i18n/locale';
import { MAX_BAG_SLOTS } from '../sim/combatEngine';
import { calculateArmorDR, computeUnitStats } from '../sim/formulas';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { AutoSalvageThreshold, EquipSlot, GeneratedItem, PrimaryStats } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

const EQUIP_SLOTS: EquipSlot[] = ['MainHand', 'OffHand', 'Head', 'Chest', 'Hands', 'Legs', 'Trinket'];
const STAT_KEYS: Array<keyof PrimaryStats> = [
  'stamina',
  'strength',
  'agility',
  'intellect',
  'spirit',
  'armor',
];
const SALVAGE_IDS: AutoSalvageThreshold[] = ['NONE', 'POOR', 'COMMON', 'UNCOMMON', 'RARE'];

function ItemDetailCard({
  item,
  label,
  lang,
  compareAgainst,
}: {
  item: GeneratedItem | undefined;
  label: string;
  lang: Locale;
  compareAgainst?: GeneratedItem;
}) {
  if (!item) {
    return (
      <div className="p-3 rounded bg-[#10131c] border border-white/10 text-xs text-[#8c8576]">
        <div className="text-[10px] uppercase tracking-wider text-[#8c8576] mb-1">{label}</div>
        <div>{t(lang, 'emptySlot')}</div>
      </div>
    );
  }

  const rarityColor = RARITY_COLORS[item.rarity];
  const dmgDelta =
    compareAgainst && item.weaponDamage !== undefined
      ? item.weaponDamage - (compareAgainst.weaponDamage ?? 0)
      : null;

  return (
    <div
      className="p-3 rounded bg-[#0d1018] border text-xs space-y-1.5"
      style={{ borderColor: `${rarityColor}88` }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-wider text-[#9f9888]">{label}</span>
        <span className="font-mono-nums text-[10px] text-[#9f9888]">iLvl {item.itemLevel}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <img
          src={getItemIconUrl(item)}
          alt={localizeItemName(lang, item)}
          className="w-10 h-10 rounded-xs border shrink-0"
          style={{ borderColor: rarityColor }}
        />
        <div className="min-w-0">
          <div className="font-semibold text-sm leading-tight truncate" style={{ color: rarityColor }}>
            {localizeItemName(lang, item)}
          </div>
          <div className="text-[11px] text-[#a59d8b]">
            {localizeSlot(lang, item.slot)} · {localizeRarity(lang, item.rarity)}
          </div>
        </div>
      </div>

      {item.weaponDamage !== undefined && (
        <div className="flex items-center justify-between font-mono-nums text-[#ece6d8] pt-1 border-t border-white/10">
          <span>{t(lang, 'weaponDamage')}</span>
          <span>
            {item.weaponDamage}
            {dmgDelta !== null && dmgDelta !== 0 && (
              <span className={`ml-1.5 ${dmgDelta > 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>
                ({dmgDelta > 0 ? `+${dmgDelta}` : dmgDelta})
              </span>
            )}
          </span>
        </div>
      )}

      <div className="space-y-0.5 pt-1 border-t border-white/10">
        {STAT_KEYS.map((key) => {
          const val = item.stats[key] ?? 0;
          const cmp = compareAgainst?.stats[key] ?? 0;
          const delta = compareAgainst ? val - cmp : 0;
          if (val === 0 && delta === 0) return null;
          return (
            <div key={key} className="flex items-center justify-between font-mono-nums text-[11px]">
              <span className="text-[#b4ab97]">{localizeStat(lang, key)}</span>
              <span className="text-[#ece6d8]">
                +{val}
                {compareAgainst && delta !== 0 && (
                  <span className={`ml-1.5 ${delta > 0 ? 'text-[#4ade80]' : 'text-[#f87171]'}`}>
                    ({delta > 0 ? `+${delta}` : delta})
                  </span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      {item.enchantId && (
        <div className="pt-1 border-t border-white/10 text-[11px] text-[#38bdf8]">
          ✦ {t(lang, 'enchantedWith')}: {localizeEnchant(lang, item.enchantId).name} (
          {localizeEnchant(lang, item.enchantId).desc})
        </div>
      )}

      {item.proc && (
        <div className="pt-1.5 border-t border-white/10 text-[11px] text-[#4ade80] leading-snug">
          {t(lang, 'equipBonus')}: {localizeItemProc(lang, item)}
        </div>
      )}

      <div className="pt-1 text-[10px] text-[#9f9888] font-mono-nums">
        {t(lang, 'salvageValue')}: {item.goldValue}
        {t(lang, 'goldUnit')} · {item.dustValue} {t(lang, 'dustLabel')}
      </div>
    </div>
  );
}

export const InventoryAndPaperDoll: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const equipItem = useGameStore((s) => s.equipItem);
  const equipBest = useGameStore((s) => s.equipBest);
  const salvageItem = useGameStore((s) => s.salvageItem);
  const salvageAll = useGameStore((s) => s.salvageAll);
  const setAutoSalvage = useGameStore((s) => s.setAutoSalvage);

  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  if (activeModal !== 'BAG' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];
  const heroDisplayName = localizeHeroName(lang, hero.classId, hero.name);
  const { primary, derived } = computeUnitStats(hero, snapshot.activeWorldBuffs);
  const armorDR = Math.round(calculateArmorDR(derived.armor, hero.level) * 100);

  const equippedList = Object.values(hero.equipment).filter((it): it is GeneratedItem => Boolean(it));
  const avgIlvl =
    equippedList.length > 0
      ? Math.round(equippedList.reduce((acc, it) => acc + it.itemLevel, 0) / equippedList.length)
      : 0;

  const inspectedItem =
    snapshot.inventory.find((i) => i.id === hoveredItemId) ?? snapshot.inventory[0] ?? null;
  const equippedInSameSlot = inspectedItem ? hero.equipment[inspectedItem.slot] : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'armoryTitle')}
        className="w-full max-w-5xl max-h-[88vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35">
          <div className="flex items-center gap-4 flex-wrap">
            <h2 className="font-display text-lg font-bold text-[#f0d078] tracking-wide">
              {t(lang, 'armoryTitle')}
            </h2>
            <div className="flex items-center gap-3 text-xs font-mono-nums text-[#cfc7b4]">
              <span>
                {t(lang, 'gold')}:{' '}
                <strong className="text-[#ffd166]">
                  {snapshot.gold}
                  {t(lang, 'goldUnit')}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(lang, 'arcaneDust')}:{' '}
                <strong className="text-[#c084fc]">{snapshot.arcaneDust}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {t(lang, 'bag')}:{' '}
                <strong>
                  {snapshot.inventory.length}/{MAX_BAG_SLOTS}
                </strong>
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Armory and Pack"
            className="p-1.5 text-[#a59d8b] hover:text-[#ece6d8] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Hero Selector Strip + Auto-Equip Best */}
        <div className="flex items-center justify-between gap-2 px-5 py-2.5 border-b border-[#c89b3c]/20 bg-[#12151f] overflow-x-auto">
          <div className="flex items-center gap-1.5">
            {snapshot.party.map((p) => {
              const cd = localizeClass(lang, p.classId ?? 'VANGUARD');
              const pName = localizeHeroName(lang, p.classId, p.name);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectHero(p.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-xs cursor-pointer whitespace-nowrap ${
                    p.id === hero.id
                      ? 'bg-[#c89b3c] text-[#0c0e14]'
                      : 'bg-[#1a1e2b] text-[#cfc7b4] hover:bg-[#232839]'
                  }`}
                >
                  {pName} ({cd.className} · Lv {p.level})
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-mono-nums text-[#f0d078]">
              {t(lang, 'avgIlvl')}: <strong>{avgIlvl}</strong>
            </span>
            <button
              type="button"
              data-testid="equip-best-btn"
              onClick={() => equipBest(hero.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#1d283a] hover:bg-[#27364f] text-[#bae6fd] border border-[#38bdf8]/50 rounded-xs cursor-pointer whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5" />
              {t(lang, 'equipBest')}
            </button>
          </div>
        </div>

        {/* Two-column Body */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Paper-Doll Equipment + Stats */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EQUIP_SLOTS.map((slot) => {
                const eq = hero.equipment[slot];
                const color = eq ? RARITY_COLORS[eq.rarity] : '#6b7280';
                return (
                  <div
                    key={slot}
                    className="p-2 rounded bg-[#131723] border text-xs flex items-center gap-2"
                    style={{ borderColor: eq ? `${color}80` : 'rgba(255,255,255,0.12)' }}
                  >
                    {eq ? (
                      <img
                        src={getItemIconUrl(eq)}
                        alt={localizeItemName(lang, eq)}
                        className="w-9 h-9 rounded-xs border shrink-0"
                        style={{ borderColor: color }}
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-xs bg-[#0c0f17] border border-white/10 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] text-[#9f9888] mb-0.5">
                        {localizeSlot(lang, slot)}
                      </div>
                      {eq ? (
                        <>
                          <div className="font-semibold truncate" style={{ color }}>
                            {localizeItemName(lang, eq)}
                          </div>
                          <div className="text-[10px] text-[#a59d8b] font-mono-nums">
                            iLvl {eq.itemLevel}
                            {eq.weaponDamage ? ` · ${eq.weaponDamage} Dmg` : ''}
                            {eq.enchantId ? ` · ✦` : ''}
                          </div>
                        </>
                      ) : (
                        <div className="text-[#69655c]">{t(lang, 'empty')}</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Hero Computed Primary & Combat Stats */}
            <div className="p-3.5 rounded bg-[#12151f] border border-[#c89b3c]/25 space-y-2">
              <div className="text-xs font-semibold text-[#f0d078]">
                {t(lang, 'attributesOf', { name: heroDisplayName })}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs font-mono-nums">
                {STAT_KEYS.map((sk) => (
                  <div key={sk} className="flex justify-between">
                    <span className="text-[#a59d8b]">
                      {localizeStat(lang, sk)}
                      {sk === 'armor' ? ` (${armorDR}%)` : ''}
                    </span>
                    <span>{primary[sk]}</span>
                  </div>
                ))}
                <div className="flex justify-between pt-1 border-t border-white/10">
                  <span className="text-[#a59d8b]">{t(lang, 'attackPower')}</span>
                  <span>{Math.round(derived.attackPower)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-white/10">
                  <span className="text-[#a59d8b]">{t(lang, 'spellPower')}</span>
                  <span>{Math.round(derived.spellPower)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a59d8b]">{t(lang, 'critChance')}</span>
                  <span>
                    {Math.round(
                      (hero.classId === 'ARCANIST' || hero.classId === 'CLERIC'
                        ? derived.spellCritChance
                        : derived.meleeCritChance) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#a59d8b]">{t(lang, 'threatMult')}</span>
                  <span>{derived.threatMult.toFixed(2)}x</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Auto-Salvage Bar, 32-slot Bag Grid & Side-by-Side Comparison */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded bg-[#131723] border border-[#c89b3c]/25">
              <label className="flex items-center gap-2 text-xs text-[#cfc7b4]">
                <span>{t(lang, 'autoSalvageFilter')}</span>
                <select
                  value={snapshot.autoSalvageThreshold}
                  onChange={(e) => setAutoSalvage(e.target.value as AutoSalvageThreshold)}
                  className="bg-[#0d1018] border border-[#c89b3c]/40 rounded-xs px-2 py-1 text-xs text-[#ece6d8]"
                >
                  {SALVAGE_IDS.map((id) => (
                    <option key={id} value={id}>
                      {localizeSalvageOption(lang, id)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={salvageAll}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-medium bg-[#1f2436] hover:bg-[#2a3148] text-[#ece6d8] border border-[#c89b3c]/35 rounded-xs cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                {t(lang, 'salvageMatching')}
              </button>
            </div>

            {/* 32-Slot Color-Bordered Bag Grid */}
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {Array.from({ length: MAX_BAG_SLOTS }).map((_, idx) => {
                const item = snapshot.inventory[idx];
                if (!item) {
                  return (
                    <div
                      key={`empty-${idx}`}
                      className="h-14 rounded-xs bg-[#0d1017] border border-white/8"
                    />
                  );
                }
                const color = RARITY_COLORS[item.rarity];
                const isSelected = inspectedItem?.id === item.id;
                const locName = localizeItemName(lang, item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setHoveredItemId(item.id)}
                    onFocus={() => setHoveredItemId(item.id)}
                    onClick={() => setHoveredItemId(item.id)}
                    onDoubleClick={() => equipItem(hero.id, item.id)}
                    aria-label={`${locName} (${localizeRarity(lang, item.rarity)} ${localizeSlot(lang, item.slot)})`}
                    className={`relative h-14 rounded-xs bg-[#141824] border-2 overflow-hidden cursor-pointer transition-transform ${
                      isSelected ? 'scale-[1.04] ring-1 ring-[#f0d078]' : ''
                    }`}
                    style={{ borderColor: color }}
                  >
                    <img
                      src={getItemIconUrl(item)}
                      alt={locName}
                      className="w-full h-full object-cover block"
                    />
                    <span className="absolute bottom-0 right-0 px-1 bg-black/80 text-[9px] font-mono-nums font-bold text-[#f7f2e4] leading-tight">
                      {item.itemLevel}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Side-by-Side Comparison Tooltip Panel */}
            {inspectedItem ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ItemDetailCard
                    item={equippedInSameSlot}
                    label={t(lang, 'equippedLabel', { slot: localizeSlot(lang, inspectedItem.slot) })}
                    lang={lang}
                  />
                  <ItemDetailCard
                    item={inspectedItem}
                    label={t(lang, 'selectedBagItem')}
                    lang={lang}
                    compareAgainst={equippedInSameSlot}
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => salvageItem(inspectedItem.id)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#241920] hover:bg-[#35202b] text-[#fca5a5] border border-[#f87171]/35 rounded-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t(lang, 'salvageValue')} ({inspectedItem.goldValue}
                    {t(lang, 'goldUnit')} · {inspectedItem.dustValue} {t(lang, 'dustLabel')})
                  </button>
                  <button
                    type="button"
                    onClick={() => equipItem(hero.id, inspectedItem.id)}
                    className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] rounded-xs cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {t(lang, 'equipOn', { name: heroDisplayName })}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded bg-[#12151f] border border-white/10 text-xs text-[#9f9888] text-center">
                {t(lang, 'emptyPackHint')}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
