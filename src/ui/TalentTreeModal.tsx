import React from 'react';
import { RotateCcw, X } from 'lucide-react';
import { localizeClass, localizeHeroName, t, TALENT_BRANCH_ZH, TALENT_ZH } from '../i18n/locale';
import { CLASSES } from '../sim/data/classes';
import { useGameStore } from '../store/useGameStore';

export const TalentTreeModal: React.FC = () => {
  const lang = useGameStore((s) => s.lang);
  const snapshot = useGameStore((s) => s.snapshot);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const selectedHeroId = useGameStore((s) => s.selectedHeroId);
  const selectHero = useGameStore((s) => s.selectHero);
  const allocateTalent = useGameStore((s) => s.allocateTalent);
  const resetTalents = useGameStore((s) => s.resetTalents);

  if (activeModal !== 'TALENTS' || !snapshot) return null;

  const hero = snapshot.party.find((p) => p.id === selectedHeroId) ?? snapshot.party[0];
  const classDef = hero.classId ? CLASSES[hero.classId] : CLASSES.VANGUARD;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 pointer-events-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'talentTitle')}
        className="w-full max-w-4xl max-h-[86vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] tracking-wide">
              {t(lang, 'talentTitle')}
            </h2>
            <p className="text-xs text-[#a59d8b]">{t(lang, 'talentSub')}</p>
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

        {/* Hero Tabs + Points Available */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-2.5 border-b border-[#c89b3c]/20 bg-[#12151f]">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {snapshot.party.map((p) => {
              const loc = localizeClass(lang, p.classId ?? 'VANGUARD');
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
                  {localizeHeroName(lang, p.classId, p.name)} · {loc.className}
                  {p.talentPointsAvailable > 0 ? ` (+${p.talentPointsAvailable})` : ''}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono-nums text-[#ece6d8]">
              {t(lang, 'availablePoints')}{' '}
              <strong className="text-[#f0d078]">{hero.talentPointsAvailable}</strong>
            </span>
            <button
              type="button"
              onClick={() => resetTalents(hero.id)}
              className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-[#1a1e2b] hover:bg-[#272d40] text-[#cfc7b4] border border-[#c89b3c]/30 rounded-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t(lang, 'resetBtn')}
            </button>
          </div>
        </div>

        {/* 3-Branch Grid */}
        <div className="flex-1 overflow-y-auto mmo-scroll p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
          {classDef.talentBranches.map((branchName) => {
            const branchLabel = lang === 'zh' ? (TALENT_BRANCH_ZH[branchName] ?? branchName) : branchName;
            const branchTalents = classDef.talents
              .filter((tal) => tal.branch === branchName)
              .sort((a, b) => a.tier - b.tier);
            const branchSpent = branchTalents.reduce(
              (sum, tal) => sum + (hero.talents[tal.id] ?? 0),
              0,
            );

            return (
              <div
                key={branchName}
                className="p-3.5 rounded bg-[#12151f] border border-[#c89b3c]/25 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="font-display text-sm font-bold text-[#f0d078]">{branchLabel}</h3>
                  <span className="font-mono-nums text-xs text-[#a59d8b]">
                    {branchSpent} {t(lang, 'ptsUnit')}
                  </span>
                </div>

                <div className="space-y-2.5 flex-1">
                  {branchTalents.map((talent) => {
                    const ranks = hero.talents[talent.id] ?? 0;
                    const reqPts = talent.tier === 0 ? 0 : talent.tier === 1 ? 2 : 4;
                    const unlocked = branchSpent >= reqPts;
                    const maxed = ranks >= talent.maxRanks;
                    const canSpend = unlocked && !maxed && hero.talentPointsAvailable > 0;
                    const talName = lang === 'zh' ? (TALENT_ZH[talent.id]?.name ?? talent.name) : talent.name;
                    const talDesc =
                      lang === 'zh' ? (TALENT_ZH[talent.id]?.desc ?? talent.description) : talent.description;

                    return (
                      <button
                        key={talent.id}
                        type="button"
                        disabled={!canSpend}
                        onClick={() => allocateTalent(hero.id, talent.id)}
                        className={`w-full text-left p-3 rounded border transition-colors ${
                          maxed
                            ? 'bg-[#1c2319] border-[#4ade80]/55'
                            : canSpend
                            ? 'bg-[#171c2b] border-[#c89b3c]/55 hover:bg-[#1f263b] cursor-pointer'
                            : unlocked
                            ? 'bg-[#141722] border-white/15 opacity-80'
                            : 'bg-[#0f1119] border-white/8 opacity-50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-bold text-[#ece6d8]">{talName}</span>
                          <span
                            className={`font-mono-nums text-xs font-semibold ${
                              maxed
                                ? 'text-[#4ade80]'
                                : ranks > 0
                                ? 'text-[#f0d078]'
                                : 'text-[#9f9888]'
                            }`}
                          >
                            {ranks}/{talent.maxRanks}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-[#b4ab97]">{talDesc}</p>
                        {!unlocked && (
                          <div className="mt-1.5 text-[10px] text-[#f87171]">
                            {t(lang, 'requiresBranch', { n: reqPts, branch: branchLabel })}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
