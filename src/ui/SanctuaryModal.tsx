import {
  ArrowRight,
  Award,
  Cog,
  Coins,
  Crown,
  Flame,
  FlaskConical,
  Gem,
  Hammer,
  PawPrint,
  Pickaxe,
  Shield,
  Sparkles,
  Star,
  Wand2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { getItemIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import {
  localizeEnchant,
  localizeFaction,
  localizeFactionRelic,
  localizeFlask,
  localizeHeroName,
  localizeItemName,
  localizeRarity,
  localizeSlot,
  localizeStanding,
  localizeStat,
  t,
} from '../i18n/locale';
import {
  FACTION_RELICS,
  FACTIONS,
  getStandingFromRep,
  SANCTUARY_FLASKS,
  WEAPON_ENCHANTS,
} from '../sim/data/journey';
import { ALL_EQUIP_SLOTS, RARITY_COLORS } from '../sim/lootGenerator';
import { getForgeUpgradeCost } from '../sim/systems/readinessAdvisor';
import type { EquipSlot, PrimaryStats } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { HeroMedallionBar } from './HeroMedallionBar';

type SanctuaryTab = 'FORGE' | 'PROFESSIONS' | 'SETS' | 'QUARTERMASTER' | 'VEHICLES';

const STAT_KEYS: Array<keyof PrimaryStats> = ['stamina', 'strength', 'agility', 'intellect', 'spirit', 'armor'];

const TIER_SET_CODEX = [
  {
    id: 't0_valor',
    tier: 'T0',
    nameZh: '勇猛军团战甲（经典地下城套）',
    nameEn: 'Battlegear of Valor (T0)',
    minRarity: 'UNCOMMON',
    minIlvl: 4,
    accent: '#4ade80',
    twoPcZh: '2 件套：全队护甲 +12%，生命上限 +8%',
    fourPcZh: '4 件套：物理与法术暴击率 +5%，技能回复速率提升',
  },
  {
    id: 't1_molten',
    tier: 'T1',
    nameZh: '熔火秩序战装（团队入门史诗套）',
    nameEn: 'Lawbringer & Molten Regalia (T1)',
    minRarity: 'RARE',
    minIlvl: 12,
    accent: '#38bdf8',
    twoPcZh: '2 件套：主属性 +10%，全队治疗效果 +12%',
    fourPcZh: '4 件套：攻击与施法有几率触发「烈焰余烬」范围爆发',
  },
  {
    id: 't2_judgement',
    tier: 'T2',
    nameZh: '审判圣殿神装（黑石顶峰传说套）',
    nameEn: 'Judgement & Nemesis Raiment (T2)',
    minRarity: 'EPIC',
    minIlvl: 24,
    accent: '#c084fc',
    twoPcZh: '2 件套：攻强与法强 +18%，首领破防效率 +20%',
    fourPcZh: '4 件套：释放终极奥义时全队获得 6 秒圣光神佑护盾',
  },
];

const RARITY_RANK: Record<string, number> = {
  POOR: 0,
  COMMON: 1,
  UNCOMMON: 2,
  RARE: 3,
  EPIC: 4,
  LEGENDARY: 5,
};

export function SanctuaryModal() {
  useGameIconsVersion();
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
  const craftProfessionGear = useGameStore((s) => s.craftProfessionGear);
  const gatherZoneEcology = useGameStore((s) => s.gatherZoneEcology);

  const [tab, setTab] = useState<SanctuaryTab>('FORGE');
  const [selectedSlot, setSelectedSlot] = useState<EquipSlot>('MainHand');

  if (activeModal !== 'SANCTUARY' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];
  const heroName = localizeHeroName(lang, hero.classId, hero.name);
  const focusedItem = hero.equipment[selectedSlot] ?? hero.equipment.MainHand;
  const focusedUpgradeLv = focusedItem?.upgradeLevel ?? 0;
  const focusedCost = focusedItem ? getForgeUpgradeCost(focusedItem) : { gold: 0, dust: 0 };
  const canAffordFocusUpgrade =
    Boolean(focusedItem) &&
    focusedUpgradeLv < 5 &&
    snapshot.gold >= focusedCost.gold &&
    snapshot.arcaneDust >= focusedCost.dust;

  const activeEnchantDef = WEAPON_ENCHANTS.find(
    (e) => e.id === hero.equipment.MainHand?.enchantId,
  );

  const bsGold = 85 + hero.level * 12;
  const bsDust = 6 + Math.floor(hero.level * 0.5);
  const jcGold = 75 + hero.level * 10;
  const jcDust = 8 + Math.floor(hero.level * 0.6);

  return (
    <div
      data-testid="sanctuary-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4 pointer-events-auto"
    >
      <div className="mmo-panel w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden rounded-md">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/35 bg-[#0e121b]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Hammer className="w-5 h-5 text-[#c89b3c]" />
              {lang === 'zh' ? '圣光主城 · 铁匠炉、专业工坊与军需圣殿' : t(lang, 'sanctuaryTitle')}
            </h2>
            <p className="text-[11px] text-[#9b9587]">
              {lang === 'zh'
                ? '装备升星附魔 · 锻造珠宝炼金 · 经典套装图鉴 · 阵营军需官 · 战车与坐骑重工'
                : t(lang, 'sanctuarySub')}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-xs font-mono-nums text-[#ffd166] flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />
              {snapshot.gold}
              {t(lang, 'goldUnit')}
            </span>
            <span className="text-xs font-mono-nums text-[#c084fc] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {snapshot.arcaneDust} {t(lang, 'dustLabel')}
            </span>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="p-1.5 rounded text-[#9b9587] hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 5-Tab Town Sanctuary Navigation */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2 border-b border-white/10 bg-[#111520]">
          {[
            { id: 'FORGE' as const, icon: Hammer, zh: '铁匠强化与附魔', en: 'Forge & Enchants', color: '#f0d078' },
            { id: 'PROFESSIONS' as const, icon: Pickaxe, zh: '专业制造工坊', en: 'Professions & Alchemy', color: '#38bdf8' },
            { id: 'SETS' as const, icon: Crown, zh: '套装图鉴收集阁', en: 'Tier Set Codex', color: '#c084fc' },
            { id: 'QUARTERMASTER' as const, icon: Award, zh: '悬赏与阵营军需官', en: 'Bounties & Quartermaster', color: '#4ade80' },
            { id: 'VEHICLES' as const, icon: Cog, zh: '战车与坐骑重工', en: 'War-Rig & Stables', color: '#fb923c' },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`sanctuary-tab-${item.id.toLowerCase()}`}
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#251d10] border-[#f0d078] text-[#ffe492]'
                    : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" style={{ color: active ? item.color : undefined }} />
                <span>{lang === 'zh' ? item.zh : item.en}</span>
              </button>
            );
          })}
        </div>

        {/* Shared 5-Hero Medallion Switcher (ZERO white scrollbars!) */}
        {(tab === 'FORGE' || tab === 'PROFESSIONS' || tab === 'SETS') && (
          <HeroMedallionBar
            party={snapshot.party}
            selectedHeroId={hero.id}
            onSelect={selectHero}
            lang={lang}
          />
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-4">
          {/* TAB 1: VISUAL BLACKSMITH FORGE & ENCHANT SHOWCASE */}
          {tab === 'FORGE' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left: 12-Slot Visual Icon Grid */}
              <div className="lg:col-span-4 space-y-2">
                <div className="text-xs font-bold text-[#f0d078] flex items-center justify-between">
                  <span>{lang === 'zh' ? `${heroName} · 12 槽全身装备` : `${heroName} · 12 Gear Slots`}</span>
                  <span className="text-[10px] text-[#9b9587]">{lang === 'zh' ? '点击选中强化' : 'Click to forge'}</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ALL_EQUIP_SLOTS.map((slot) => {
                    const item = hero.equipment[slot];
                    const isSel = selectedSlot === slot;
                    const color = item ? RARITY_COLORS[item.rarity] : '#4b5563';
                    const stars = item?.upgradeLevel ?? 0;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        className={`p-2 rounded border text-left transition-all cursor-pointer flex flex-col gap-1 ${
                          isSel
                            ? 'bg-[#241c10] border-[#ffe07d] ring-1 ring-[#ffe07d]'
                            : 'bg-[#131724] border-white/10 hover:border-[#c89b3c]/50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {item ? (
                            <img
                              src={getItemIconUrl(item)}
                              alt={localizeItemName(lang, item)}
                              className="w-9 h-9 rounded-xs border shrink-0"
                              style={{ borderColor: color }}
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-xs bg-[#0b0e15] border border-white/10 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[10px] text-[#9b9587] truncate">{localizeSlot(lang, slot)}</div>
                            <div className="text-[10px] font-mono-nums font-bold text-[#ffd166]">
                              {item ? `装等 ${item.itemLevel}` : '空'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-2.5 h-2.5 ${
                                i < stars ? 'text-[#ffd86b] fill-[#ffd86b]' : 'text-[#3f4454]'
                              }`}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Center: Big Visual Gear Anvil Showcase + Sparkling Stars + Stat Jump Arrows */}
              <div className="lg:col-span-4 p-4 rounded-lg border border-[#c89b3c]/45 bg-gradient-to-b from-[#171b28] to-[#0d1018] flex flex-col justify-between gap-3">
                {focusedItem ? (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="px-2 py-0.5 rounded bg-[#271e10] border border-[#c89b3c]/50 text-[#ffe07d] font-bold">
                          {localizeSlot(lang, focusedItem.slot)}
                        </span>
                        <span className="font-mono-nums text-[#ffd86b] font-bold">
                          {lang === 'zh'
                            ? `装等 ${focusedItem.itemLevel}${focusedUpgradeLv < 5 ? ` → ${focusedItem.itemLevel + 2}` : ' (满星)'}`
                            : `iLvl ${focusedItem.itemLevel}`}
                        </span>
                      </div>

                      {/* Large Equipment Portrait + Sparkling Star Pips */}
                      <div className="flex flex-col items-center py-2">
                        <div
                          className="relative w-24 h-24 rounded-md border-2 overflow-hidden shadow-xl"
                          style={{
                            borderColor: RARITY_COLORS[focusedItem.rarity],
                            boxShadow: activeEnchantDef && focusedItem.slot === 'MainHand'
                              ? `0 0 28px ${activeEnchantDef.glowHex}99`
                              : `0 0 22px ${RARITY_COLORS[focusedItem.rarity]}55`,
                          }}
                        >
                          <img
                            src={getItemIconUrl(focusedItem)}
                            alt={localizeItemName(lang, focusedItem)}
                            className="w-full h-full object-cover"
                          />
                          {focusedItem.enchantId && activeEnchantDef && (
                            <div
                              className="absolute inset-0 pointer-events-none opacity-35"
                              style={{
                                background: `radial-gradient(circle, ${activeEnchantDef.glowHex} 0%, transparent 72%)`,
                              }}
                            />
                          )}
                        </div>

                        <div
                          className="mt-2.5 font-display text-base font-bold text-center"
                          style={{ color: RARITY_COLORS[focusedItem.rarity] }}
                        >
                          {localizeItemName(lang, focusedItem)}
                        </div>
                        <div className="text-[11px] text-[#9b9587]">
                          {localizeRarity(lang, focusedItem.rarity)} ·{' '}
                          {focusedItem.enchantId
                            ? `✦ ${localizeEnchant(lang, focusedItem.enchantId).name}`
                            : lang === 'zh'
                            ? '可强化升星'
                            : 'Forgeable'}
                        </div>

                        {/* Sparkling Star Pips (★ ★ ★ ☆ ☆) */}
                        <div className="flex items-center gap-1.5 mt-2">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`w-5 h-5 ${
                                i < focusedUpgradeLv
                                  ? 'text-[#ffd86b] fill-[#ffd86b] drop-shadow-[0_0_8px_rgba(255,216,107,0.85)]'
                                  : 'text-[#394154]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Before -> After Stat Jump Arrows */}
                      <div className="p-3 rounded bg-[#0a0d14] border border-white/10 space-y-1.5 text-xs font-mono-nums">
                        <div className="text-[10px] text-[#9f9888] font-sans font-bold">
                          {lang === 'zh' ? '升星属性跃升预览（当前 → 下一星）' : 'Upgrade Stat Jump Preview'}
                        </div>
                        {focusedItem.weaponDamage !== undefined && (
                          <div className="flex items-center justify-between">
                            <span className="text-[#cfc7b4]">{t(lang, 'weaponDamage')}</span>
                            <span className="flex items-center gap-1.5">
                              <span className="text-[#e8e3d5]">{focusedItem.weaponDamage}</span>
                              {focusedUpgradeLv < 5 && (
                                <>
                                  <ArrowRight className="w-3 h-3 text-[#4ade80]" />
                                  <span className="text-[#4ade80] font-bold">
                                    {Math.round(focusedItem.weaponDamage * 1.12)}
                                  </span>
                                </>
                              )}
                            </span>
                          </div>
                        )}
                        {STAT_KEYS.map((sk) => {
                          const v = focusedItem.stats[sk] ?? 0;
                          if (v <= 0) return null;
                          const nextV = Math.max(v + 1, Math.round(v * 1.12));
                          return (
                            <div key={sk} className="flex items-center justify-between">
                              <span className="text-[#b8b1a3]">{localizeStat(lang, sk)}</span>
                              <span className="flex items-center gap-1.5">
                                <span className="text-[#e8e3d5]">+{v}</span>
                                {focusedUpgradeLv < 5 && (
                                  <>
                                    <ArrowRight className="w-3 h-3 text-[#4ade80]" />
                                    <span className="text-[#4ade80] font-bold">+{nextV}</span>
                                  </>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      data-testid="forge-upgrade-focus-btn"
                      disabled={!canAffordFocusUpgrade}
                      onClick={() => upgradeItem(hero.id, focusedItem.slot)}
                      className={`w-full py-2.5 rounded-md font-display font-bold text-sm flex items-center justify-center gap-2 border transition-all ${
                        focusedUpgradeLv >= 5
                          ? 'bg-[#142519] border-[#4ade80]/60 text-[#4ade80]'
                          : canAffordFocusUpgrade
                          ? 'bg-gradient-to-b from-[#e4b852] to-[#986d1c] border-[#ffe38a] text-[#120e07] hover:brightness-110 cursor-pointer shadow-[0_0_16px_rgba(240,199,94,0.35)]'
                          : 'bg-[#171b26] border-white/10 text-[#6e6a62] cursor-not-allowed'
                      }`}
                    >
                      <Hammer className="w-4 h-4" />
                      {focusedUpgradeLv >= 5
                        ? t(lang, 'maxUpgrade')
                        : lang === 'zh'
                        ? `锤锻升星 (${focusedCost.gold}金 · ${focusedCost.dust}尘)`
                        : `Forge +1 (${focusedCost.gold}g · ${focusedCost.dust} Dust)`}
                    </button>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center text-xs text-[#8c8576]">
                    {t(lang, 'emptySlot')}
                  </div>
                )}
              </div>

              {/* Right: Live Fiery / Holy / Arcane Weapon Enchanting Showcase */}
              <div className="lg:col-span-4 p-3.5 rounded-lg border border-[#38bdf8]/35 bg-[#0e121c] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#ffe492] flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-[#38bdf8]" />
                    {t(lang, 'weaponEnchantHeader')}
                  </div>
                  <span className="text-[10px] text-[#7dd3fc]">
                    {lang === 'zh' ? '3D 武器实时发光' : 'Live 3D Weapon Glow'}
                  </span>
                </div>
                {WEAPON_ENCHANTS.map((enc) => {
                  const loc = localizeEnchant(lang, enc.id);
                  const active = hero.equipment.MainHand?.enchantId === enc.id;
                  const canAfford = snapshot.gold >= enc.goldCost && snapshot.arcaneDust >= enc.dustCost;
                  return (
                    <div
                      key={enc.id}
                      className={`p-2.5 rounded border transition-all ${
                        active ? 'bg-[#1a2538] border-[#4ade80]' : 'bg-[#141824] border-white/10'
                      }`}
                      style={{
                        boxShadow: active ? `0 0 14px ${enc.glowHex}44` : undefined,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold flex items-center gap-2" style={{ color: enc.glowHex }}>
                          <span
                            className="w-3 h-3 rounded-full inline-block shrink-0"
                            style={{
                              backgroundColor: enc.glowHex,
                              boxShadow: `0 0 10px ${enc.glowHex}`,
                            }}
                          />
                          {loc.name}
                        </span>
                        <button
                          type="button"
                          disabled={!hero.equipment.MainHand || !canAfford || active}
                          onClick={() => enchantWeapon(hero.id, enc.id)}
                          className={`px-2.5 py-1 rounded text-[10px] font-bold border ${
                            active
                              ? 'bg-[#13291b] border-[#4ade80] text-[#4ade80]'
                              : canAfford && hero.equipment.MainHand
                              ? 'bg-[#1d283a] border-[#38bdf8] text-[#bae6fd] hover:brightness-110 cursor-pointer'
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
          )}

          {/* TAB 2: PROFESSIONS WORKSHOP (Blacksmithing + Jewelcraft + Alchemy Flasks) */}
          {tab === 'PROFESSIONS' && (
            <div className="space-y-4">
              {/* Masterwork Forging & Jewelcraft Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                <div className="p-4 rounded-lg border border-[#f59e0b]/45 bg-gradient-to-br from-[#23190f] to-[#121622] flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold text-[#ffe492] flex items-center gap-2">
                        <Hammer className="w-4 h-4 text-[#f59e0b]" />
                        {lang === 'zh' ? '采矿锻造 · 精工神兵与板甲' : 'Blacksmithing Masterwork'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#3b240b] text-[#fde68a] font-bold">
                        {lang === 'zh' ? '保底精良 · 28% 史诗' : 'Guaranteed Rare · 28% Epic'}
                      </span>
                    </div>
                    <p className="text-xs text-[#cfc7b4] mt-1.5">
                      {lang === 'zh'
                        ? `为 ${heroName}（${hero.level}级）定向锻造主手武器、胸甲、护肩或战靴，装等高于当前等级 +3！`
                        : `Forge level-scaled weapons or armor for ${heroName}.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="craft-blacksmith-btn"
                    disabled={snapshot.gold < bsGold || snapshot.arcaneDust < bsDust}
                    onClick={() => craftProfessionGear('BLACKSMITH', hero.id)}
                    className={`w-full py-2 rounded font-bold text-xs border ${
                      snapshot.gold >= bsGold && snapshot.arcaneDust >= bsDust
                        ? 'bg-gradient-to-b from-[#e4b852] to-[#986d1c] border-[#ffe38a] text-[#120e07] hover:brightness-110 cursor-pointer'
                        : 'bg-[#171b26] border-white/10 text-[#6e6a62] cursor-not-allowed'
                    }`}
                  >
                    {lang === 'zh'
                      ? `挥锤锻造神兵（${bsGold} 金 · ${bsDust} 尘）`
                      : `Forge Masterwork (${bsGold}g · ${bsDust} Dust)`}
                  </button>
                </div>

                <div className="p-4 rounded-lg border border-[#c084fc]/45 bg-gradient-to-br from-[#1d142b] to-[#121622] flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold text-[#e9d5ff] flex items-center gap-2">
                        <Gem className="w-4 h-4 text-[#c084fc]" />
                        {lang === 'zh' ? '珠宝铭雕 · 秘法指环与护符' : 'Jewelcrafting & Runecraft'}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-[#2d1747] text-[#e9d5ff] font-bold">
                        {lang === 'zh' ? '戒指 / 饰品 / 披风 / 副手' : 'Ring / Trinket / Cloak / OffHand'}
                      </span>
                    </div>
                    <p className="text-xs text-[#cfc7b4] mt-1.5">
                      {lang === 'zh'
                        ? `为 ${heroName} 雕琢高阶符文戒指、圣石饰品或皇家披风，快速补齐 12 槽核心短板！`
                        : `Craft high-iLvl rings, trinkets, cloaks, and offhands for ${heroName}.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="craft-jewelcraft-btn"
                    disabled={snapshot.gold < jcGold || snapshot.arcaneDust < jcDust}
                    onClick={() => craftProfessionGear('JEWELCRAFT', hero.id)}
                    className={`w-full py-2 rounded font-bold text-xs border ${
                      snapshot.gold >= jcGold && snapshot.arcaneDust >= jcDust
                        ? 'bg-gradient-to-b from-[#a855f7] to-[#6b21a8] border-[#e9d5ff] text-white hover:brightness-110 cursor-pointer'
                        : 'bg-[#171b26] border-white/10 text-[#6e6a62] cursor-not-allowed'
                    }`}
                  >
                    {lang === 'zh'
                      ? `铭雕秘法饰品（${jcGold} 金 · ${jcDust} 尘）`
                      : `Craft Arcane Jewelry (${jcGold}g · ${jcDust} Dust)`}
                  </button>
                </div>
              </div>

              {/* Alchemy Flasks & Active World Buffs */}
              <div className="p-3.5 rounded-lg border border-[#38bdf8]/35 bg-[#0f1724] space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-[#7dd3fc] flex items-center gap-1.5">
                    <FlaskConical className="w-4 h-4" />
                    {lang === 'zh' ? '采药炼金 · 战前合剂与世界增益' : t(lang, 'activeWorldBuffs')}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {snapshot.activeWorldBuffs.length === 0 ? (
                      <span className="text-[11px] text-[#8d877a]">{t(lang, 'noActiveBuffs')}</span>
                    ) : (
                      snapshot.activeWorldBuffs.map((b) => (
                        <span
                          key={b.flaskId}
                          className="px-2 py-0.5 rounded bg-[#16273a] border border-[#38bdf8]/60 text-[10px] text-[#bae6fd] font-bold"
                        >
                          ✦ {localizeFlask(lang, b.flaskId).name} ({Math.max(1, Math.ceil(b.remainingTicks / 600))}分)
                        </span>
                      ))
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {SANCTUARY_FLASKS.map((f) => {
                    const loc = localizeFlask(lang, f.id);
                    const canAfford = snapshot.gold >= f.goldCost && snapshot.arcaneDust >= f.dustCost;
                    return (
                      <div
                        key={f.id}
                        className="p-3 rounded border border-white/10 bg-[#131724] flex flex-col justify-between gap-2"
                      >
                        <div>
                          <div className="font-bold text-xs text-[#f0d078]">{loc.name}</div>
                          <p className="text-[10.5px] text-[#b8b1a3] mt-1">{loc.desc}</p>
                        </div>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => activateFlask(f.id)}
                          className={`w-full py-1.5 rounded text-[11px] font-bold border ${
                            canAfford
                              ? 'bg-gradient-to-b from-[#0ea5e9] to-[#0369a1] border-[#7dd3fc] text-white hover:brightness-110 cursor-pointer'
                              : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                          }`}
                        >
                          {t(lang, 'brewFlask')} ({f.goldCost}金·{f.dustCost}尘)
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: CLASSIC TIER SET CODEX (T0 / T1 / T2) */}
          {tab === 'SETS' && (
            <div className="space-y-3">
              <div className="text-xs text-[#b8b1a3]">
                {lang === 'zh'
                  ? `收集并穿戴对应品阶与装等的核心部位，点亮 ${heroName} 的经典职业套装共鸣效果（2 件套 / 4 件套）！`
                  : `Collect & equip qualifying pieces to activate classic 2pc/4pc Tier Set bonuses for ${heroName}.`}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                {TIER_SET_CODEX.map((setDef) => {
                  const qualifyingPieces = ALL_EQUIP_SLOTS.filter((slot) => {
                    const it = hero.equipment[slot];
                    return (
                      it &&
                      RARITY_RANK[it.rarity] >= RARITY_RANK[setDef.minRarity] &&
                      it.itemLevel >= setDef.minIlvl
                    );
                  }).length;
                  const count = Math.min(4, qualifyingPieces);
                  return (
                    <div
                      key={setDef.id}
                      className="p-4 rounded-lg border bg-[#121623] flex flex-col justify-between gap-3"
                      style={{ borderColor: `${setDef.accent}66` }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span
                            className="px-2 py-0.5 rounded font-mono-nums text-xs font-black"
                            style={{ backgroundColor: `${setDef.accent}22`, color: setDef.accent }}
                          >
                            {setDef.tier} 套装
                          </span>
                          <span className="font-mono-nums text-xs font-bold text-[#ffd86b]">
                            {count} / 4 件
                          </span>
                        </div>
                        <h3 className="font-display text-sm font-bold text-[#f7f0df]">
                          {lang === 'zh' ? setDef.nameZh : setDef.nameEn}
                        </h3>
                        <div className="h-2 rounded bg-black/60 overflow-hidden border border-white/10">
                          <div
                            className="h-full transition-all"
                            style={{ width: `${(count / 4) * 100}%`, backgroundColor: setDef.accent }}
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5 text-[11px]">
                        <div
                          className={`p-2 rounded border ${
                            count >= 2
                              ? 'bg-[#132519] border-[#4ade80]/55 text-[#86efac]'
                              : 'bg-[#0c0f17] border-white/8 text-[#8c8576]'
                          }`}
                        >
                          {count >= 2 ? '✓ ' : '○ '}
                          {setDef.twoPcZh}
                        </div>
                        <div
                          className={`p-2 rounded border ${
                            count >= 4
                              ? 'bg-[#132519] border-[#4ade80]/55 text-[#86efac]'
                              : 'bg-[#0c0f17] border-white/8 text-[#8c8576]'
                          }`}
                        >
                          {count >= 4 ? '✓ ' : '○ '}
                          {setDef.fourPcZh}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: REGIONAL BOUNTIES & 100% PURE-CHINESE QUARTERMASTER */}
          {tab === 'QUARTERMASTER' && (
            <div className="space-y-4">
              {/* Tavern Regional Bounty Bar */}
              <div className="p-3.5 rounded-lg border border-[#f5c542]/40 bg-[#1a1610] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-[#ffe492] flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-[#f59e0b]" />
                    {lang === 'zh' ? '狮王酒馆 · 每日悬赏委托板' : 'Tavern Bounty Board'}
                  </div>
                  <div className="text-[11px] text-[#cfc7b4] mt-0.5">
                    {lang === 'zh'
                      ? '直接派遣小队执行当前疆域悬赏与银龙精英清剿，立获海量阵营声望与战利品！'
                      : 'Dispatch party on regional bounties for instant Reputation, Gold & Loot.'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => gatherZoneEcology(snapshot.zoneId, 'SIDE_QUEST')}
                    className="px-3 py-1.5 rounded text-xs font-bold bg-[#2b2110] hover:bg-[#3f3016] text-[#ffe07d] border border-[#f5c542]/60 cursor-pointer"
                  >
                    {lang === 'zh' ? '接取并完成地区悬赏 (+90 声望)' : 'Complete Local Bounty'}
                  </button>
                  <button
                    type="button"
                    onClick={() => gatherZoneEcology(snapshot.zoneId, 'RARE_ELITE')}
                    className="px-3 py-1.5 rounded text-xs font-bold bg-[#351717] hover:bg-[#4c2020] text-[#fdba74] border border-[#f97316]/60 cursor-pointer"
                  >
                    {lang === 'zh' ? '讨伐银龙通缉首领 (+140 声望)' : 'Hunt Rare Elite Bounty'}
                  </button>
                </div>
              </div>

              {/* 4 Faction Standing Bars + 100% Pure Chinese Relics */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {FACTIONS.map((fac) => {
                  const rep = snapshot.reputation[fac.id] ?? 0;
                  const st = getStandingFromRep(rep);
                  const loc = localizeFaction(lang, fac.id);
                  const relic = FACTION_RELICS.find((r) => r.factionId === fac.id);
                  const relicLoc = relic ? localizeFactionRelic(lang, relic) : null;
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

                      {relic && relicLoc && (
                        <div className="p-2.5 rounded bg-black/35 border border-[#a335ee]/45 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#d8b4fe] flex items-center gap-1.5">
                              <Shield className="w-3.5 h-3.5 text-[#c084fc] shrink-0" />
                              {relicLoc.name}
                            </span>
                            <span className="text-[10px] font-mono-nums text-[#ffd166]">
                              {lang === 'zh' ? `装等 ${relic.itemLevel}` : `iLvl ${relic.itemLevel}`}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#4ade80]">{relicLoc.procDesc}</div>
                          <button
                            type="button"
                            disabled={owned || !meetsRep || !canAfford}
                            onClick={() => purchaseRelic(relic.id)}
                            className={`w-full py-1.5 rounded text-[11px] font-bold border ${
                              owned
                                ? 'bg-[#12261a] border-[#4ade80]/50 text-[#4ade80]'
                                : meetsRep && canAfford
                                ? 'bg-gradient-to-b from-[#9333ea] to-[#6b21a8] border-[#d8b4fe] text-white hover:brightness-110 cursor-pointer'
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

          {/* TAB 5: STEAM WAR-RIG & ROYAL STABLES HUB */}
          {tab === 'VEHICLES' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-5 rounded-lg border border-[#f97316]/45 bg-gradient-to-br from-[#28160d] to-[#111520] flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-[#fdba74]">
                    <Cog className="w-5 h-5 text-[#f97316]" />
                    {lang === 'zh' ? '矮人蒸汽攻城战车重工车库' : 'Dwarven Steam Siege War-Rig Garage'}
                  </div>
                  <p className="text-xs text-[#cfc7b4] leading-relaxed">
                    {lang === 'zh'
                      ? '改装主炮口径、蒸汽冲角、铆接装甲与蓝铁锅炉，分配 5 人小队炮手与机修席位，按下 [V] 全员登车碾压攻城！'
                      : 'Upgrade siege cannon, steam ram, hull armor, and crew seats. Press [V] to deploy!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('WAR_RIG_GARAGE')}
                  className="w-full py-2.5 rounded-md font-display font-bold text-sm bg-gradient-to-b from-[#ea580c] to-[#9a3412] border border-[#fdba74] text-white hover:brightness-110 cursor-pointer"
                >
                  {lang === 'zh' ? '进入蒸汽战车重工车库' : 'Open War-Rig Garage'}
                </button>
              </div>

              <div className="p-5 rounded-lg border border-[#c084fc]/45 bg-gradient-to-br from-[#1f142e] to-[#111520] flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 font-display text-lg font-bold text-[#e9d5ff]">
                    <PawPrint className="w-5 h-5 text-[#c084fc]" />
                    {lang === 'zh' ? '皇家马厩坐骑繁育 & 守护战宠' : 'Royal Stables & Evolving Guardian Pets'}
                  </div>
                  <p className="text-xs text-[#cfc7b4] leading-relaxed">
                    {lang === 'zh'
                      ? '解锁装甲战马、暴风狮鹫与熔火战狼，打造坐骑马甲并喂养三阶进化战宠，按下 [Z] 一键上马骑乘冲锋！'
                      : 'Unlock armored mounts, craft barding, and evolve 3-stage Guardian Pets. Press [Z] to ride!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModal('STABLES_PETS')}
                  className="w-full py-2.5 rounded-md font-display font-bold text-sm bg-gradient-to-b from-[#9333ea] to-[#581c87] border border-[#e9d5ff] text-white hover:brightness-110 cursor-pointer"
                >
                  {lang === 'zh' ? '进入皇家马厩与战宠阁' : 'Open Royal Stables & Pets'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
