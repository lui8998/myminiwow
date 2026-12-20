import React, { useState } from 'react';
import { Check, Coins, Sparkles, X } from 'lucide-react';
import { getItemIconUrl } from '../art/WarcraftIconGenerator';
import { localizeFaction, localizeRarity, localizeSlot, localizeStat, t } from '../i18n/locale';
import { CAMPAIGN_QUESTS } from '../sim/data/journey';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { PrimaryStats } from '../sim/types';
import { useGameStore } from '../store/useGameStore';
import { computeQuestProgress } from './QuestJournalModal';

export const ParchmentQuestDialog: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const activeParchmentQuestId = useGameStore((s) => s.activeParchmentQuestId);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const claimQuest = useGameStore((s) => s.claimQuest);

  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState(0);

  if (activeModal !== 'PARCHMENT_QUEST' || !snapshot) return null;

  const quest =
    (activeParchmentQuestId
      ? CAMPAIGN_QUESTS.find((q) => q.id === activeParchmentQuestId)
      : null) ??
    CAMPAIGN_QUESTS.find((q) => !snapshot.completedQuestIds.includes(q.id)) ??
    CAMPAIGN_QUESTS[CAMPAIGN_QUESTS.length - 1];

  const prog = computeQuestProgress(quest, snapshot);
  const pct = Math.min(100, (prog.current / Math.max(1, prog.required)) * 100);
  const fac = localizeFaction(lang, quest.rewardFactionId);
  const choices = quest.rewardChoices && quest.rewardChoices.length > 0
    ? quest.rewardChoices
    : quest.rewardItem
    ? [quest.rewardItem]
    : [];

  return (
    <div
      data-testid="parchment-quest-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 pointer-events-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'zh' ? quest.titleZh : quest.titleEn}
        className="relative w-full max-w-xl max-h-[88vh] rounded-md overflow-hidden flex flex-col border-[3px] border-[#6b4622] shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
        style={{
          background:
            'radial-gradient(circle at 22% 18%, #f3e4c7 0%, #e7d1aa 58%, #d4b686 100%)',
          color: '#2b1b0e',
          fontFamily: 'Georgia, "Noto Serif SC", serif',
        }}
      >
        {/* Top Wooden & Brass Scroll Bar */}
        <div className="flex items-center justify-between px-5 py-3 bg-[#362214] border-b-2 border-[#c89b3c] text-[#f5dfa3]">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-xs bg-[#7c1d1d] border border-[#f5dfa3]/50 text-[10px] font-bold tracking-widest uppercase">
              {t(lang, 'parchmentActLabel', { n: quest.actNumber ?? 1 })} ·{' '}
              {t(lang, 'chapterProgress', { n: quest.chapter })}
            </span>
            <span className="text-xs font-semibold">
              {lang === 'zh' ? quest.giverZh : quest.giverEn}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Quest Dialog"
            className="p-1 text-[#d4b686] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Decorative Crimson Wax Seal SVG */}
        <svg
          viewBox="0 0 64 64"
          className="absolute top-12 right-5 w-14 h-14 opacity-90 pointer-events-none select-none"
          aria-hidden="true"
        >
          <circle cx="32" cy="32" r="26" fill="#8b1a1a" stroke="#570d0d" strokeWidth="3" />
          <circle cx="32" cy="32" r="20" fill="none" stroke="#c89b3c" strokeWidth="1.5" strokeDasharray="3 2" />
          <path d="M32 16 L38 28 L32 48 L26 28 Z" fill="#e8c36b" />
        </svg>

        {/* Scroll Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="pr-14">
            <h2 className="text-xl font-bold tracking-tight text-[#2b1507]">
              {lang === 'zh' ? quest.titleZh : quest.titleEn}
            </h2>
            <div className="h-[2px] w-36 bg-[#8b5e2d]/50 mt-1.5" />
          </div>

          {/* Aged Parchment Narrative */}
          <p className="text-sm leading-relaxed text-[#382312] whitespace-pre-line">
            {lang === 'zh' ? quest.loreZh : quest.loreEn}
          </p>

          {/* Objective Progress Box */}
          <div className="p-3 rounded border border-[#8b5e2d]/55 bg-[#dfc69b]/70">
            <div className="flex items-center justify-between text-xs font-bold text-[#2b1507] mb-1">
              <span>{t(lang, 'parchmentObjectives')}</span>
              <span className="font-mono-nums">
                {prog.current} / {prog.required}
              </span>
            </div>
            <div className="text-xs text-[#4a2e16] mb-2">
              • {lang === 'zh' ? quest.objectiveZh : quest.objectiveEn}
            </div>
            <div className="h-2.5 rounded-xs bg-[#5c3d1e]/35 overflow-hidden border border-[#6b4622]/60">
              <div
                className="h-full transition-all"
                style={{
                  width: `${pct}%`,
                  background: prog.canClaim ? '#15803d' : '#9a5a1a',
                }}
              />
            </div>
          </div>

          {/* Standard Currency & Rep Rewards */}
          <div className="flex flex-wrap items-center gap-2 text-xs font-sans font-bold">
            <span className="px-2.5 py-1 rounded bg-[#3b2514] text-[#93c5fd]">
              +{quest.rewardXp} XP
            </span>
            <span className="px-2.5 py-1 rounded bg-[#3b2514] text-[#ffd166] flex items-center gap-1">
              <Coins className="w-3.5 h-3.5" />+{quest.rewardGold}
              {t(lang, 'goldUnit')}
            </span>
            <span className="px-2.5 py-1 rounded bg-[#3b2514] text-[#d8b4fe] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />+{quest.rewardDust}
            </span>
            <span className="px-2.5 py-1 rounded bg-[#3b2514] text-[#86efac]">
              +{quest.rewardRep} {fac.name}
            </span>
          </div>

          {/* Choose 1 of 3 Class Gear Rewards */}
          {choices.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-[#5a2b10]">
                {choices.length > 1 ? t(lang, 'parchmentChooseReward') : t(lang, 'rewards')}
              </div>
              <div className="grid grid-cols-1 gap-2">
                {choices.map((item, idx) => {
                  const isPicked = selectedChoiceIdx === idx;
                  const rColor = RARITY_COLORS[item.rarity];
                  const icon = getItemIconUrl({
                    slot: item.slot,
                    rarity: item.rarity,
                    visualStyle: item.visualStyle,
                    name: item.name,
                  });
                  const statSummary = (Object.entries(item.stats) as Array<[keyof PrimaryStats, number]>)
                    .filter(([, v]) => v > 0)
                    .map(([k, v]) => `+${v} ${localizeStat(lang, k)}`)
                    .join(' · ');

                  return (
                    <button
                      key={`${item.name}-${idx}`}
                      type="button"
                      data-testid={`parchment-reward-${idx}`}
                      onClick={() => setSelectedChoiceIdx(idx)}
                      className={`p-2 rounded border-2 flex items-center gap-3 text-left font-sans cursor-pointer transition-colors ${
                        isPicked
                          ? 'bg-[#2a1d12] text-[#f7efe0] border-[#d99b26]'
                          : 'bg-[#21170f]/90 text-[#d4c4ab] border-[#6b4622]/70 hover:border-[#c89b3c]'
                      }`}
                    >
                      <img src={icon} alt={item.name} className="w-11 h-11 rounded-xs shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate" style={{ color: rColor }}>
                          {item.name}
                        </div>
                        <div className="text-[10px] text-[#cbbca4]">
                          {localizeRarity(lang, item.rarity)} {localizeSlot(lang, item.slot)} · iLvl{' '}
                          {item.itemLevel}
                          {item.weaponDamage ? ` · ${item.weaponDamage} Dmg` : ''}
                        </div>
                        <div className="text-[10px] text-[#86efac] truncate">{statSummary}</div>
                      </div>
                      {isPicked && (
                        <span className="w-6 h-6 rounded-full bg-[#d99b26] text-[#1a1108] flex items-center justify-center shrink-0">
                          <Check className="w-4 h-4" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer Action Buttons */}
        <div className="px-6 py-3.5 bg-[#362214] border-t-2 border-[#c89b3c]/70 flex items-center justify-end gap-3 font-sans">
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            className="px-4 py-1.5 rounded-xs bg-[#21150c] hover:bg-[#2f1e12] text-[#e6d5b8] border border-[#c89b3c]/40 text-xs font-semibold cursor-pointer"
          >
            {t(lang, 'parchmentAcceptClose')}
          </button>
          {prog.canClaim && (
            <button
              type="button"
              data-testid="parchment-claim-btn"
              onClick={() => {
                claimQuest(quest.id, selectedChoiceIdx);
                setSelectedChoiceIdx(0);
              }}
              className="px-5 py-1.5 rounded-xs bg-gradient-to-b from-[#e8bd54] to-[#b57f1f] hover:brightness-110 text-[#1c1106] font-display font-extrabold text-xs uppercase tracking-wider cursor-pointer"
            >
              {t(lang, 'parchmentCompleteQuest')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
