import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Flame,
  Gem,
  Hammer,
  Lock,
  Shield,
  Sparkles,
  Swords,
  Trash2,
  X,
} from 'lucide-react';
import { getClassIconUrl } from '../art/WarcraftIconGenerator';
import { localizeClass, localizeHeroName } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import {
  ENGRAVING_BY_ID,
  SOD_ENGRAVINGS,
  type EngravingSlot,
} from '../sim/content/engravings';
import { LEGENDARY_WEAPON_CHAINS } from '../sim/content/legendaryQuests';
import {
  matchRuneword,
  RUNE_STONES,
  RUNEWORDS,
  type RuneId,
  type RunewordDef,
} from '../sim/content/runewords';
import {
  fromContentClassId,
  getNextRuneId,
  toContentClassId,
} from '../sim/titanRelicsEngine';
import { useGameStore } from '../store/useGameStore';

type RelicsTab = 'ENGRAVINGS' | 'RUNEWORDS' | 'LEGENDARY';

const ROLE_BADGE_STYLE: Record<string, string> = {
  TANK: 'bg-[#1e3a5f] text-[#93c5fd] border-[#3b82f6]/60',
  HEALER: 'bg-[#14432a] text-[#86efac] border-[#22c55e]/60',
  DPS: 'bg-[#4c1d24] text-[#fca5a5] border-[#ef4444]/60',
};

const SLOT_LABELS: Record<EngravingSlot, { en: string; zh: string }> = {
  CHEST: { en: 'Chest Engraving', zh: '胸甲铭文' },
  HANDS: { en: 'Hands Engraving', zh: '手套铭文' },
  CLOAK: { en: 'Cloak Engraving', zh: '披风铭文' },
};

const AURA_LABELS: Record<string, { en: string; zh: string }> = {
  AURA_MEDITATION: { en: 'Meditation (+1.8% Mana/s)', zh: '冥想光环 (+1.8%法力/秒)' },
  AURA_CONVICTION_BREAK: { en: 'Conviction (-25% Armor, +45% Magic Dmg)', zh: '审判信念 (-25%护甲/+45%法伤)' },
  AURA_BATTLE_ORDERS: { en: 'Battle Orders (+18% HP/Mana)', zh: '战斗体制 (+18%生命与法力)' },
  AURA_FANATICISM: { en: 'Fanaticism (+22% Haste, +18% Phys Dmg)', zh: '狂热光环 (+22%急速/+18%物伤)' },
  AURA_OAK_SAGE: { en: 'Oak Sage (-12% Dmg Taken)', zh: '橡木智者 (-12%全队承伤)' },
  PROC_LIFE_TAP_CURSE: { en: 'Exile Life Tap (+20% Armor & Heal)', zh: '流亡偷生 (+20%护甲与吸血)' },
};

