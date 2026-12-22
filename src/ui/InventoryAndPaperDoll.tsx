import React, { useState } from 'react';
import { Shield, Sparkles, Trash2, Users, Wand2, X } from 'lucide-react';
import { getItemIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import {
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
import { Hero3DPaperDoll } from './Hero3DPaperDoll';
import { HeroMedallionBar } from './HeroMedallionBar';

const LEFT_PAPERDOLL_SLOTS: EquipSlot[] = ['Head', 'Shoulders', 'Cloak', 'Chest', 'Hands', 'Legs'];
const RIGHT_PAPERDOLL_SLOTS: EquipSlot[] = ['Feet', 'Waist', 'Ring', 'Trinket', 'MainHand', 'OffHand'];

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
        <span className="font-mono-nums text-[10px] text-[#ffd166]">
          {lang === 'zh' ? `装等 ${item.itemLevel}` : `iLvl ${item.itemLevel}`}
        </span>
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

interface PaperDollSlotTileProps {
  slot: EquipSlot;
  item: GeneratedItem | undefined;
  lang: Locale;
  isSelected: boolean;
  onInspect: () => void;
}

const PaperDollSlotTile: React.FC<PaperDollSlotTileProps> = ({
  slot,
  item,
  lang,
  isSelected,
  onInspect,
}) => {
  const color = item ? RARITY_COLORS[item.rarity] : '#4b5563';
  const locSlot = localizeSlot(lang, slot);
  const locName = item ? localizeItemName(lang, item) : t(lang, 'empty');

  return (
    <button
      type="button"
      data-testid={`paperdoll-slot-${slot}`}
      onClick={onInspect}
      onMouseEnter={onInspect}
      title={`${locSlot}: ${locName}`}
      className={`group relative w-14 h-14 rounded bg-[#0e121c] border-2 overflow-hidden flex items-center justify-center transition-all cursor-pointer shrink-0 ${
        isSelected ? 'ring-2 ring-[#ffe07d] scale-105' : 'hover:scale-[1.04]'
      }`}
      style={{
        borderColor: item ? color : 'rgba(200,155,60,0.22)',
        boxShadow: item ? `inset 0 0 12px ${color}30` : undefined,
      }}
    >
      {item ? (
        <>
          <img
            src={getItemIconUrl(item)}
            alt={locName}
            className="w-full h-full object-cover block"
          />
          <span className="absolute top-0 left-0 px-1 bg-black/78 text-[9px] text-[#e5dcc6] leading-tight">
            {locSlot}
          </span>
          <span className="absolute bottom-0 right-0 px-1 bg-black/82 text-[9px] font-mono-nums font-bold text-[#ffd86b] leading-tight">
            {item.itemLevel}
          </span>
          {item.enchantId && (
            <span className="absolute top-0 right-0.5 text-[10px] text-[#38bdf8] drop-shadow">
              ✦
            </span>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center text-center px-1">
          <span className="text-[10px] font-semibold text-[#7d7666] leading-tight">{locSlot}</span>
          <span className="text-[9px] text-[#555046]">{lang === 'zh' ? '空' : '—'}</span>
        </div>
      )}
    </button>
  );
};

export const InventoryAndPaperDoll: React.FC = () => {
  useGameIconsVersion();
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const equipItem = useGameStore((s) => s.equipItem);
  const equipBest = useGameStore((s) => s.equipBest);
  const equipBestAll = useGameStore((s) => s.equipBestAll);
  const salvageItem = useGameStore((s) => s.salvageItem);
  const salvageAll = useGameStore((s) => s.salvageAll);
  const setAutoSalvage = useGameStore((s) => s.setAutoSalvage);

  const [hoveredBagId, setHoveredBagId] = useState<string | null>(null);
  const [selectedPaperDollSlot, setSelectedPaperDollSlot] = useState<EquipSlot | null>(null);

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

  const inspectedBagItem =
    snapshot.inventory.find((i) => i.id === hoveredBagId) ?? snapshot.inventory[0] ?? null;

  const inspectedSlot: EquipSlot | null =
    selectedPaperDollSlot ?? (inspectedBagItem ? inspectedBagItem.slot : 'MainHand');
  const equippedInFocusSlot = inspectedSlot ? hero.equipment[inspectedSlot] : undefined;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'armoryTitle')}
        className="w-full max-w-6xl max-h-[90vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/35 bg-[#10141e]">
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

        {/* Shared 5-Hero Circular Medallion Bar (ZERO white scrollbars!) */}
        <HeroMedallionBar
          party={snapshot.party}
          selectedHeroId={hero.id}
          onSelect={(id) => {
            selectHero(id);
            setSelectedPaperDollSlot(null);
          }}
          lang={lang}
          rightSlot={
            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="equip-best-btn"
                onClick={() => equipBest(hero.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#1d283a] hover:bg-[#27364f] text-[#bae6fd] border border-[#38bdf8]/50 rounded-xs cursor-pointer whitespace-nowrap"
              >
                <Wand2 className="w-3.5 h-3.5" />
                {t(lang, 'equipBest')}
              </button>
              <button
                type="button"
                data-testid="equip-best-all-btn"
                onClick={() => equipBestAll()}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-[#2c210e] hover:bg-[#3e2f14] text-[#ffd86b] border border-[#c89b3c]/60 rounded-xs cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                {lang === 'zh' ? '全队一键换装' : 'Auto-Equip All 5'}
              </button>
            </div>
          }
        />

        {/* Body */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Authentic Warcraft 12-Slot Paper-Doll flanking 3D Rotatable Hero */}
          <div className="lg:col-span-6 flex flex-col gap-3">
            <div className="flex items-stretch gap-2.5">
              {/* Left 6 Equipment Slots */}
              <div className="flex flex-col justify-between gap-1.5">
                {LEFT_PAPERDOLL_SLOTS.map((slot) => (
                  <PaperDollSlotTile
                    key={slot}
                    slot={slot}
                    item={hero.equipment[slot]}
                    lang={lang}
                    isSelected={selectedPaperDollSlot === slot}
                    onInspect={() => setSelectedPaperDollSlot(slot)}
                  />
                ))}
              </div>

              {/* Center Interactive 3D Hero Showcase */}
              <div className="flex-1 min-w-[200px]">
                <Hero3DPaperDoll hero={hero} lang={lang} avgIlvl={avgIlvl} />
              </div>

              {/* Right 6 Equipment Slots */}
              <div className="flex flex-col justify-between gap-1.5">
                {RIGHT_PAPERDOLL_SLOTS.map((slot) => (
                  <PaperDollSlotTile
                    key={slot}
                    slot={slot}
                    item={hero.equipment[slot]}
                    lang={lang}
                    isSelected={selectedPaperDollSlot === slot}
                    onInspect={() => setSelectedPaperDollSlot(slot)}
                  />
                ))}
              </div>
            </div>

            {/* Compact Hero Combat Attribute Strip */}
            <div className="p-3 rounded bg-[#12151f] border border-[#c89b3c]/25 space-y-2">
              <div className="flex items-center justify-between text-xs font-semibold text-[#f0d078]">
                <span>{t(lang, 'attributesOf', { name: heroDisplayName })}</span>
                <span className="font-mono-nums text-[11px] text-[#9f9888]">
                  {lang === 'zh'
                    ? `12 槽已穿戴 ${equippedList.length}/12`
                    : `Equipped ${equippedList.length}/12`}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono-nums">
                {STAT_KEYS.map((sk) => (
                  <div
                    key={sk}
                    className="px-2 py-1 rounded bg-[#0c0f17] border border-white/8 flex items-center justify-between gap-1 whitespace-nowrap"
                  >
                    <span className="text-[#9f9888] shrink-0">{localizeStat(lang, sk)}</span>
                    <span className="text-[#f5efdf] font-semibold">
                      {primary[sk]}
                      {sk === 'armor' ? `(${armorDR}%)` : ''}
                    </span>
                  </div>
                ))}
                <div className="px-2 py-1 rounded bg-[#0c0f17] border border-white/8 flex items-center justify-between gap-1 whitespace-nowrap">
                  <span className="text-[#9f9888] shrink-0">{t(lang, 'attackPower')}</span>
                  <span className="text-[#fbbf24] font-semibold">{Math.round(derived.attackPower)}</span>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c0f17] border border-white/8 flex items-center justify-between gap-1 whitespace-nowrap">
                  <span className="text-[#9f9888] shrink-0">{t(lang, 'spellPower')}</span>
                  <span className="text-[#c084fc] font-semibold">{Math.round(derived.spellPower)}</span>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c0f17] border border-white/8 flex items-center justify-between gap-1 whitespace-nowrap">
                  <span className="text-[#9f9888] shrink-0">{t(lang, 'critChance')}</span>
                  <span className="text-[#4ade80] font-semibold">
                    {Math.round(
                      (hero.classId === 'ARCANIST' || hero.classId === 'CLERIC'
                        ? derived.spellCritChance
                        : derived.meleeCritChance) * 100,
                    )}
                    %
                  </span>
                </div>
                <div className="px-2 py-1 rounded bg-[#0c0f17] border border-white/8 flex items-center justify-between gap-1 whitespace-nowrap">
                  <span className="text-[#9f9888] shrink-0">{t(lang, 'threatMult')}</span>
                  <span className="text-[#38bdf8] font-semibold">{derived.threatMult.toFixed(2)}x</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Auto-Salvage Bar, 32-slot Bag Grid & Side-by-Side Comparison */}
          <div className="lg:col-span-6 space-y-3">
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
                      className="h-13 rounded-xs bg-[#0d1017] border border-white/8"
                    />
                  );
                }
                const color = RARITY_COLORS[item.rarity];
                const isSelected = inspectedBagItem?.id === item.id;
                const locName = localizeItemName(lang, item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => {
                      setHoveredBagId(item.id);
                      setSelectedPaperDollSlot(null);
                    }}
                    onFocus={() => {
                      setHoveredBagId(item.id);
                      setSelectedPaperDollSlot(null);
                    }}
                    onClick={() => {
                      setHoveredBagId(item.id);
                      setSelectedPaperDollSlot(null);
                    }}
                    onDoubleClick={() => equipItem(hero.id, item.id)}
                    aria-label={`${locName} (${localizeRarity(lang, item.rarity)} ${localizeSlot(lang, item.slot)})`}
                    className={`relative h-13 rounded-xs bg-[#141824] border-2 overflow-hidden cursor-pointer transition-transform ${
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
            {inspectedBagItem ? (
              <div className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <ItemDetailCard
                    item={equippedInFocusSlot}
                    label={t(lang, 'equippedLabel', {
                      slot: localizeSlot(lang, inspectedSlot ?? inspectedBagItem.slot),
                    })}
                    lang={lang}
                  />
                  <ItemDetailCard
                    item={inspectedBagItem}
                    label={t(lang, 'selectedBagItem')}
                    lang={lang}
                    compareAgainst={hero.equipment[inspectedBagItem.slot]}
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => salvageItem(inspectedBagItem.id)}
                    className="flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-[#241920] hover:bg-[#35202b] text-[#fca5a5] border border-[#f87171]/35 rounded-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t(lang, 'salvageValue')} ({inspectedBagItem.goldValue}
                    {t(lang, 'goldUnit')} · {inspectedBagItem.dustValue} {t(lang, 'dustLabel')})
                  </button>
                  <button
                    type="button"
                    onClick={() => equipItem(hero.id, inspectedBagItem.id)}
                    className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] rounded-xs cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    {t(lang, 'equipOn', { name: heroDisplayName })}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <ItemDetailCard
                  item={equippedInFocusSlot}
                  label={t(lang, 'equippedLabel', {
                    slot: localizeSlot(lang, inspectedSlot ?? 'MainHand'),
                  })}
                  lang={lang}
                />
                <div className="p-3 rounded bg-[#12151f] border border-white/10 text-xs text-[#9f9888] text-center">
                  {t(lang, 'emptyPackHint')}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
