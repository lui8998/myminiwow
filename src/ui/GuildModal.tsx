import {
  Award,
  Check,
  Clock,
  Coins,
  Compass,
  Crown,
  Edit3,
  Gift,
  Pickaxe,
  RefreshCw,
  Shield,
  Sparkles,
  Sprout,
  TrendingUp,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import {
  localizeFaction,
  localizeGatheringMission,
  localizeGuildPerk,
  localizeRarity,
  localizeSpecialty,
  t,
} from '../i18n/locale';
import {
  computeGuildBonuses,
  computeMissionDurationTicks,
  computeMissionRewards,
  GATHERING_MISSION_BY_ID,
  GATHERING_MISSIONS,
  getPerkUpgradeGoldCost,
  GUILD_DONATE_GOLD_COST,
  GUILD_DONATE_XP_GAIN,
  GUILD_MEMBER_BY_ID,
  GUILD_MEMBERS,
  GUILD_PERKS,
  MAX_GUILD_LEVEL,
  memberMatchesMission,
  type GuildPerkDef,
} from '../sim/data/guild';
import { useGameStore } from '../store/useGameStore';

type GuildTab = 'PERKS' | 'MISSIONS' | 'ROSTER';

function renderPerkIcon(iconKey: GuildPerkDef['iconKey']) {
  switch (iconKey) {
    case 'XP':
      return <TrendingUp className="w-4 h-4 text-[#38bdf8]" />;
    case 'GOLD':
      return <Coins className="w-4 h-4 text-[#ffd166]" />;
    case 'BANNER':
      return <Shield className="w-4 h-4 text-[#f87171]" />;
    case 'DUST':
      return <Sparkles className="w-4 h-4 text-[#c084fc]" />;
    case 'REP':
      return <Award className="w-4 h-4 text-[#4ade80]" />;
    case 'HARVEST':
      return <Sprout className="w-4 h-4 text-[#fbbf24]" />;
  }
}

export function GuildModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const snapshot = useGameStore((s) => s.snapshot);
  const lang = useGameStore((s) => s.lang);

  const renameGuild = useGameStore((s) => s.renameGuild);
  const donateGuildGold = useGameStore((s) => s.donateGuildGold);
  const upgradeGuildPerk = useGameStore((s) => s.upgradeGuildPerk);
  const recruitGuildMember = useGameStore((s) => s.recruitGuildMember);
  const startGatheringMission = useGameStore((s) => s.startGatheringMission);
  const claimGatheringMission = useGameStore((s) => s.claimGatheringMission);
  const cancelGatheringMission = useGameStore((s) => s.cancelGatheringMission);
  const toggleMissionAutoRepeat = useGameStore((s) => s.toggleMissionAutoRepeat);

  const [tab, setTab] = useState<GuildTab>('PERKS');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [selectedMemberByMission, setSelectedMemberByMission] = useState<Record<string, string>>({});
  const [autoRepeatByMission, setAutoRepeatByMission] = useState<Record<string, boolean>>({});

  if (activeModal !== 'GUILD' || !snapshot) return null;

  const guild = snapshot.guild;
  const bonuses = computeGuildBonuses(guild);
  const avgPartyLevel = Math.max(
    1,
    Math.round(snapshot.party.reduce((s, p) => s + p.level, 0) / Math.max(1, snapshot.party.length)),
  );

  const busyMemberIds = new Set(guild.activeMissions.map((am) => am.memberId));
  const idleRecruitedMembers = guild.members.filter((m) => m.recruited && !busyMemberIds.has(m.id));
  const recruitedCount = guild.members.filter((m) => m.recruited).length;
  const readyMissionsCount = guild.activeMissions.filter((am) => am.completed).length;
  const xpPct =
    guild.level >= MAX_GUILD_LEVEL
      ? 100
      : Math.min(100, (guild.xp / Math.max(1, guild.xpToNext)) * 100);
  const canDonate = snapshot.gold >= GUILD_DONATE_GOLD_COST && guild.level < MAX_GUILD_LEVEL;

  const unlockedPerks = GUILD_PERKS.filter((p) => (guild.perks[p.id] ?? 0) > 0);

  const getChosenMemberId = (missionId: string): string => {
    const chosen = selectedMemberByMission[missionId];
    if (chosen && idleRecruitedMembers.some((m) => m.id === chosen)) {
      return chosen;
    }
    const mDef = GATHERING_MISSION_BY_ID[missionId];
    if (mDef) {
      const matched = idleRecruitedMembers.find((ms) => {
        const def = GUILD_MEMBER_BY_ID[ms.id];
        return def && memberMatchesMission(def, mDef);
      });
      if (matched) return matched.id;
    }
    return idleRecruitedMembers[0]?.id ?? '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'guildTitle')}
      data-testid="guild-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="mmo-panel w-full max-w-5xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header & Guild Banner */}
        <div className="px-5 py-3 border-b border-[#c89b3c]/30 bg-[#0d1018] space-y-2.5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <Crown className="w-5 h-5 text-[#f0d078] shrink-0" />
                {editingName ? (
                  <form
                    className="flex items-center gap-1.5"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (draftName.trim()) {
                        renameGuild(draftName.trim());
                      }
                      setEditingName(false);
                    }}
                  >
                    <input
                      type="text"
                      maxLength={28}
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder={t(lang, 'guildRenamePlaceholder')}
                      data-testid="guild-rename-input"
                      className="px-2 py-0.5 rounded bg-[#161b28] border border-[#c89b3c] text-sm font-display font-bold text-[#f0d078] focus:outline-none w-52"
                    />
                    <button
                      type="submit"
                      data-testid="guild-rename-save-btn"
                      className="px-2 py-0.5 rounded bg-[#c89b3c] text-[#0c0e14] text-xs font-bold cursor-pointer"
                    >
                      {t(lang, 'guildSaveName')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingName(false)}
                      className="px-2 py-0.5 rounded bg-[#1b2030] text-[#9b9587] text-xs cursor-pointer"
                    >
                      {t(lang, 'cancel')}
                    </button>
                  </form>
                ) : (
                  <>
                    <h2 className="font-display text-lg font-bold text-[#f0d078] truncate">
                      &lt;{guild.name}&gt;
                    </h2>
                    <button
                      type="button"
                      data-testid="guild-rename-btn"
                      onClick={() => {
                        setDraftName(guild.name);
                        setEditingName(true);
                      }}
                      className="px-1.5 py-0.5 rounded bg-[#171c2b] border border-white/10 text-[10px] text-[#b4ab97] hover:text-[#f0d078] flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      {t(lang, 'guildEditName')}
                    </button>
                  </>
                )}

                <span
                  data-testid="guild-level-badge"
                  className="px-2 py-0.5 rounded bg-[#2a2216] border border-[#c89b3c]/60 text-[11px] font-bold text-[#f0d078] font-mono-nums"
                >
                  {t(lang, 'guildLevel', { lv: guild.level })}
                </span>

                <span
                  data-testid="guild-perk-points-badge"
                  className="px-2 py-0.5 rounded bg-[#162738] border border-[#38bdf8]/50 text-[11px] font-bold text-[#bae6fd] font-mono-nums"
                >
                  {t(lang, 'guildPerkPoints')}: {guild.perkPointsAvailable}
                </span>
              </div>
              <p className="text-[11px] text-[#9b9587] mt-0.5">{t(lang, 'guildSub')}</p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-mono text-[#ffd166] flex items-center gap-1 tabular-nums">
                <Coins className="w-3.5 h-3.5" />
                {snapshot.gold}
                {t(lang, 'goldUnit')}
              </span>
              <span className="text-xs font-mono text-[#c084fc] flex items-center gap-1 tabular-nums">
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

          {/* Guild XP Progress Bar + Treasury Donate Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2.5 flex-1 min-w-[240px]">
              <span className="text-[11px] font-semibold text-[#c89b3c] whitespace-nowrap">
                {t(lang, 'guildXpLabel')}
              </span>
              <div className="flex-1 h-2.5 rounded-full bg-[#161a26] border border-white/10 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#b45309] via-[#d97706] to-[#facc15] transition-all duration-300"
                  style={{ width: `${xpPct.toFixed(1)}%` }}
                />
              </div>
              <span className="text-[11px] font-mono-nums text-[#e6decb] whitespace-nowrap">
                {guild.level >= MAX_GUILD_LEVEL ? 'MAX' : `${guild.xp} / ${guild.xpToNext}`}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#9b9587] font-mono-nums hidden sm:inline">
                {t(lang, 'guildTotalMissions', { n: guild.totalMissionsCompleted })}
              </span>
              <button
                type="button"
                data-testid="guild-donate-btn"
                disabled={!canDonate}
                onClick={() => donateGuildGold()}
                className={`px-3 py-1 rounded text-[11px] font-bold border transition-colors ${
                  canDonate
                    ? 'bg-[#2a2216] border-[#c89b3c] text-[#f0d078] hover:brightness-115 cursor-pointer'
                    : 'bg-[#161922] border-white/10 text-[#6e6a62] cursor-not-allowed'
                }`}
              >
                {t(lang, 'guildDonateBtn', {
                  gold: GUILD_DONATE_GOLD_COST,
                  xp: GUILD_DONATE_XP_GAIN,
                })}
              </button>
            </div>
          </div>
        </div>

        {/* Tab Bar */}
        <div
          role="tablist"
          aria-label="Guild Hall Sections"
          className="flex items-center gap-2 px-5 py-2.5 border-b border-white/10 bg-[#111520]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'PERKS'}
            data-testid="guild-tab-perks"
            onClick={() => setTab('PERKS')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
              tab === 'PERKS'
                ? 'bg-[#2a2216] border-[#f0d078] text-[#f0d078]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            {t(lang, 'guildTabPerks')}
            {guild.perkPointsAvailable > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded bg-[#c89b3c] text-[#0c0e14] text-[10px] font-mono-nums">
                +{guild.perkPointsAvailable}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'MISSIONS'}
            data-testid="guild-tab-missions"
            onClick={() => setTab('MISSIONS')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
              tab === 'MISSIONS'
                ? 'bg-[#142820] border-[#4ade80] text-[#86efac]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <Pickaxe className="w-3.5 h-3.5" />
            {t(lang, 'guildTabMissions')}
            {readyMissionsCount > 0 ? (
              <span className="ml-1 px-1.5 py-0.2 rounded bg-[#16a34a] text-white text-[10px] font-mono-nums">
                {readyMissionsCount}!
              </span>
            ) : (
              guild.activeMissions.length > 0 && (
                <span className="ml-1 text-[10px] font-mono-nums text-[#86efac]">
                  ({guild.activeMissions.length})
                </span>
              )
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ROSTER'}
            data-testid="guild-tab-roster"
            onClick={() => setTab('ROSTER')}
            className={`px-3.5 py-1.5 rounded text-xs font-bold flex items-center gap-1.5 border transition-colors cursor-pointer ${
              tab === 'ROSTER'
                ? 'bg-[#1c1a30] border-[#a78bfa] text-[#ddd6fe]'
                : 'bg-[#161a26] border-white/10 text-[#9b9587] hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            {t(lang, 'guildTabRoster')} ({recruitedCount}/{GUILD_MEMBERS.length})
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {/* TAB 1: GUILD PERKS */}
          {tab === 'PERKS' && (
            <div className="space-y-3">
              {/* Active Passive Global Buffs Banner */}
              <div
                data-testid="guild-active-buffs-strip"
                className="p-2.5 rounded border border-[#c89b3c]/35 bg-[#111522]"
              >
                <div className="text-xs font-bold text-[#f0d078] mb-1.5">
                  {t(lang, 'guildActiveBuffs')}
                </div>
                {unlockedPerks.length === 0 ? (
                  <div className="text-xs text-[#9b9587]">{t(lang, 'guildNoActiveBuffs')}</div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {unlockedPerks.map((perk) => {
                      const rank = guild.perks[perk.id] ?? 0;
                      const loc = localizeGuildPerk(lang, perk.id);
                      return (
                        <span
                          key={perk.id}
                          className="px-2 py-0.5 rounded bg-[#221d14] border border-[#c89b3c]/60 text-xs text-[#fde68a] font-semibold flex items-center gap-1.5"
                        >
                          {renderPerkIcon(perk.iconKey)}
                          <span>{loc.name}:</span>
                          <span className="font-mono-nums text-white">{loc.shortBonus(rank)}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 6 Guild Perk Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {GUILD_PERKS.map((perk) => {
                  const rank = guild.perks[perk.id] ?? 0;
                  const isMaxed = rank >= perk.maxRank;
                  const goldCost = getPerkUpgradeGoldCost(perk, rank);
                  const loc = localizeGuildPerk(lang, perk.id);
                  const canUpgrade =
                    !isMaxed &&
                    guild.perkPointsAvailable > 0 &&
                    guild.level >= perk.requiredGuildLevel &&
                    snapshot.gold >= goldCost;

                  return (
                    <div
                      key={perk.id}
                      data-testid={`perk-card-${perk.id}`}
                      className={`p-3 rounded-lg border flex flex-col justify-between gap-2 ${
                        rank > 0
                          ? 'bg-[#161a28] border-[#c89b3c]/55'
                          : 'bg-[#121622] border-white/10'
                      }`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div className="p-1.5 rounded bg-[#0d1018] border border-white/10">
                              {renderPerkIcon(perk.iconKey)}
                            </div>
                            <div>
                              <div className="font-display text-sm font-bold text-[#f0d078]">
                                {loc.name}
                              </div>
                              <div
                                data-testid={`perk-rank-${perk.id}`}
                                className="text-[11px] font-mono-nums text-[#a59d8b]"
                              >
                                {t(lang, 'guildPerkRank', { cur: rank, max: perk.maxRank })}
                              </div>
                            </div>
                          </div>

                          {/* Visual Rank Pips */}
                          <div className="flex items-center gap-1 pt-1" aria-hidden="true">
                            {Array.from({ length: perk.maxRank }).map((_, idx) => (
                              <span
                                key={idx}
                                className={`w-2.5 h-2.5 rounded-xs border ${
                                  idx < rank
                                    ? 'bg-[#f0d078] border-[#fef08a]'
                                    : 'bg-[#0c0e15] border-white/15'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <p className="text-xs text-[#c7c0b0]">{loc.desc}</p>

                        <div className="flex items-center justify-between text-[11px] bg-black/30 rounded px-2.5 py-1 border border-white/5">
                          <span className="text-[#9b9587]">
                            {t(lang, 'guildPerkCurrent')}:{' '}
                            <strong className="text-[#4ade80] font-mono-nums">
                              {rank > 0 ? loc.shortBonus(rank) : '0%'}
                            </strong>
                          </span>
                          {!isMaxed && (
                            <span className="text-[#9b9587]">
                              {t(lang, 'guildPerkNext')}:{' '}
                              <strong className="text-[#fde68a] font-mono-nums">
                                {loc.shortBonus(rank + 1)}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        data-testid={`upgrade-perk-${perk.id}`}
                        disabled={!canUpgrade}
                        onClick={() => upgradeGuildPerk(perk.id)}
                        className={`w-full py-1.5 rounded text-xs font-bold border transition-colors ${
                          isMaxed
                            ? 'bg-[#12261a] border-[#4ade80]/50 text-[#4ade80] cursor-default'
                            : canUpgrade
                            ? 'bg-gradient-to-b from-[#d97706] to-[#92400e] border-[#fde68a] text-white hover:brightness-110 cursor-pointer'
                            : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                        }`}
                      >
                        {isMaxed
                          ? t(lang, 'guildPerkMaxed')
                          : goldCost === 0
                          ? t(lang, 'guildPerkUnlock')
                          : t(lang, 'guildPerkUpgrade', { gold: goldCost })}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: GATHERING MISSIONS */}
          {tab === 'MISSIONS' && (
            <div className="space-y-5">
              {/* Active Expeditions Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-[#86efac] flex items-center gap-1.5">
                    <Compass className="w-4 h-4" />
                    {t(lang, 'guildActiveExpeditions')} ({guild.activeMissions.length}/
                    {recruitedCount})
                  </h3>
                </div>

                {guild.activeMissions.length === 0 ? (
                  <div className="p-3.5 rounded border border-white/10 bg-[#101420] text-xs text-[#9b9587]">
                    {t(lang, 'guildNoActiveExpeditions')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {guild.activeMissions.map((am) => {
                      const mDef = GATHERING_MISSION_BY_ID[am.missionId];
                      const memDef = GUILD_MEMBER_BY_ID[am.memberId];
                      const mLoc = localizeGatheringMission(lang, am.missionId);
                      const pct = am.completed
                        ? 100
                        : Math.min(
                            100,
                            Math.max(
                              0,
                              ((am.totalTicks - am.remainingTicks) / Math.max(1, am.totalTicks)) *
                                100,
                            ),
                          );
                      const secLeft = (am.remainingTicks / 10).toFixed(1);

                      return (
                        <div
                          key={am.id}
                          data-testid={`active-mission-${am.missionId}`}
                          className={`p-3 rounded-lg border space-y-2 ${
                            am.completed
                              ? 'bg-[#12261c] border-[#4ade80]'
                              : 'bg-[#131826] border-[#38bdf8]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#f0d078] truncate">
                                {mLoc.name}
                              </div>
                              <div className="text-[11px] text-[#c7c0b0] flex items-center gap-1.5 mt-0.5">
                                <span
                                  className="w-2 h-2 rounded-full inline-block shrink-0"
                                  style={{ backgroundColor: memDef?.accentHex ?? '#f0d078' }}
                                />
                                <span className="truncate">
                                  {memDef
                                    ? lang === 'zh'
                                      ? memDef.nameZh
                                      : memDef.nameEn
                                    : am.memberId}
                                </span>
                                {mDef && memDef && memberMatchesMission(memDef, mDef) && (
                                  <span className="px-1.5 py-0.2 rounded bg-[#2a2216] text-[#fde68a] text-[10px] font-semibold">
                                    ★ +{memDef.specialtyBonusPct}%
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              {am.completed ? (
                                <span className="text-[11px] font-bold text-[#4ade80]">
                                  {t(lang, 'guildReadyToClaim')}
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono-nums text-[#bae6fd] flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  {secLeft}s
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="h-2 rounded-full bg-black/60 overflow-hidden border border-white/10">
                            <div
                              className={`h-full transition-all duration-200 ${
                                am.completed
                                  ? 'bg-[#4ade80]'
                                  : 'bg-gradient-to-r from-[#0284c7] to-[#38bdf8]'
                              }`}
                              style={{ width: `${pct.toFixed(1)}%` }}
                            />
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <button
                              type="button"
                              data-testid={`toggle-repeat-${am.id}`}
                              onClick={() => toggleMissionAutoRepeat(am.id)}
                              className={`px-2 py-1 rounded text-[10px] font-semibold border flex items-center gap-1 cursor-pointer ${
                                am.autoRepeat
                                  ? 'bg-[#162738] border-[#38bdf8] text-[#bae6fd]'
                                  : 'bg-[#181c28] border-white/15 text-[#9b9587]'
                              }`}
                            >
                              <RefreshCw className="w-3 h-3" />
                              {t(lang, 'guildAutoRepeat')}: {am.autoRepeat ? 'ON' : 'OFF'}
                            </button>

                            <div className="flex items-center gap-1.5">
                              {am.completed ? (
                                <button
                                  type="button"
                                  data-testid={`claim-mission-${am.id}`}
                                  onClick={() => claimGatheringMission(am.id)}
                                  className="px-3 py-1 rounded bg-[#16a34a] hover:bg-[#22c55e] text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Gift className="w-3.5 h-3.5" />
                                  {t(lang, 'guildClaimSpoils')}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-testid={`cancel-mission-${am.id}`}
                                  onClick={() => cancelGatheringMission(am.id)}
                                  className="px-2.5 py-1 rounded bg-[#1c202e] hover:bg-[#2a1a1d] border border-white/10 text-[10px] text-[#fca5a5] cursor-pointer"
                                >
                                  {t(lang, 'guildRecall')}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Available Missions Board */}
              <div className="space-y-2">
                <h3 className="font-display text-sm font-bold text-[#f0d078] flex items-center gap-1.5">
                  <Pickaxe className="w-4 h-4 text-[#c89b3c]" />
                  {t(lang, 'guildAvailableMissions')}
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {GATHERING_MISSIONS.map((mission) => {
                    const mLoc = localizeGatheringMission(lang, mission.id);
                    const locked = guild.level < mission.requiredGuildLevel;
                    const chosenMemberId = getChosenMemberId(mission.id);
                    const chosenMemberState =
                      guild.members.find((m) => m.id === chosenMemberId) ?? guild.members[0];
                    const chosenMemberDef =
                      GUILD_MEMBER_BY_ID[chosenMemberState.id] ?? GUILD_MEMBERS[0];

                    const previewTicks = computeMissionDurationTicks(
                      mission,
                      chosenMemberState,
                      bonuses,
                    );
                    const previewReward = computeMissionRewards(
                      mission,
                      chosenMemberDef,
                      chosenMemberState,
                      bonuses,
                      avgPartyLevel,
                    );
                    const autoRepeat = autoRepeatByMission[mission.id] ?? true;
                    const canDispatch = !locked && idleRecruitedMembers.length > 0 && Boolean(chosenMemberId);

                    return (
                      <div
                        key={mission.id}
                        data-testid={`mission-card-${mission.id}`}
                        className={`p-3.5 rounded-lg border flex flex-col justify-between gap-2.5 ${
                          locked
                            ? 'bg-[#0f121a] border-white/5 opacity-70'
                            : 'bg-[#131724] border-white/12'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-display text-sm font-bold text-[#f0d078]">
                                {mLoc.name}
                              </div>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="px-1.5 py-0.2 rounded bg-[#1d2335] border border-white/10 text-[10px] font-semibold text-[#bae6fd]">
                                  {localizeSpecialty(lang, mission.specialty)}
                                </span>
                                <span className="text-[10px] font-mono-nums text-[#a59d8b] flex items-center gap-0.5">
                                  <Clock className="w-3 h-3" />
                                  {(previewTicks / 10).toFixed(0)}s
                                </span>
                                {locked && (
                                  <span className="text-[10px] font-bold text-[#f87171]">
                                    {t(lang, 'guildReqLevel', { lv: mission.requiredGuildLevel })}
                                  </span>
                                )}
                              </div>
                            </div>

                            {!locked && previewReward.specialtyMatched && idleRecruitedMembers.length > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-[#2a2216] border border-[#c89b3c]/60 text-[10px] font-bold text-[#fde68a] shrink-0">
                                ★{' '}
                                {t(lang, 'guildSpecialtyMatch', {
                                  pct: chosenMemberDef.specialtyBonusPct,
                                })}
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-[#b8b1a3]">{mLoc.desc}</p>

                          {/* Expected Yield Chips */}
                          <div className="flex flex-wrap gap-1.5 text-[10px] font-mono-nums pt-0.5">
                            <span className="px-1.5 py-0.5 rounded bg-black/40 text-[#ffd166]">
                              +{previewReward.gold}
                              {t(lang, 'goldUnit')}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/40 text-[#c084fc]">
                              +{previewReward.dust} {t(lang, 'dustLabel')}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-black/40 text-[#93c5fd]">
                              +{previewReward.guildXp} GXP
                            </span>
                            {previewReward.rep > 0 && previewReward.repFactionId && (
                              <span className="px-1.5 py-0.5 rounded bg-black/40 text-[#4ade80]">
                                +{previewReward.rep} {localizeFaction(lang, previewReward.repFactionId).name}
                              </span>
                            )}
                            {mission.lootChance && mission.lootMinRarity && (
                              <span className="px-1.5 py-0.5 rounded bg-[#221530] border border-[#c084fc]/40 text-[#e9d5ff]">
                                {t(lang, 'guildGearChance', {
                                  pct: Math.round(mission.lootChance * 100),
                                  rarity: localizeRarity(lang, mission.lootMinRarity),
                                })}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Assign & Dispatch Controls */}
                        <div className="pt-2 border-t border-white/10 space-y-2">
                          <div className="flex items-center gap-2">
                            <select
                              aria-label={t(lang, 'guildAssignMember')}
                              data-testid={`select-member-${mission.id}`}
                              disabled={locked || idleRecruitedMembers.length === 0}
                              value={chosenMemberId}
                              onChange={(e) =>
                                setSelectedMemberByMission((prev) => ({
                                  ...prev,
                                  [mission.id]: e.target.value,
                                }))
                              }
                              className="flex-1 min-w-0 px-2 py-1 rounded bg-[#0e121d] border border-white/15 text-xs text-[#ece6d8] focus:border-[#c89b3c] focus:outline-none"
                            >
                              {idleRecruitedMembers.length === 0 ? (
                                <option value="">{t(lang, 'guildNoIdleMembers')}</option>
                              ) : (
                                idleRecruitedMembers.map((ms) => {
                                  const def = GUILD_MEMBER_BY_ID[ms.id];
                                  if (!def) return null;
                                  const match = memberMatchesMission(def, mission);
                                  const name = lang === 'zh' ? def.nameZh : def.nameEn;
                                  return (
                                    <option key={ms.id} value={ms.id}>
                                      {name} (Lv {ms.level} · {localizeSpecialty(lang, def.specialty)}
                                      {match ? ` ★+${def.specialtyBonusPct}%` : ''})
                                    </option>
                                  );
                                })
                              )}
                            </select>

                            <label className="flex items-center gap-1 text-[11px] text-[#cfc7b4] whitespace-nowrap cursor-pointer">
                              <input
                                type="checkbox"
                                checked={autoRepeat}
                                onChange={(e) =>
                                  setAutoRepeatByMission((prev) => ({
                                    ...prev,
                                    [mission.id]: e.target.checked,
                                  }))
                                }
                                className="accent-[#c89b3c]"
                              />
                              {t(lang, 'guildAutoRepeat')}
                            </label>
                          </div>

                          <button
                            type="button"
                            data-testid={`dispatch-mission-${mission.id}`}
                            disabled={!canDispatch}
                            onClick={() => {
                              if (canDispatch) {
                                startGatheringMission(chosenMemberId, mission.id, autoRepeat);
                              }
                            }}
                            className={`w-full py-1.5 rounded text-xs font-bold border transition-colors ${
                              canDispatch
                                ? 'bg-gradient-to-b from-[#15803d] to-[#166534] border-[#4ade80] text-white hover:brightness-110 cursor-pointer'
                                : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                            }`}
                          >
                            {t(lang, 'guildDispatch')}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: GUILD ROSTER */}
          {tab === 'ROSTER' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {GUILD_MEMBERS.map((def) => {
                const state = guild.members.find((m) => m.id === def.id);
                if (!state) return null;
                const activeAssignment = guild.activeMissions.find((am) => am.memberId === def.id);
                const activeMissionLoc = activeAssignment
                  ? localizeGatheringMission(lang, activeAssignment.missionId)
                  : null;
                const speedBonus = Math.min(30, (state.level - 1) * 2);
                const yieldBonus = (state.level - 1) * 5;
                const memXpPct =
                  state.level >= 20
                    ? 100
                    : Math.min(100, (state.xp / Math.max(1, state.xpToNext)) * 100);
                const meetsLevel = guild.level >= def.requiredGuildLevel;
                const canRecruit =
                  !state.recruited && meetsLevel && snapshot.gold >= def.recruitGoldCost;

                return (
                  <div
                    key={def.id}
                    data-testid={`roster-member-${def.id}`}
                    className={`p-3.5 rounded-lg border flex flex-col justify-between gap-3 ${
                      state.recruited
                        ? 'bg-[#141826] border-white/15'
                        : 'bg-[#10131d] border-white/8'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-sm text-[#0c0e14] shrink-0"
                            style={{ backgroundColor: def.accentHex }}
                          >
                            {(lang === 'zh' ? def.nameZh : def.nameEn).slice(0, 1)}
                          </div>
                          <div>
                            <div className="font-display text-sm font-bold text-[#f4efe1]">
                              {lang === 'zh' ? def.nameZh : def.nameEn}
                            </div>
                            <div className="text-[11px] text-[#9b9587]">
                              {lang === 'zh' ? def.titleZh : def.titleEn}
                            </div>
                          </div>
                        </div>

                        {state.recruited ? (
                          activeAssignment ? (
                            <span className="px-2 py-0.5 rounded bg-[#14293a] border border-[#38bdf8]/50 text-[10px] font-bold text-[#7dd3fc]">
                              {t(lang, 'guildMemberOnMission')}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-[#12261a] border border-[#4ade80]/50 text-[10px] font-bold text-[#4ade80] flex items-center gap-1">
                              <Check className="w-3 h-3" />
                              {t(lang, 'guildMemberIdle')}
                            </span>
                          )
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-[#231d14] border border-[#c89b3c]/40 text-[10px] font-bold text-[#f0d078]">
                            {t(lang, 'guildMemberAvailable')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between text-[11px] bg-black/30 rounded px-2.5 py-1.5 border border-white/5">
                        <span className="text-[#bae6fd] font-semibold">
                          {localizeSpecialty(lang, def.specialty)}
                        </span>
                        <span className="text-[#fde68a] font-mono-nums font-semibold">
                          +{def.specialtyBonusPct}%
                        </span>
                      </div>

                      {state.recruited ? (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#c7c0b0] font-mono-nums">
                            <span>
                              {t(lang, 'guildMemberStats', {
                                lv: state.level,
                                spd: speedBonus,
                                yld: yieldBonus,
                              })}
                            </span>
                            <span className="text-[#9b9587]">
                              {t(lang, 'guildMemberMissionsDone', { n: state.missionsCompleted })}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-black/60 overflow-hidden">
                            <div
                              className="h-full transition-all duration-200"
                              style={{
                                width: `${memXpPct.toFixed(1)}%`,
                                backgroundColor: def.accentHex,
                              }}
                            />
                          </div>
                          {activeMissionLoc && (
                            <div className="text-[11px] text-[#7dd3fc]">
                              → {activeMissionLoc.name}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pt-1">
                          <button
                            type="button"
                            data-testid={`recruit-member-${def.id}`}
                            disabled={!canRecruit}
                            onClick={() => recruitGuildMember(def.id)}
                            className={`w-full py-1.5 rounded text-xs font-bold border flex items-center justify-center gap-1.5 transition-colors ${
                              canRecruit
                                ? 'bg-gradient-to-b from-[#7c3aed] to-[#5b21b6] border-[#c4b5fd] text-white hover:brightness-110 cursor-pointer'
                                : 'bg-[#181b24] border-white/10 text-[#6e6a62] cursor-not-allowed'
                            }`}
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {!meetsLevel
                              ? t(lang, 'guildReqLevel', { lv: def.requiredGuildLevel })
                              : t(lang, 'guildMemberRecruitBtn', { gold: def.recruitGoldCost })}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