export const TitanRelicsModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);

  const unlockEngraving = useGameStore((s) => s.unlockEngraving);
  const equipEngraving = useGameStore((s) => s.equipEngraving);
  const unequipEngraving = useGameStore((s) => s.unequipEngraving);
  const transmuteRunes = useGameStore((s) => s.transmuteRunes);
  const craftRuneword = useGameStore((s) => s.craftRuneword);
  const advanceLegendaryStep = useGameStore((s) => s.advanceLegendaryStep);
  const toggleSulfuronVariant = useGameStore((s) => s.toggleSulfuronVariant);

  const [tab, setTab] = useState<RelicsTab>('ENGRAVINGS');
  const [showAll18, setShowAll18] = useState(false);
  const [selectedBaseId, setSelectedBaseId] = useState<string>('');
  const [socketRunes, setSocketRunes] = useState<RuneId[]>([]);
  const [forgeTargetHeroId, setForgeTargetHeroId] = useState<string>('');
  const [legTargetHeroId, setLegTargetHeroId] = useState<string>('');

  const isOpen = activeModal === 'TITAN_RELICS' && Boolean(snapshot);
  const party = snapshot?.party ?? [];
  const relics = snapshot?.titanRelics;

  const activeHero = useMemo(() => {
    if (party.length === 0) return null;
    return party.find((p) => p.id === selectedHeroId) ?? party[0];
  }, [party, selectedHeroId]);

  const effectiveBase = useMemo(() => {
    const bases = relics?.socketedBases ?? [];
    if (bases.length === 0) return null;
    return bases.find((b) => b.id === selectedBaseId) ?? bases[0];
  }, [relics?.socketedBases, selectedBaseId]);

  const matchedRuneword = useMemo(() => {
    if (!effectiveBase || socketRunes.length !== effectiveBase.sockets) return null;
    return matchRuneword(
      effectiveBase.rarity,
      effectiveBase.category,
      effectiveBase.sockets,
      socketRunes,
    );
  }, [effectiveBase, socketRunes]);

  if (!isOpen || !snapshot || !relics || !activeHero) return null;

  const isZh = lang === 'zh';
  const heroContentClass = toContentClassId(activeHero.classId ?? 'DAWNBRINGER');
  const heroEngravings = SOD_ENGRAVINGS.filter((e) => e.classId === heroContentClass);
  const heroEquippedSlots = relics.equippedEngravingsByUnit[activeHero.id] ?? {};
  const unlockedSet = new Set(relics.unlockedEngravingIds);

  const effectiveForgeTargetId =
    party.find((p) => p.id === forgeTargetHeroId)?.id ?? activeHero.id;
  const effectiveLegTargetId =
    party.find((p) => p.id === legTargetHeroId)?.id ?? party[0].id;

  const remainingRunesForInsertion = (runeId: RuneId): number => {
    const owned = relics.runeInventory[runeId] ?? 0;
    const used = socketRunes.filter((r) => r === runeId).length;
    return Math.max(0, owned - used);
  };

  const canAutoFillRecipe = (rw: RunewordDef): { baseId: string } | null => {
    const compatBase = relics.socketedBases.find(
      (b) => b.sockets === rw.exactSockets && rw.allowedBases.includes(b.category),
    );
    if (!compatBase) return null;
    const needed: Partial<Record<RuneId, number>> = {};
    for (const r of rw.runeSequence) {
      needed[r] = (needed[r] ?? 0) + 1;
    }
    for (const [r, count] of Object.entries(needed) as Array<[RuneId, number]>) {
      if ((relics.runeInventory[r] ?? 0) < count) return null;
    }
    return { baseId: compatBase.id };
  };

  const handleForge = () => {
    if (!effectiveBase || !matchedRuneword) return;
    craftRuneword(effectiveBase.id, [...socketRunes], effectiveForgeTargetId);
    setSocketRunes([]);
  };

  return (
    <div
      data-testid="titan-relics-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/72 p-4"
    >
      <div className="mmo-panel rounded-md w-full max-w-[1060px] max-h-[88vh] flex flex-col overflow-hidden border-2 border-[#c89b3c]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#121622] border-b border-[#c89b3c]/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <Gem className="w-5 h-5 text-[#f59e0b]" />
            <div>
              <h2 className="font-display text-base font-bold text-[#f0d078] tracking-wide">
                {isZh
                  ? '泰坦圣物殿堂 · 铭文 · 符文之语 · 传说武器'
                  : 'Titan Relics Sanctum · Engravings · Runewords · Legendaries'}
              </h2>
              <p className="text-[11px] text-[#a59d8b]">
                {isZh
                  ? '跨职能符文铭文重构职业定位 · 暗黑2风孔位符文之语 · 跨副本传说史诗任务链'
                  : 'SoD Cross-Role Engravings · Diablo II Socketed Runewords · Cross-Dungeon Legendary Chains'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-2.5 py-1 rounded bg-[#181d2b] border border-[#c89b3c]/35 text-xs font-mono-nums text-[#ffd166]">
              {snapshot.gold}g
            </div>
            <button
              type="button"
              data-testid="relics-close-btn"
              onClick={() => setActiveModal(null)}
              aria-label="Close Titan Relics"
              className="p-1.5 rounded bg-[#1c2130] hover:bg-[#2a3146] text-[#cfc7b4] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-[#0e121c] border-b border-white/10 shrink-0">
          <button
            type="button"
            data-testid="relics-tab-engravings"
            onClick={() => setTab('ENGRAVINGS')}
            className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'ENGRAVINGS'
                ? 'bg-[#c89b3c] text-[#0c0e14]'
                : 'bg-[#171c29] text-[#d5ccb8] hover:bg-[#22293b]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isZh ? '职业铭文 (18)' : 'SoD Engravings (18)'}</span>
          </button>

          <button
            type="button"
            data-testid="relics-tab-runewords"
            onClick={() => setTab('RUNEWORDS')}
            className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'RUNEWORDS'
                ? 'bg-[#c89b3c] text-[#0c0e14]'
                : 'bg-[#171c29] text-[#d5ccb8] hover:bg-[#22293b]'
            }`}
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>{isZh ? '符文之语锻炉 (12)' : 'Runeword Forge (12)'}</span>
            {snapshot.activeRunewordAuras.activeAuraIds.length > 0 && (
              <span className="px-1.5 rounded bg-[#0c0e14]/40 text-[10px] font-mono-nums">
                {snapshot.activeRunewordAuras.activeAuraIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="relics-tab-legendary"
            onClick={() => setTab('LEGENDARY')}
            className={`px-3 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              tab === 'LEGENDARY'
                ? 'bg-[#ea580c] text-white'
                : 'bg-[#211510] text-[#fdba74] border border-[#f97316]/35 hover:bg-[#2e1c14]'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{isZh ? '传说武器史诗链 (2)' : 'Legendary Chains (2)'}</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ============================================================== */}
          {/* TAB 1: SOD CROSS-ROLE ENGRAVINGS                               */}
          {/* ============================================================== */}
          {tab === 'ENGRAVINGS' && (
            <div className="space-y-4">
              {/* Party Hero Selector */}
              <div className="grid grid-cols-5 gap-2">
                {party.map((hero) => {
                  const isSel = hero.id === activeHero.id;
                  const heroClassId = hero.classId ?? 'DAWNBRINGER';
                  const classDef = CLASSES[heroClassId];
                  const eqCount = Object.values(
                    relics.equippedEngravingsByUnit[hero.id] ?? {},
                  ).filter(Boolean).length;
                  return (
                    <button
                      key={hero.id}
                      type="button"
                      data-testid={`relics-hero-${hero.id}`}
                      onClick={() => selectHero(hero.id)}
                      className={`p-2 rounded border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                        isSel
                          ? 'bg-[#1f2638] border-[#f0d078]'
                          : 'bg-[#121622] border-white/10 hover:border-[#c89b3c]/50'
                      }`}
                    >
                      <img
                        src={getClassIconUrl(heroClassId)}
                        alt={heroClassId}
                        className="w-9 h-9 rounded-full border border-[#c89b3c] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: classDef.color }}
                        >
                          {localizeHeroName(lang, heroClassId, hero.name)}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span
                            className={`text-[9px] font-bold px-1 rounded border ${
                              ROLE_BADGE_STYLE[hero.role] ?? ROLE_BADGE_STYLE.DPS
                            }`}
                          >
                            {hero.role}
                          </span>
                          <span className="text-[10px] font-mono-nums text-[#a59d8b]">
                            {eqCount}/3
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Selected Hero 3 Engraving Slots */}
              <div className="grid grid-cols-3 gap-2.5">
                {(['CHEST', 'HANDS', 'CLOAK'] as const).map((slot) => {
                  const eqId = heroEquippedSlots[slot];
                  const eqDef = eqId ? ENGRAVING_BY_ID[eqId] : null;
                  return (
                    <div
                      key={slot}
                      className="p-2.5 rounded bg-[#121622] border border-[#c89b3c]/40 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider text-[#a59d8b]">
                          {isZh ? SLOT_LABELS[slot].zh : SLOT_LABELS[slot].en}
                        </div>
                        {eqDef ? (
                          <div className="text-xs font-bold text-[#f0d078] truncate mt-0.5">
                            {isZh ? eqDef.zhName : eqDef.name}
                          </div>
                        ) : (
                          <div className="text-xs text-[#6d685d] italic mt-0.5">
                            {isZh ? '空槽位' : 'Empty Slot'}
                          </div>
                        )}
                      </div>
                      {eqDef && (
                        <button
                          type="button"
                          onClick={() => unequipEngraving(activeHero.id, slot)}
                          className="px-2 py-1 rounded bg-[#2a1a1f] hover:bg-[#3f232b] text-[#fca5a5] text-[10px] font-semibold cursor-pointer shrink-0"
                        >
                          {isZh ? '卸下' : 'Remove'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Class Engravings Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {heroEngravings.map((eng) => {
                  const isUnlocked = unlockedSet.has(eng.id);
                  const isEquipped = heroEquippedSlots[eng.slot] === eng.id;
                  return (
                    <div
                      key={eng.id}
                      className={`p-3 rounded border flex flex-col justify-between gap-2.5 ${
                        isEquipped
                          ? 'bg-[#1d251b] border-[#4ade80]'
                          : 'bg-[#141926] border-[#c89b3c]/35'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-display font-bold text-[#f0d078]">
                              {isZh ? eng.zhName : eng.name}
                            </div>
                            <div className="text-[10px] text-[#9b9587]">
                              {isZh ? eng.name : eng.zhName} ·{' '}
                              {isZh ? SLOT_LABELS[eng.slot].zh : SLOT_LABELS[eng.slot].en}
                            </div>
                          </div>
                          {eng.roleOverride && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                                ROLE_BADGE_STYLE[eng.roleOverride]
                              }`}
                            >
                              → {eng.roleOverride}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1 text-[10px] font-mono-nums">
                          {eng.threatMultiplier && (
                            <span className="px-1.5 py-0.5 rounded bg-[#2a1f14] text-[#fcd34d]">
                              Threat ×{eng.threatMultiplier}
                            </span>
                          )}
                          {eng.armorMultiplier && (
                            <span className="px-1.5 py-0.5 rounded bg-[#142538] text-[#93c5fd]">
                              Armor ×{eng.armorMultiplier}
                            </span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-[#1b2030] text-[#b4ab97]">
                            {eng.mechanics.trigger}
                          </span>
                        </div>

                        <p className="text-xs text-[#dfd8c7] leading-relaxed">{eng.description}</p>
                        <p className="text-[10px] text-[#8d8677]">{eng.unlockSource}</p>
                      </div>

                      <div>
                        {isEquipped ? (
                          <button
                            type="button"
                            onClick={() => unequipEngraving(activeHero.id, eng.slot)}
                            className="w-full py-1.5 rounded bg-[#166534] hover:bg-[#15803d] text-white text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isZh ? '已镌刻生效 (点击卸下)' : 'Engraved Active (Remove)'}</span>
                          </button>
                        ) : isUnlocked ? (
                          <button
                            type="button"
                            data-testid={`equip-engraving-${eng.id}`}
                            onClick={() => equipEngraving(activeHero.id, eng.id)}
                            className="w-full py-1.5 rounded bg-[#c89b3c] hover:bg-[#dfb24f] text-[#0c0e14] text-xs font-extrabold cursor-pointer"
                          >
                            {isZh ? '镌刻到该英雄' : 'Engrave on Hero'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid={`unlock-engraving-${eng.id}`}
                            disabled={snapshot.gold < 120}
                            onClick={() => unlockEngraving(eng.id)}
                            className="w-full py-1.5 rounded bg-[#1d2233] hover:bg-[#2a3147] disabled:opacity-45 text-[#f0d078] border border-[#c89b3c]/45 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Lock className="w-3.5 h-3.5" />
                            <span>{isZh ? '研习解锁 (120g)' : 'Unlock Engraving (120g)'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* All 18 Codex Overview */}
              <div className="border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => setShowAll18((v) => !v)}
                  className="text-xs font-bold text-[#f0d078] hover:underline cursor-pointer"
                >
                  {showAll18
                    ? isZh
                      ? '▾ 收起全职业 18 枚铭文图鉴'
                      : '▾ Hide All 18 Class Engravings Codex'
                    : isZh
                    ? '▸ 展开浏览全 6 职业 18 枚跨职能铭文图鉴'
                    : '▸ Browse All 18 Cross-Role Engravings Across 6 Classes'}
                </button>
                {showAll18 && (
                  <div className="mt-2.5 grid grid-cols-1 md:grid-cols-3 gap-2">
                    {SOD_ENGRAVINGS.map((eng) => {
                      const legClass = fromContentClassId(eng.classId);
                      const locClass = localizeClass(lang, legClass);
                      const unlocked = unlockedSet.has(eng.id);
                      return (
                        <div
                          key={eng.id}
                          className="p-2 rounded bg-[#10141f] border border-white/10 text-[11px] flex flex-col justify-between gap-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[#ece6d8] truncate">
                              {isZh ? eng.zhName : eng.name}
                            </span>
                            <span className="text-[10px] text-[#c89b3c] shrink-0">
                              {locClass.className} · {eng.slot}
                            </span>
                          </div>
                          <p className="text-[10px] text-[#a59d8b] line-clamp-2">
                            {eng.description}
                          </p>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className={unlocked ? 'text-[#4ade80]' : 'text-[#8d8677]'}>
                              {unlocked
                                ? isZh
                                  ? '已解锁'
                                  : 'Unlocked'
                                : isZh
                                ? '未解锁 (120g)'
                                : 'Locked (120g)'}
                            </span>
                            {eng.roleOverride && (
                              <span className="text-[#93c5fd] font-bold">
                                → {eng.roleOverride}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: DIABLO II x WARCRAFT RUNEWORD FORGE                     */}
          {/* ============================================================== */}
          {tab === 'RUNEWORDS' && (
            <div className="space-y-4">
              {/* Active Party Runeword Auras Strip */}
              <div className="p-2.5 rounded bg-[#121826] border border-[#38bdf8]/40 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[#7dd3fc] flex items-center gap-1">
                  <Shield className="w-3.5 h-3.5" />
                  {isZh ? '当前小队激活的符文之语光环:' : 'Active Party Runeword Auras:'}
                </span>
                {snapshot.activeRunewordAuras.activeAuraIds.length === 0 ? (
                  <span className="text-xs text-[#8d8677]">
                    {isZh
                      ? '暂无（打造并装备如“眼光/流亡/无限/战争召唤”等符文之语即全队共享光环！）'
                      : 'None yet (Forge & equip Insight, Exile, Infinity, or Call to Arms for party-wide auras!)'}
                  </span>
                ) : (
                  snapshot.activeRunewordAuras.activeAuraIds.map((auraId) => (
                    <span
                      key={auraId}
                      className="px-2 py-0.5 rounded bg-[#0c2d48] border border-[#38bdf8]/50 text-[11px] font-bold text-[#e0f2fe]"
                    >
                      ✦ {AURA_LABELS[auraId] ? (isZh ? AURA_LABELS[auraId].zh : AURA_LABELS[auraId].en) : auraId}
                    </span>
                  ))
                )}
              </div>

              {/* Rune Pouch + Horadric 3-to-1 Transmutation */}
              <div>
                <div className="text-xs font-bold text-[#f0d078] mb-1.5">
                  {isZh
                    ? '符文行囊（点击镶嵌到底材 · 满 3 颗可赫拉迪克升阶）'
                    : 'Rune Pouch (Click to socket into base · 3-to-1 Horadric Transmute)'}
                </div>
                <div className="grid grid-cols-4 md:grid-cols-6 gap-1.5">
                  {RUNE_STONES.map((stone) => {
                    const owned = relics.runeInventory[stone.id] ?? 0;
                    const rem = remainingRunesForInsertion(stone.id);
                    const nextRune = getNextRuneId(stone.id);
                    const tierColor =
                      stone.tier === 'HIGH'
                        ? 'border-[#f59e0b]/70 text-[#fde68a]'
                        : stone.tier === 'MID'
                        ? 'border-[#a855f7]/60 text-[#e9d5ff]'
                        : 'border-[#64748b]/50 text-[#e2e8f0]';

                    return (
                      <div
                        key={stone.id}
                        className={`p-1.5 rounded bg-[#121622] border ${tierColor} flex flex-col justify-between gap-1`}
                      >
                        <button
                          type="button"
                          disabled={
                            !effectiveBase ||
                            rem <= 0 ||
                            socketRunes.length >= effectiveBase.sockets
                          }
                          onClick={() => setSocketRunes((prev) => [...prev, stone.id])}
                          className="text-left disabled:opacity-45 cursor-pointer"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-display font-bold">{stone.id}</span>
                            <span className="text-xs font-mono-nums font-extrabold text-[#f0d078]">
                              ×{owned}
                            </span>
                          </div>
                          <div className="text-[9px] text-[#9b9587] truncate">
                            #{stone.rank} {isZh ? stone.nameZh.split(' ')[0] : stone.tier}
                          </div>
                        </button>
                        {owned >= 3 && nextRune && (
                          <button
                            type="button"
                            onClick={() => transmuteRunes(stone.id)}
                            className="w-full py-0.5 rounded bg-[#2a1f14] hover:bg-[#3e2d1b] text-[#fcd34d] text-[9px] font-bold cursor-pointer"
                          >
                            3→1 {nextRune}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Interactive Runeword Anvil */}
              <div className="p-3 rounded bg-[#131824] border border-[#c89b3c]/50 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  <div className="text-xs font-bold text-[#f0d078]">
                    {isZh ? '1. 选择孔位底材与装备英雄' : '1. Pick Socketed Base & Target Hero'}
                  </div>
                  <select
                    aria-label="Socketed Base"
                    value={effectiveBase?.id ?? ''}
                    onChange={(e) => {
                      setSelectedBaseId(e.target.value);
                      setSocketRunes([]);
                    }}
                    className="w-full px-2.5 py-1.5 rounded bg-[#0d111a] border border-[#c89b3c]/40 text-xs text-[#ece6d8]"
                  >
                    {relics.socketedBases.map((b) => (
                      <option key={b.id} value={b.id}>
                        {isZh ? b.zhName : b.name} [{b.category} · iLvl {b.itemLevel}]
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#a59d8b] shrink-0">
                      {isZh ? '锻成后装备给:' : 'Equip on:'}
                    </span>
                    <select
                      aria-label="Target Hero"
                      value={effectiveForgeTargetId}
                      onChange={(e) => setForgeTargetHeroId(e.target.value)}
                      className="flex-1 px-2 py-1 rounded bg-[#0d111a] border border-white/15 text-xs text-[#ece6d8]"
                    >
                      {party.map((h) => (
                        <option key={h.id} value={h.id}>
                          {localizeHeroName(lang, h.classId, h.name)} ({h.role})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Socket Slots Strip */}
                  {effectiveBase && (
                    <div className="flex items-center gap-2 pt-1">
                      {Array.from({ length: effectiveBase.sockets }).map((_, idx) => {
                        const r = socketRunes[idx];
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              setSocketRunes((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className={`w-14 h-12 rounded border flex flex-col items-center justify-center cursor-pointer ${
                              r
                                ? 'bg-[#2a1f14] border-[#f59e0b] text-[#fde68a]'
                                : 'bg-[#0b0e16] border-dashed border-white/20 text-[#6d685d]'
                            }`}
                          >
                            <span className="text-xs font-display font-bold">
                              {r ?? `#${idx + 1}`}
                            </span>
                            <span className="text-[8px] opacity-75">
                              {r ? (isZh ? '移除' : 'Pop') : isZh ? '空孔' : 'Open'}
                            </span>
                          </button>
                        );
                      })}
                      {socketRunes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setSocketRunes([])}
                          className="p-2 rounded bg-[#26181c] text-[#fca5a5] hover:bg-[#3a2027] cursor-pointer"
                          aria-label="Clear Sockets"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Live Runeword Preview + Forge Button */}
                <div className="flex flex-col justify-between gap-2 p-2.5 rounded bg-[#0d111a] border border-white/10">
                  {matchedRuneword ? (
                    <div className="space-y-1">
                      <div className="text-sm font-display font-bold text-[#c084fc]">
                        ✦ {isZh ? matchedRuneword.zhName : matchedRuneword.name}
                      </div>
                      <div className="text-[11px] font-bold text-[#7dd3fc]">
                        {matchedRuneword.uniqueAuraOrProc.name}
                      </div>
                      <p className="text-[11px] text-[#dfd8c7] leading-snug">
                        {matchedRuneword.uniqueAuraOrProc.effectSummary}
                      </p>
                    </div>
                  ) : (
                    <div className="text-xs text-[#8d8677] leading-relaxed">
                      {isZh
                        ? '按严格顺序镶嵌符文以触发符文之语！也可直接点击下方配方表的【一键填槽】自动填入已拥有的底材与符文。'
                        : 'Insert runes in exact order into a matching base, or click Auto-Fill on any craftable Runeword recipe below.'}
                    </div>
                  )}

                  <button
                    type="button"
                    data-testid="forge-runeword-btn"
                    disabled={!matchedRuneword}
                    onClick={handleForge}
                    className="w-full py-2 rounded bg-[#c89b3c] hover:bg-[#e0b24d] disabled:bg-[#232838] disabled:text-[#6d685d] text-[#0c0e14] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Hammer className="w-4 h-4" />
                    <span>
                      {matchedRuneword
                        ? isZh
                          ? `锻造【${matchedRuneword.zhName}】`
                          : `Forge ${matchedRuneword.name}`
                        : isZh
                        ? '等待匹配符文序列'
                        : 'Awaiting Valid Runeword Sequence'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Complete 12-Runeword Recipe Codex */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {RUNEWORDS.map((rw) => {
                  const autoFill = canAutoFillRecipe(rw);
                  const crafted = relics.craftedRunewordIds.includes(rw.id);
                  return (
                    <div
                      key={rw.id}
                      className={`p-2.5 rounded border flex flex-col justify-between gap-1.5 ${
                        autoFill
                          ? 'bg-[#171e2c] border-[#c89b3c]/60'
                          : 'bg-[#10141f] border-white/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-display font-bold text-[#e9d5ff]">
                            {isZh ? rw.zhName : rw.name}
                            {crafted && (
                              <span className="ml-1.5 text-[10px] text-[#4ade80]">✓</span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#9b9587]">
                            {rw.exactSockets}os {rw.allowedBases.join(' / ')} · Lv{rw.requiredLevel}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {rw.runeSequence.map((r, i) => (
                            <span
                              key={`${rw.id}-${r}-${i}`}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-mono-nums font-bold ${
                                (relics.runeInventory[r] ?? 0) > 0
                                  ? 'bg-[#2a1f14] text-[#fde68a] border border-[#f59e0b]/45'
                                  : 'bg-[#181c28] text-[#7a7467]'
                              }`}
                            >
                              {r}
                            </span>
                          ))}
                        </div>
                      </div>

                      <p className="text-[11px] text-[#cfc7b4] leading-snug">
                        <span className="text-[#7dd3fc] font-semibold">
                          [{rw.uniqueAuraOrProc.name}]
                        </span>{' '}
                        {rw.uniqueAuraOrProc.effectSummary}
                      </p>

                      {autoFill && (
                        <button
                          type="button"
                          data-testid={`autofill-rw-${rw.id}`}
                          onClick={() => {
                            setSelectedBaseId(autoFill.baseId);
                            setSocketRunes([...rw.runeSequence]);
                          }}
                          className="self-end px-2.5 py-1 rounded bg-[#c89b3c]/20 hover:bg-[#c89b3c] text-[#f0d078] hover:text-[#0c0e14] border border-[#c89b3c]/60 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <span>{isZh ? '一键填槽' : 'Auto-Fill Anvil'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: LEGENDARY WEAPON CROSS-DUNGEON EPIC QUEST CHAINS        */}
          {/* ============================================================== */}
          {tab === 'LEGENDARY' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 p-2.5 rounded bg-[#181210] border border-[#f97316]/45">
                <div className="text-xs text-[#fed7aa]">
                  {isZh
                    ? '选择接受橙色传说武器赐福的英雄（铸成后立即装备到主手并激活专属毁灭特效）：'
                    : 'Choose recipient hero for forged iLvl 65 Legendary Weapon (auto-equips MainHand with signature proc):'}
                </div>
                <select
                  aria-label="Legendary Recipient Hero"
                  value={effectiveLegTargetId}
                  onChange={(e) => setLegTargetHeroId(e.target.value)}
                  className="px-2.5 py-1 rounded bg-[#0d111a] border border-[#f97316]/50 text-xs text-[#fde68a]"
                >
                  {party.map((h) => (
                    <option key={h.id} value={h.id}>
                      {localizeHeroName(lang, h.classId, h.name)} ({h.role})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {LEGENDARY_WEAPON_CHAINS.map((chain) => {
                  const prog = relics.legendaryQuests[chain.id];
                  const completedCount = prog
                    ? prog.stepCompleted.filter(Boolean).length
                    : 0;
                  const isSulfuron = chain.id === 'LEG_CHAIN_SULFURON_CATACLYSM';
                  const variant = prog?.sulfuronVariant ?? 'PHYSICAL';

                  return (
                    <div
                      key={chain.id}
                      className="p-4 rounded bg-[#151112] border-2 border-[#ff8000]/75 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[#fb923c]">
                              LEGENDARY · iLvl {chain.finalWeaponStats.itemLevel} ·{' '}
                              {chain.finalWeaponStats.dps} DPS
                            </div>
                            <h3 className="font-display text-base font-bold text-[#ff8000]">
                              {isZh ? chain.zhWeaponName : chain.weaponName}
                            </h3>
                            <div className="text-[11px] text-[#a59d8b]">
                              {isZh ? chain.weaponName : chain.zhWeaponName}
                            </div>
                          </div>
                          <Swords className="w-6 h-6 text-[#ff8000] shrink-0" />
                        </div>

                        {isSulfuron && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleSulfuronVariant('PHYSICAL')}
                              className={`flex-1 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                variant === 'PHYSICAL'
                                  ? 'bg-[#ea580c] text-white'
                                  : 'bg-[#1c1616] text-[#c4b5a5]'
                              }`}
                            >
                              {isZh ? '碎星物理巨锤形态' : 'Obsidian Physical Maul'}
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSulfuronVariant('SPELL')}
                              className={`flex-1 py-1 rounded text-[11px] font-bold cursor-pointer ${
                                variant === 'SPELL'
                                  ? 'bg-[#ea580c] text-white'
                                  : 'bg-[#1c1616] text-[#c4b5a5]'
                              }`}
                            >
                              {isZh ? '焚天法伤权杖形态' : 'Cataclysm Spell Staff'}
                            </button>
                          </div>
                        )}

                        {/* 3-Step Quest Chain */}
                        <div className="space-y-2">
                          {chain.steps.map((step, idx) => {
                            const done = prog?.stepCompleted[idx] ?? false;
                            return (
                              <div
                                key={step.stepIndex}
                                className={`p-2 rounded border text-xs ${
                                  done
                                    ? 'bg-[#152418] border-[#4ade80]/55'
                                    : 'bg-[#11131a] border-white/10'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2 font-bold">
                                  <span className={done ? 'text-[#86efac]' : 'text-[#f0d078]'}>
                                    {done ? '✓ ' : `${step.stepIndex}. `}
                                    {step.title}
                                  </span>
                                  <span className="text-[10px] font-mono-nums text-[#a59d8b]">
                                    {done
                                      ? isZh
                                        ? '已完成'
                                        : 'Done'
                                      : step.requirementType}
                                  </span>
                                </div>
                                <p className="text-[11px] text-[#c7bfb0] mt-1 leading-snug">
                                  {step.details}
                                </p>
                              </div>
                            );
                          })}
                        </div>

                        {/* Signature Legendary Proc */}
                        <div className="p-2.5 rounded bg-[#1f140d] border border-[#f97316]/45 text-[11px]">
                          <div className="font-bold text-[#fb923c]">
                            ★ {chain.finalWeaponStats.legendaryProc.name} (
                            {Math.round(
                              chain.finalWeaponStats.legendaryProc.procChanceOnHit * 100,
                            )}
                            %)
                          </div>
                          <p className="text-[#e7dccb] mt-0.5 leading-snug">
                            {chain.finalWeaponStats.legendaryProc.mechanicsDescription}
                          </p>
                        </div>
                      </div>

                      <div>
                        {prog?.forged ? (
                          <div className="w-full py-2 rounded bg-[#166534] text-white text-xs font-extrabold text-center">
                            ★ {isZh ? '传说武器已铸成并武装小队' : 'Legendary Weapon Forged & Equipped'}
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-testid={`advance-leg-${chain.id}`}
                            onClick={() =>
                              advanceLegendaryStep(chain.id, effectiveLegTargetId)
                            }
                            className="w-full py-2 rounded bg-gradient-to-r from-[#ea580c] to-[#f59e0b] hover:from-[#f97316] hover:to-[#fbbf24] text-[#0c0e14] text-xs font-extrabold cursor-pointer"
                          >
                            {completedCount < 3
                              ? isZh
                                ? `完成阶段 ${completedCount + 1}/3 (${completedCount === 0 ? '180g·15尘' : completedCount === 1 ? '260g·30尘' : '350g·45尘'})`
                                : `Complete Step ${completedCount + 1}/3 (${completedCount === 0 ? '180g · 15 Dust' : completedCount === 1 ? '260g · 30 Dust' : '350g · 45 Dust'})`
                              : isZh
                              ? '⚡ 启动铸魂仪式 · 锻造传说神兵！'
                              : '⚡ Perform Ritual & Forge Legendary Weapon!'}
                          </button>
                        )}
                      </div>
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
};
