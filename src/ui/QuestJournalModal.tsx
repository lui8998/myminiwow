import { Award, CheckCircle2, Coins, ScrollText, Sparkles, X } from 'lucide-react';
import { localizeFaction, localizeRarity, localizeSlot, t } from '../i18n/locale';
import { CAMPAIGN_QUESTS, type QuestDef } from '../sim/data/journey';
import { RARITY_COLORS } from '../sim/lootGenerator';
import type { SimSnapshot } from '../sim/types';
import { useGameStore } from '../store/useGameStore';

export function computeQuestProgress(
  q: QuestDef,
  snapshot: SimSnapshot,
): { current: number; required: number; completed: boolean; canClaim: boolean } {
  const completed = snapshot.completedQuestIds.includes(q.id);
  let current = 0;
  if (q.kind === 'KILL_IN_ZONE' && q.targetZoneId) {
    current = snapshot.killsInZone[q.targetZoneId] ?? 0;
  } else if (q.kind === 'CLEAR_DUNGEON' && q.targetDungeonId) {
    current = snapshot.dungeonClearsById[q.targetDungeonId] ?? 0;
  } else if (q.kind === 'REACH_LEVEL') {
    current = Math.max(1, ...snapshot.party.map((p) => p.level));
  } else if (q.kind === 'EQUIP_UPGRADE') {
    current = snapshot.craftCount ?? 0;
  }
  return {
    current: Math.min(current, q.requiredCount),
    required: q.requiredCount,
    completed,
    canClaim: !completed && current >= q.requiredCount,
  };
}

