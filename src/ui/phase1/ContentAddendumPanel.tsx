import React, { useMemo, useState } from 'react';
import { BookOpen, Eye, Flame, Shield, Sparkles } from 'lucide-react';
import { SOD_ENGRAVINGS, type ClassId } from '../../sim/content/engravings';
import { LEGENDARY_WEAPON_CHAINS } from '../../sim/content/legendaryQuests';
import {
  matchRuneword,
  RUNE_STONES,
  RUNEWORDS,
  type BaseItemCategory,
  type RuneId,
} from '../../sim/content/runewords';
import type { WeaponKind } from '../../assets/assetManifest';

export interface ContentAddendumPanelProps {
  lang: 'en' | 'zh';
  onPreviewWeaponIn3D: (weapon: WeaponKind) => void;
}

const CLASSES: Array<'ALL' | ClassId> = [
  'ALL',
  'PALADIN',
  'WARRIOR',
  'PRIEST',
  'MAGE',
  'ROGUE',
  'RANGER',
];

export const ContentAddendumPanel: React.FC<ContentAddendumPanelProps> = ({
  lang,
  onPreviewWeaponIn3D,
}) => {
  const [section, setSection] = useState<'ENGRAVINGS' | 'RUNEWORDS' | 'LEGENDARIES'>('ENGRAVINGS');
  const [classFilter, setClassFilter] = useState<'ALL' | ClassId>('ALL');

  // Interactive Runeword Matcher Tester
  const [testRarity, setTestRarity] = useState<'COMMON' | 'SUPERIOR' | 'EPIC'>('SUPERIOR');
  const [testBase, setTestBase] = useState<BaseItemCategory>('STAFF');
  const [testRunes, setTestRunes] = useState<RuneId[]>(['VEX', 'HEL', 'JAH', 'LO']);

  const filteredEngravings = useMemo(() => {
    if (classFilter === 'ALL') return SOD_ENGRAVINGS;
    return SOD_ENGRAVINGS.filter((e) => e.classId === classFilter);
  }, [classFilter]);

  const matchedRuneword = useMemo(
    () => matchRuneword(testRarity, testBase, testRunes.length, testRunes),
    [testRarity, testBase, testRunes],
  );

  return (
    <div
      data-testid="content-addendum-panel"
      className="h-full flex flex-col bg-[#0b0e16] text-[#ece6d8] overflow-hidden"
    >
      {/* Sub-navigation bar */}
      <div className="shrink-0 border-b border-[#c89b3c]/25 bg-[#101420] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSection('ENGRAVINGS')}
            className={`px-3 py-1.5 rounded-xs text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
              section === 'ENGRAVINGS'
                ? 'bg-[#c89b3c] text-[#0c0e14] border-[#f0d078]'
                : 'bg-[#171c2b] text-[#c7c0b0] border-white/10'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            {lang === 'zh' ? '18 枚 SoD 跨界符文' : '18 SoD Engravings'}
          </button>
          <button
            type="button"
            onClick={() => setSection('RUNEWORDS')}
            className={`px-3 py-1.5 rounded-xs text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
              section === 'RUNEWORDS'
                ? 'bg-[#c89b3c] text-[#0c0e14] border-[#f0d078]'
                : 'bg-[#171c2b] text-[#c7c0b0] border-white/10'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {lang === 'zh' ? '12 组暗黑符文之语' : '12 Runewords'}
          </button>
          <button
            type="button"
            onClick={() => setSection('LEGENDARIES')}
            className={`px-3 py-1.5 rounded-xs text-xs font-semibold border cursor-pointer flex items-center gap-1.5 ${
              section === 'LEGENDARIES'
                ? 'bg-[#c89b3c] text-[#0c0e14] border-[#f0d078]'
                : 'bg-[#171c2b] text-[#c7c0b0] border-white/10'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            {lang === 'zh' ? '2 把传说橙武史诗链' : '2 Legendary Quests'}
          </button>
        </div>

        <div className="text-[11px] font-mono-nums text-[#a59d8b] flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-[#c89b3c]" />
          SPEC_CONTENT_ADDENDUM.md · src/sim/content/* (20Hz / 50ms)
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto mmo-scroll p-4">
        {section === 'ENGRAVINGS' && (
          <div className="max-w-6xl mx-auto space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {CLASSES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setClassFilter(c)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-xs border cursor-pointer ${
                    classFilter === c
                      ? 'bg-[#2a2210] border-[#f0d078] text-[#f0d078]'
                      : 'bg-[#141824] border-white/10 text-[#a59d8b]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredEngravings.map((eng) => (
                <article
                  key={eng.id}
                  className="p-3.5 rounded-xs bg-[#111522] border border-[#c89b3c]/25 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-sm font-bold text-[#f0d078]">
                        {lang === 'zh' ? eng.zhName : eng.name}
                      </div>
                      <div className="text-[11px] font-mono-nums text-[#9f9888]">
                        {eng.classId} · {eng.slot} · ICD {eng.mechanics.icdTicks}t
                      </div>
                    </div>
                    {eng.roleOverride && (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-xs bg-[#2c1a40] border border-[#a855f7] text-[#e9d5ff]">
                        ROLE → {eng.roleOverride}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#d8d0be] leading-relaxed">{eng.description}</p>
                  <div className="text-[10px] text-[#8f8878] border-t border-white/5 pt-1.5">
                    {eng.unlockSource}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'RUNEWORDS' && (
          <div className="max-w-6xl mx-auto space-y-4">
            {/* Live Runeword Matcher Tester */}
            <div className="mmo-panel rounded-xs p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold text-[#f0d078]">
                  {lang === 'zh' ? '底材镶嵌验证器:' : 'Socket Matcher:'}
                </span>
                <select
                  aria-label="Test base item rarity"
                  value={testRarity}
                  onChange={(e) => setTestRarity(e.target.value as 'COMMON' | 'SUPERIOR' | 'EPIC')}
                  className="bg-[#0b0e16] border border-[#c89b3c]/40 px-2 py-1 rounded-xs"
                >
                  <option value="COMMON">COMMON (白装底材)</option>
                  <option value="SUPERIOR">SUPERIOR (无暇灰底材)</option>
                  <option value="EPIC">EPIC (紫装 — 不可触发)</option>
                </select>
                <select
                  aria-label="Test base item category"
                  value={testBase}
                  onChange={(e) => setTestBase(e.target.value as BaseItemCategory)}
                  className="bg-[#0b0e16] border border-[#c89b3c]/40 px-2 py-1 rounded-xs"
                >
                  {(['STAFF', 'SWORD_1H', 'SHIELD', 'CHEST_ARMOR', 'BOW', 'DAGGER', 'AXE_OR_MACE_2H'] as BaseItemCategory[]).map(
                    (b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ),
                  )}
                </select>
                <span className="font-mono-nums text-[#38bdf8]">[{testRunes.join(' + ')}]</span>
              </div>

              <div className="text-xs font-bold">
                {matchedRuneword ? (
                  <span className="text-[#4ade80]">
                    ✓ {lang === 'zh' ? matchedRuneword.zhName : matchedRuneword.name}
                  </span>
                ) : (
                  <span className="text-[#f87171]">
                    ✕ {lang === 'zh' ? '不满足暗黑底材/精确孔数顺序规则' : 'Invalid Base / Rune Order'}
                  </span>
                )}
              </div>
            </div>

            <div className="text-[11px] font-mono-nums text-[#9f9888]">
              {RUNE_STONES.map((r) => `${r.id}(#${r.rank})`).join(' · ')}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {RUNEWORDS.map((rw) => (
                <article
                  key={rw.id}
                  className="p-3.5 rounded-xs bg-[#111522] border border-[#c89b3c]/25 space-y-2 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-display text-sm font-bold text-[#ffd266]">
                        {lang === 'zh' ? rw.zhName : rw.name}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setTestRarity('SUPERIOR');
                          setTestBase(rw.allowedBases[0]!);
                          setTestRunes([...rw.runeSequence]);
                        }}
                        className="px-2 py-0.5 text-[10px] rounded-xs bg-[#1c2233] border border-[#c89b3c]/40 text-[#f0d078] hover:bg-[#2a2210] cursor-pointer shrink-0"
                      >
                        {lang === 'zh' ? '试嵌' : 'Test'}
                      </button>
                    </div>
                    <div className="text-[11px] font-mono-nums text-[#7dd3fc]">
                      {rw.exactSockets} Sockets · {rw.runeSequence.join(' + ')} · Lv.{rw.requiredLevel}
                    </div>
                    <div className="text-[11px] text-[#9f9888]">
                      Bases: {rw.allowedBases.join(', ')}
                    </div>
                    <p className="text-xs text-[#d8d0be] leading-relaxed">
                      <strong className="text-[#fde047]">{rw.uniqueAuraOrProc.name}:</strong>{' '}
                      {rw.uniqueAuraOrProc.effectSummary}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {section === 'LEGENDARIES' && (
          <div className="max-w-5xl mx-auto space-y-4">
            {LEGENDARY_WEAPON_CHAINS.map((chain) => {
              const previewWeaponKind: WeaponKind =
                chain.id === 'LEG_CHAIN_STORMSEEKER'
                  ? 'LEGENDARY_THUNDERBLADE'
                  : 'LEGENDARY_SULFURON_HAMMER';
              return (
                <article
                  key={chain.id}
                  className="mmo-panel rounded-xs p-4 space-y-3 border-[#ff8000]/50"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold text-[#ff8000]">
                        {lang === 'zh' ? chain.zhWeaponName : chain.weaponName}
                      </h3>
                      <div className="text-xs font-mono-nums text-[#a59d8b]">
                        iLvl {chain.finalWeaponStats.itemLevel} · {chain.finalWeaponStats.dps} DPS ·{' '}
                        {chain.finalWeaponStats.swingSpeedSec}s · {chain.eligibleClasses.join(', ')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPreviewWeaponIn3D(previewWeaponKind)}
                      className="px-3 py-1.5 rounded-xs bg-[#ff8000] hover:brightness-110 text-[#0b0e16] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {lang === 'zh' ? '在 3D 骨骼台实时试穿' : 'Preview 3D Weapon Rig'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    {chain.steps.map((st) => (
                      <div
                        key={st.stepIndex}
                        className="p-3 rounded-xs bg-[#0d111c] border border-white/10 space-y-1"
                      >
                        <div className="text-xs font-bold text-[#f0d078]">
                          Step {st.stepIndex} · {st.title}
                        </div>
                        <p className="text-[11px] text-[#c7c0b0] leading-relaxed">{st.details}</p>
                      </div>
                    ))}
                  </div>

                  <div className="p-3 rounded-xs bg-[#1d120a] border border-[#ff8000]/40 text-xs text-[#fde68a]">
                    <strong>{chain.finalWeaponStats.legendaryProc.name}</strong> (
                    {Math.round(chain.finalWeaponStats.legendaryProc.procChanceOnHit * 100)}% Proc · ICD{' '}
                    {chain.finalWeaponStats.legendaryProc.icdTicks}t):{' '}
                    {chain.finalWeaponStats.legendaryProc.mechanicsDescription}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
