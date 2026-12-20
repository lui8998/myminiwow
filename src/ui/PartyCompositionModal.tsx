import React, { useState } from 'react';
import { Check, Crown, Shield, Sparkles, Users, X } from 'lucide-react';
import { getClassIconUrl } from '../art/WarcraftIconGenerator';
import { localizeClass, localizeHeroName, localizeRole, t } from '../i18n/locale';
import { CLASSES, TAVERN_COMPANIONS } from '../sim/data/classes';
import { useGameStore } from '../store/useGameStore';

export const PartyCompositionModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);
  const swapCompanion = useGameStore((s) => s.swapCompanion);

  const [selectedSlot, setSelectedSlot] = useState<number>(1);

  if (activeModal !== 'PARTY' || !snapshot) return null;

  const activeCompanionIds = new Set(snapshot.activeCompanionIds ?? []);

  return (
    <div
      data-testid="party-tavern-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4 pointer-events-auto"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(lang, 'tavernTitle')}
        className="w-full max-w-5xl max-h-[90vh] mmo-panel rounded-md flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#c89b3c]/35 bg-[#10131e]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#f0d078] flex items-center gap-2">
              <Users className="w-5 h-5 text-[#c89b3c]" />
              {t(lang, 'tavernTitle')}
            </h2>
            <p className="text-[11px] text-[#a59d8b]">{t(lang, 'tavernSub')}</p>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal(null)}
            aria-label="Close Tavern Party Roster"
            className="p-1.5 text-[#a59d8b] hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto mmo-scroll p-5 space-y-4">
          {/* Active 5-Man Warband Slots */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#f0d078]">
                {t(lang, 'activeWarband')} ({snapshot.party.length}/5)
              </h3>
              <span className="text-[11px] text-[#a59d8b]">{t(lang, 'selectSlotPrompt')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
              {snapshot.party.map((hero, idx) => {
                const classId = hero.classId ?? 'VANGUARD';
                const clsDef = CLASSES[classId];
                const clsLoc = localizeClass(lang, classId);
                const iconUrl = getClassIconUrl(classId);
                const isLeader = idx === 0;
                const isSelectedSlot = selectedSlot === idx;
                return (
                  <button
                    key={hero.id}
                    type="button"
                    disabled={isLeader}
                    onClick={() => !isLeader && setSelectedSlot(idx)}
                    className={`p-2.5 rounded border text-left transition-colors ${
                      isLeader
                        ? 'bg-[#1f1a10] border-[#ffd100]/80 cursor-default'
                        : isSelectedSlot
                        ? 'bg-[#1f263b] border-[#38bdf8] shadow-[0_0_12px_rgba(56,189,248,0.35)] cursor-pointer'
                        : 'bg-[#121622] border-[#c89b3c]/30 hover:border-[#f0d078] cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-mono-nums text-[#a59d8b]">
                        #{idx + 1}
                      </span>
                      {isLeader ? (
                        <span className="flex items-center gap-0.5 text-[9px] font-bold text-[#ffd100]">
                          <Crown className="w-3 h-3" /> {t(lang, 'mcBadge')}
                        </span>
                      ) : (
                        <span className="text-[9px] font-semibold text-[#93c5fd]">
                          {localizeRole(lang, hero.role)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <img src={iconUrl} alt={clsLoc.className} className="w-10 h-10 rounded-xs shrink-0" />
                      <div className="min-w-0">
                        <div
                          className="text-xs font-bold truncate"
                          style={{ color: clsDef.color }}
                        >
                          {localizeHeroName(lang, classId, hero.name)}
                        </div>
                        <div className="text-[10px] text-[#b4ab97] truncate">
                          {clsLoc.className} · Lv{hero.level}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Raid Buffs & Cross-Class Combat Combos */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div className="p-3 rounded bg-[#101420] border border-[#c89b3c]/25">
              <div className="text-[11px] font-bold text-[#f0d078] flex items-center gap-1.5 mb-2">
                <Shield className="w-3.5 h-3.5 text-[#38bdf8]" />
                {t(lang, 'activeRaidBuffsTitle')} ({snapshot.activeRaidBuffs.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {snapshot.activeRaidBuffs.map((b) => (
                  <div
                    key={b.id}
                    className="px-2 py-1 rounded bg-[#161c2e] border border-white/10 text-[11px]"
                  >
                    <span
                      className="font-bold"
                      style={{ color: CLASSES[b.classId]?.color ?? '#f0d078' }}
                    >
                      {lang === 'zh' ? b.nameZh : b.nameEn}
                    </span>
                    <span className="text-[#a59d8b] ml-1.5">
                      {lang === 'zh' ? b.effectZh : b.effectEn}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 rounded bg-[#101420] border border-[#c89b3c]/25">
              <div className="text-[11px] font-bold text-[#f0d078] flex items-center gap-1.5 mb-2">
                <Sparkles className="w-3.5 h-3.5 text-[#c084fc]" />
                {t(lang, 'partySynergiesTitle')}
              </div>
              <div className="space-y-1">
                {snapshot.partySynergies.map((syn) => (
                  <div
                    key={syn.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-[11px] border ${
                      syn.active
                        ? 'bg-[#12261c] border-[#22c55e]/45 text-[#dcfce7]'
                        : 'bg-[#141722] border-white/10 text-[#7d776a]'
                    }`}
                  >
                    <div className="truncate">
                      <strong className="mr-1.5">
                        {lang === 'zh' ? syn.nameZh : syn.nameEn}:
                      </strong>
                      <span>{lang === 'zh' ? syn.effectZh : syn.effectEn}</span>
                    </div>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded-xs shrink-0 ${
                        syn.active ? 'bg-[#16a34a] text-white' : 'bg-white/10 text-[#8c8576]'
                      }`}
                    >
                      {syn.active ? t(lang, 'synergyActive') : t(lang, 'synergyInactive')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Goldbrook Tavern Bench (10 Named Companions) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#f0d078] mb-2">
              {t(lang, 'tavernBenchTitle')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {TAVERN_COMPANIONS.map((comp) => {
                const inParty = activeCompanionIds.has(comp.id);
                const clsDef = CLASSES[comp.classId];
                const clsLoc = localizeClass(lang, comp.classId);
                const iconUrl = getClassIconUrl(comp.classId);
                return (
                  <div
                    key={comp.id}
                    className={`p-2.5 rounded border flex items-center justify-between gap-3 ${
                      inParty
                        ? 'bg-[#141c29] border-[#c89b3c]/55'
                        : 'bg-[#10141f] border-white/10 hover:border-[#c89b3c]/45'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img src={iconUrl} alt={comp.nameEn} className="w-11 h-11 rounded-xs shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate" style={{ color: clsDef.color }}>
                            {lang === 'zh' ? comp.nameZh : comp.nameEn}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/40 text-[#cfc7b4]">
                            {clsLoc.className} · {localizeRole(lang, comp.role)}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#f0d078]">
                          {lang === 'zh' ? comp.titleZh : comp.titleEn} ·{' '}
                          {lang === 'zh' ? clsDef.raidBuff.nameZh : clsDef.raidBuff.nameEn}
                        </div>
                        <div className="text-[10px] text-[#9b9587] truncate">
                          {lang === 'zh' ? comp.loreZh : comp.loreEn}
                        </div>
                      </div>
                    </div>

                    {inParty ? (
                      <span className="px-2.5 py-1 rounded bg-[#1d2b22] border border-[#22c55e]/50 text-[10px] font-bold text-[#4ade80] flex items-center gap-1 shrink-0">
                        <Check className="w-3 h-3" />
                        {t(lang, 'inPartyBadge')}
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-testid={`swap-companion-${comp.id}`}
                        onClick={() => swapCompanion(selectedSlot, comp.id)}
                        className="px-2.5 py-1.5 rounded bg-[#c89b3c] hover:bg-[#dfb453] text-[#0c0e14] text-[11px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
                      >
                        {t(lang, 'swapIntoSlot', { n: selectedSlot + 1 })}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