export function QuestJournalModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const openParchmentQuest = useGameStore((s) => s.openParchmentQuest);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const claimQuest = useGameStore((s) => s.claimQuest);

  if (activeModal !== 'QUESTS' || !snapshot) return null;

  const activeQuest =
    CAMPAIGN_QUESTS.find((q) => !snapshot.completedQuestIds.includes(q.id)) ?? null;
  const completedCount = snapshot.completedQuestIds.length;

  return (
    <div
      data-testid="quest-journal-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#c89b3c]/30 bg-[#0d1018]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <ScrollText className="w-5 h-5 text-[#c89b3c]" />
              {t(lang, 'questJournalTitle')}
              <span className="text-xs font-mono text-[#9b9587] ml-2">
                {completedCount} / {CAMPAIGN_QUESTS.length}
              </span>
            </h2>
            <p className="text-[11px] text-[#9b9587]">{t(lang, 'questJournalSub')}</p>
          </div>
          <button
            onClick={() => setActiveModal(null)}
            className="p-1.5 rounded text-[#9b9587] hover:text-white hover:bg-white/10"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Active Chapter Spotlight */}
          {activeQuest ? (
            (() => {
              const prog = computeQuestProgress(activeQuest, snapshot);
              const pct = Math.min(100, (prog.current / Math.max(1, prog.required)) * 100);
              const fac = localizeFaction(lang, activeQuest.rewardFactionId);
              return (
                <div className="p-4 rounded-lg border-2 border-[#c89b3c]/60 bg-gradient-to-br from-[#1d1810] via-[#141722] to-[#0f131d]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <span className="px-2 py-0.5 rounded bg-[#c89b3c]/20 border border-[#c89b3c]/50 text-[10px] font-bold uppercase tracking-wider text-[#f0d078]">
                      {t(lang, 'activeChapter')} · {t(lang, 'chapterProgress', { n: activeQuest.chapter })}
                    </span>
                    <span className="text-xs text-[#b8b1a3]">
                      {t(lang, 'questGiver')}:{' '}
                      <strong className="text-[#f0d078]">
                        {lang === 'zh' ? activeQuest.giverZh : activeQuest.giverEn}
                      </strong>
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#f7f2e4]">
                    {lang === 'zh' ? activeQuest.titleZh : activeQuest.titleEn}
                  </h3>
                  <p className="text-xs italic text-[#b8b1a3] mt-1 leading-relaxed border-l-2 border-[#c89b3c]/40 pl-3">
                    “{lang === 'zh' ? activeQuest.loreZh : activeQuest.loreEn}”
                  </p>

                  {/* Objective Progress Bar */}
                  <div className="mt-3 p-3 rounded bg-black/35 border border-white/10">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[#e8e3d5]">
                        {lang === 'zh' ? activeQuest.objectiveZh : activeQuest.objectiveEn}
                      </span>
                      <span className="font-mono font-bold text-[#f0d078] tabular-nums">
                        {prog.current} / {prog.required}
                      </span>
                    </div>
                    <div className="h-2.5 rounded bg-black/70 overflow-hidden border border-white/10">
                      <div
                        className={`h-full transition-all ${
                          prog.canClaim
                            ? 'bg-gradient-to-r from-[#22c55e] to-[#4ade80]'
                            : 'bg-gradient-to-r from-[#c89b3c] to-[#f0d078]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  {/* Rewards & Claim */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2 py-1 rounded bg-[#151a26] border border-white/10 text-[#93c5fd] font-mono">
                        +{activeQuest.rewardXp} XP
                      </span>
                      <span className="px-2 py-1 rounded bg-[#151a26] border border-white/10 text-[#ffd166] font-mono flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" />
                        +{activeQuest.rewardGold}
                        {t(lang, 'goldUnit')}
                      </span>
                      <span className="px-2 py-1 rounded bg-[#151a26] border border-white/10 text-[#c084fc] font-mono flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5" />
                        +{activeQuest.rewardDust}
                      </span>
                      <span className="px-2 py-1 rounded bg-[#151a26] border border-white/10 text-[#4ade80] text-[11px]">
                        +{activeQuest.rewardRep} {fac.name}
                      </span>
                      {activeQuest.rewardItem && (
                        <span
                          className="px-2 py-1 rounded bg-[#151a26] border text-[11px] font-bold"
                          style={{
                            borderColor: RARITY_COLORS[activeQuest.rewardItem.rarity],
                            color: RARITY_COLORS[activeQuest.rewardItem.rarity],
                          }}
                        >
                          [{activeQuest.rewardItem.name}] ({localizeRarity(lang, activeQuest.rewardItem.rarity)}{' '}
                          {localizeSlot(lang, activeQuest.rewardItem.slot)})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openParchmentQuest(activeQuest.id)}
                        className="px-3 py-2 rounded font-display font-bold text-xs uppercase tracking-wider border border-[#c89b3c]/60 bg-[#241c12] hover:bg-[#322617] text-[#f0d078] cursor-pointer"
                      >
                        {lang === 'zh' ? '羊皮纸卷轴' : 'Parchment Tome'}
                      </button>
                      <button
                        data-testid="claim-active-quest-btn"
                        disabled={!prog.canClaim}
                        onClick={() => {
                          if (activeQuest.rewardChoices && activeQuest.rewardChoices.length > 0) {
                            openParchmentQuest(activeQuest.id);
                          } else {
                            claimQuest(activeQuest.id);
                          }
                        }}
                        className={`px-4 py-2 rounded font-display font-bold text-xs uppercase tracking-wider border transition-colors ${
                          prog.canClaim
                            ? 'bg-gradient-to-b from-[#22c55e] to-[#15803d] border-[#86efac] text-white hover:brightness-110 cursor-pointer'
                            : 'bg-[#1a1d27] border-white/10 text-[#6e6a62] cursor-not-allowed'
                        }`}
                      >
                        {prog.canClaim ? t(lang, 'claimReward') : t(lang, 'inProgress')}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-4 rounded-lg border border-[#c89b3c]/50 bg-[#1a1710] text-center">
              <Award className="w-8 h-8 text-[#f0d078] mx-auto mb-1" />
              <div className="font-display font-bold text-[#f0d078]">
                {t(lang, 'allQuestsDone')}
              </div>
            </div>
          )}

          {/* Full 12-Chapter Journey Roadmap */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {CAMPAIGN_QUESTS.map((q) => {
              const prog = computeQuestProgress(q, snapshot);
              const isActive = activeQuest?.id === q.id;
              return (
                <div
                  key={q.id}
                  className={`p-3 rounded border transition-colors ${
                    prog.completed
                      ? 'bg-[#111914] border-[#22c55e]/35'
                      : prog.canClaim
                      ? 'bg-[#1e1b10] border-[#4ade80]/70'
                      : isActive
                      ? 'bg-[#181b26] border-[#c89b3c]/60'
                      : 'bg-[#10131c] border-white/10 opacity-85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/50 text-[#c89b3c] shrink-0">
                        {t(lang, 'chapterProgress', { n: q.chapter })}
                      </span>
                      <span className="text-xs font-bold text-[#f4efe1] truncate">
                        {lang === 'zh' ? q.titleZh : q.titleEn}
                      </span>
                    </div>
                    {prog.completed ? (
                      <CheckCircle2 className="w-4 h-4 text-[#4ade80] shrink-0" />
                    ) : prog.canClaim ? (
                      <button
                        onClick={() => claimQuest(q.id)}
                        className="px-2 py-0.5 rounded bg-[#16a34a] text-white text-[10px] font-bold hover:brightness-110 shrink-0"
                      >
                        {t(lang, 'claimReward')}
                      </button>
                    ) : (
                      <span className="text-[10px] font-mono text-[#9b9587] shrink-0 tabular-nums">
                        {prog.current}/{prog.required}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[#9b9587] mt-1">
                    {lang === 'zh' ? q.objectiveZh : q.objectiveEn}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
