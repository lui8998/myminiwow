import React, { useState } from 'react';
import { Crown, Lock, RotateCcw, Sparkles, X } from 'lucide-react';
import { getSkillIconUrl, useGameIconsVersion } from '../art/WarcraftIconGenerator';
import bgArcaneFrost from '../assets/images/talent_bg_arcane_frost_1797895395393.jpg';
import bgCrimsonFury from '../assets/images/talent_bg_crimson_fury_1797895395937.jpg';
import bgHolyBastion from '../assets/images/talent_bg_holy_bastion_1797895394174.jpg';
import { localizeHeroName, localizeSkillName, t, TALENT_BRANCH_ZH, TALENT_ZH } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { SKILLS } from '../sim/data/skills';
import type { DamageSchool, TalentDef } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { HeroMedallionBar } from './HeroMedallionBar';

function pickBranchBackdrop(branchName: string, idx: number): string {
  const b = branchName.toLowerCase();
  if (
    b.includes('holy') ||
    b.includes('protect') ||
    b.includes('discipline') ||
    b.includes('bastion') ||
    b.includes('restor') ||
    b.includes('survival')
  ) {
    return bgHolyBastion;
  }
  if (
    b.includes('arcane') ||
    b.includes('frost') ||
    b.includes('shadow') ||
    b.includes('subtlety') ||
    b.includes('marksman')
  ) {
    return bgArcaneFrost;
  }
  if (
    b.includes('fire') ||
    b.includes('fury') ||
    b.includes('arms') ||
    b.includes('retrib') ||
    b.includes('assassin') ||
    b.includes('combat') ||
    b.includes('beast')
  ) {
    return bgCrimsonFury;
  }
  return [bgHolyBastion, bgArcaneFrost, bgCrimsonFury][idx % 3];
}

function getBranchAccent(branchName: string, idx: number): { ring: string; glow: string; tagBg: string } {
  const bg = pickBranchBackdrop(branchName, idx);
  if (bg === bgHolyBastion) {
    return { ring: '#f5c542', glow: 'rgba(245,197,66,0.42)', tagBg: '#3a2b0d' };
  }
  if (bg === bgArcaneFrost) {
    return { ring: '#38bdf8', glow: 'rgba(56,189,248,0.42)', tagBg: '#0c2740' };
  }
  return { ring: '#f97316', glow: 'rgba(249,115,22,0.45)', tagBg: '#3b1509' };
}

export const TalentTreeModal: React.FC = () => {
  useGameIconsVersion();
  const lang = useGameStore((s) => s.lang);
  const snapshot = useGameStore((s) => s.snapshot);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const allocateTalent = useGameStore((s) => s.allocateTalent);
  const resetTalents = useGameStore((s) => s.resetTalents);
  const queueManualSkill = useGameStore((s) => s.queueManualSkill);

  const [hoveredTalentId, setHoveredTalentId] = useState<string | null>(null);

  if (activeModal !== 'TALENTS' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];
  const classDef = hero.classId ? CLASSES[hero.classId] : CLASSES.VANGUARD;
  const heroName = localizeHeroName(lang, hero.classId, hero.name);

  const hoveredTalent: TalentDef | null =
    classDef.talents.find((tal) => tal.id === hoveredTalentId) ?? classDef.talents[0] ?? null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-3 sm:p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'talentTitle')}
        className="w-full max-w-6xl max-h-[90vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/35 bg-[#10141e]">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-lg font-bold text-[#f0d078] tracking-wide">
              {t(lang, 'talentTitle')}
            </h2>
            <span className="text-xs text-[#a59d8b] hidden sm:inline">
              {lang === 'zh'
                ? '5 层深度专精树 · 点亮金色连线解锁终极奥义大招'
                : '5-Tier Specialization Trees · Unlock Golden Capstone Ultimates'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Talent Trees"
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
            setHoveredTalentId(null);
          }}
          lang={lang}
          showTalentBadge
          rightSlot={
            <div className="flex items-center gap-3 text-xs">
              <div className="px-3 py-1 rounded-full bg-[#241b0c] border border-[#f0c75e]/60 font-mono-nums text-[#ece6d8] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#ffd86b]" />
                <span>{t(lang, 'availablePoints')}</span>
                <strong className="text-[#ffd86b] text-sm">{hero.talentPointsAvailable}</strong>
              </div>
              <button
                type="button"
                onClick={() => resetTalents(hero.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1a1e2b] hover:bg-[#272d40] text-[#cfc7b4] border border-[#c89b3c]/35 rounded-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t(lang, 'resetBtn')}
              </button>
            </div>
          }
        />

        {/* 3-Spec Tree Columns with Generated Atmospheric Art & Golden SVG Arrows */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {classDef.talentBranches.map((branchName, bIdx) => {
            const branchLabel = lang === 'zh' ? (TALENT_BRANCH_ZH[branchName] ?? branchName) : branchName;
            const branchTalents = classDef.talents
              .filter((tal) => tal.branch === branchName)
              .sort((a, b) => a.tier - b.tier);
            const branchSpent = branchTalents.reduce(
              (sum, tal) => sum + (hero.talents[tal.id] ?? 0),
              0,
            );
            const backdropImg = pickBranchBackdrop(branchName, bIdx);
            const accent = getBranchAccent(branchName, bIdx);

            return (
              <div
                key={branchName}
                data-testid={`talent-branch-${bIdx}`}
                className="relative rounded-md border overflow-hidden flex flex-col"
                style={{ borderColor: `${accent.ring}55` }}
              >
                {/* Spec Background Illustration + Deep Scrim */}
                <img
                  src={backdropImg}
                  alt={branchLabel}
                  className="absolute inset-0 w-full h-full object-cover opacity-50 pointer-events-none select-none"
                />
                <div
                  className="absolute inset-0 pointer-events-none"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(11,14,22,0.72) 0%, rgba(11,14,22,0.48) 48%, rgba(8,10,16,0.84) 100%)',
                  }}
                />

                {/* Spec Branch Header */}
                <div className="relative z-10 flex items-center justify-between px-4 py-2.5 border-b border-white/12 bg-black/45">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full"
                      style={{
                        backgroundColor: accent.ring,
                        boxShadow: `0 0 10px ${accent.ring}`,
                      }}
                    />
                    <h3 className="font-display text-sm font-bold text-[#ffe492] tracking-wide">
                      {branchLabel}
                    </h3>
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full font-mono-nums text-[11px] font-bold border"
                    style={{
                      backgroundColor: accent.tagBg,
                      borderColor: `${accent.ring}66`,
                      color: '#fff1c9',
                    }}
                  >
                    {branchSpent} {t(lang, 'ptsUnit')}
                  </span>
                </div>

                {/* 5-Tier Tree Nodes with Golden Arrow Connectors */}
                <div className="relative z-10 flex-1 flex flex-col items-center px-3.5 py-3">
                  {branchTalents.map((talent, tIdx) => {
                    const ranks = hero.talents[talent.id] ?? 0;
                    const reqPts = talent.tier * 2;
                    const prereqMet = !talent.prereqId || (hero.talents[talent.prereqId] ?? 0) >= 1;
                    const unlocked = branchSpent >= reqPts && prereqMet;
                    const maxed = ranks >= talent.maxRanks;
                    const canSpend = unlocked && !maxed && hero.talentPointsAvailable > 0;
                    const isCapstone = talent.tier === 4 || Boolean(talent.capstoneSkillId);

                    const talName = lang === 'zh' ? (TALENT_ZH[talent.id]?.name ?? talent.name) : talent.name;
                    const talDesc =
                      lang === 'zh' ? (TALENT_ZH[talent.id]?.desc ?? talent.description) : talent.description;

                    const linkedSkill = talent.iconSkillId ? SKILLS[talent.iconSkillId] : undefined;
                    const iconSchool: DamageSchool = linkedSkill?.school ?? 'HOLY';
                    const iconUrl = getSkillIconUrl(
                      talent.iconSkillId ?? classDef.skillIds[tIdx % classDef.skillIds.length] ?? 'crusader_strike',
                      iconSchool,
                      linkedSkill?.delivery,
                      isCapstone,
                    );

                    const prevNodeSpent = tIdx > 0 ? (hero.talents[branchTalents[tIdx - 1].id] ?? 0) > 0 : false;
                    const arrowLit = prevNodeSpent && unlocked;

                    return (
                      <React.Fragment key={talent.id}>
                        {/* Golden SVG Unlock Arrow Connector between tiers */}
                        {tIdx > 0 && (
                          <div className="h-5 w-8 flex items-center justify-center shrink-0">
                            <svg viewBox="0 0 24 22" className="w-6 h-5 overflow-visible">
                              <line
                                x1="12"
                                y1="0"
                                x2="12"
                                y2="15"
                                stroke={arrowLit ? '#ffd86b' : '#4b5563'}
                                strokeWidth={arrowLit ? 3 : 2}
                                strokeLinecap="round"
                              />
                              <polygon
                                points="6,13 18,13 12,21"
                                fill={arrowLit ? '#ffd86b' : '#4b5563'}
                              />
                            </svg>
                          </div>
                        )}

                        {/* Talent Node Card */}
                        <button
                          type="button"
                          data-testid={`talent-node-${talent.id}`}
                          onMouseEnter={() => setHoveredTalentId(talent.id)}
                          onFocus={() => setHoveredTalentId(talent.id)}
                          onClick={() => {
                            setHoveredTalentId(talent.id);
                            if (canSpend) {
                              allocateTalent(hero.id, talent.id);
                            }
                          }}
                          className={`group relative w-full text-left rounded-md border px-2.5 py-2 transition-all flex items-center gap-2.5 ${
                            isCapstone
                              ? maxed
                                ? 'bg-gradient-to-r from-[#3a2a0b]/95 to-[#231907]/95 border-[#ffd86b] shadow-[0_0_20px_rgba(255,216,107,0.45)]'
                                : canSpend
                                ? 'bg-gradient-to-r from-[#2c210e]/95 to-[#1b150c]/95 border-[#f5c542] hover:scale-[1.01] cursor-pointer shadow-[0_0_14px_rgba(245,197,66,0.28)]'
                                : 'bg-[#12151f]/90 border-[#c89b3c]/35 opacity-75'
                              : maxed
                              ? 'bg-[#152518]/92 border-[#4ade80]/75 shadow-[0_0_12px_rgba(74,222,128,0.22)]'
                              : canSpend
                              ? 'bg-[#171d2e]/92 border-[#c89b3c]/70 hover:border-[#ffd86b] hover:bg-[#1e263c] cursor-pointer'
                              : unlocked
                              ? 'bg-[#131724]/88 border-white/18'
                              : 'bg-[#0c0f17]/82 border-white/10 opacity-65'
                          }`}
                        >
                          {/* Glowing Painted Warcraft Skill Icon */}
                          <div className="relative shrink-0">
                            <div
                              className={`w-11 h-11 rounded border-2 overflow-hidden ${
                                isCapstone
                                  ? 'border-[#ffd86b]'
                                  : maxed
                                  ? 'border-[#4ade80]'
                                  : unlocked
                                  ? 'border-[#c89b3c]'
                                  : 'border-[#4b5563] grayscale'
                              }`}
                              style={{
                                boxShadow:
                                  ranks > 0 || canSpend ? `0 0 12px ${accent.glow}` : undefined,
                              }}
                            >
                              <img src={iconUrl} alt={talName} className="w-full h-full object-cover" />
                            </div>
                            {!unlocked && (
                              <span className="absolute -top-1 -left-1 w-4 h-4 rounded-full bg-[#0c0f17] border border-white/25 flex items-center justify-center">
                                <Lock className="w-2.5 h-2.5 text-[#9ca3af]" />
                              </span>
                            )}
                            {isCapstone && (
                              <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#f59e0b] border border-[#fef08a] flex items-center justify-center">
                                <Crown className="w-2.5 h-2.5 text-[#140e04]" />
                              </span>
                            )}
                          </div>

                          {/* Compact Title + Tier Tag + Rank */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className={`text-xs font-bold truncate ${
                                  isCapstone
                                    ? 'text-[#ffe492]'
                                    : maxed
                                    ? 'text-[#86efac]'
                                    : 'text-[#f3edde]'
                                }`}
                              >
                                {talName}
                              </span>
                              <span
                                className={`shrink-0 px-1.5 py-0.5 rounded bg-black/70 font-mono-nums text-[10px] font-bold ${
                                  maxed
                                    ? 'text-[#4ade80]'
                                    : ranks > 0
                                    ? 'text-[#ffd86b]'
                                    : 'text-[#9f9888]'
                                }`}
                              >
                                {ranks}/{talent.maxRanks}
                              </span>
                            </div>
                            <p className="text-[10px] text-[#bdb4a0] line-clamp-1 mt-0.5">
                              {talDesc}
                            </p>
                            {isCapstone && (
                              <div className="mt-1 flex items-center justify-between gap-1">
                                <span className="text-[9px] font-bold text-[#ffd86b]">
                                  {lang === 'zh' ? '★ 终极奥义 · 技能核心强化' : '★ Capstone Ultimate'}
                                </span>
                                {ranks > 0 && talent.capstoneSkillId && hero.isMainCharacter && (
                                  <span
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      queueManualSkill(talent.capstoneSkillId!);
                                      setActiveModal(null);
                                    }}
                                    className="px-1.5 py-0.5 rounded bg-[#c89b3c] text-[#0c0e14] text-[9px] font-bold cursor-pointer hover:bg-[#ffe07d]"
                                  >
                                    {lang === 'zh' ? '立即施放' : 'Cast Now'}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </button>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Focused Talent Inspector Strip */}
        {hoveredTalent && (
          <div className="px-5 py-2.5 border-t border-[#c89b3c]/30 bg-[#0d111a] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2 py-0.5 rounded bg-[#231b0e] border border-[#c89b3c]/50 text-[10px] font-bold text-[#ffd86b] shrink-0">
                {lang === 'zh' ? `第 ${hoveredTalent.tier + 1} 层` : `Tier ${hoveredTalent.tier + 1}`}
              </span>
              <span className="font-bold text-[#f7f0df] shrink-0">
                {lang === 'zh'
                  ? (TALENT_ZH[hoveredTalent.id]?.name ?? hoveredTalent.name)
                  : hoveredTalent.name}
              </span>
              <span className="text-[#bfb6a2] truncate">
                {lang === 'zh'
                  ? (TALENT_ZH[hoveredTalent.id]?.desc ?? hoveredTalent.description)
                  : hoveredTalent.description}
              </span>
            </div>
            <div className="text-[11px] text-[#9f9888] shrink-0">
              {hoveredTalent.capstoneSkillId
                ? lang === 'zh'
                  ? `联动核心大招：${localizeSkillName(lang, hoveredTalent.capstoneSkillId, hoveredTalent.name)}`
                  : `Empowers: ${localizeSkillName(lang, hoveredTalent.capstoneSkillId, hoveredTalent.name)}`
                : lang === 'zh'
                ? `${heroName} · 需本系投入 ${hoveredTalent.tier * 2} 点且点亮前置天赋`
                : `Requires ${hoveredTalent.tier * 2} pts in branch & prerequisite`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
