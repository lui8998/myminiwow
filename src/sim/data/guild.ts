/**
 * Pure TypeScript Guild, Global Perks, Auxiliary Members & Idle Gathering Missions data & math.
 * Zero DOM, React, or Three.js dependencies.
 */

import type {
  FactionId,
  GatheringSpecialty,
  GuildBonuses,
  GuildMemberState,
  GuildPerkId,
  GuildState,
} from '../types';

export interface GuildPerkDef {
  id: GuildPerkId;
  maxRank: number;
  baseGoldCost: number;
  goldCostStep: number;
  requiredGuildLevel: number;
  iconKey: 'XP' | 'GOLD' | 'DUST' | 'REP' | 'BANNER' | 'HARVEST';
  perRank: {
    xpPct?: number;
    goldPct?: number;
    dustPct?: number;
    repPct?: number;
    combatPowerPct?: number;
    missionSpeedPct?: number;
    missionYieldPct?: number;
  };
}

export interface GuildMemberDef {
  id: string;
  nameEn: string;
  nameZh: string;
  titleEn: string;
  titleZh: string;
  specialty: GatheringSpecialty;
  specialtyBonusPct: number;
  recruitGoldCost: number;
  requiredGuildLevel: number;
  startsRecruited: boolean;
  accentHex: string;
}

export interface GatheringMissionDef {
  id: string;
  specialty: GatheringSpecialty;
  durationTicks: number; // 10 ticks = 1 second
  requiredGuildLevel: number;
  baseGold: number;
  baseDust: number;
  baseGuildXp: number;
  baseMemberXp: number;
  repFactionId?: FactionId;
  baseRep?: number;
  lootChance?: number;
  lootMinRarity?: 'UNCOMMON' | 'RARE';
  lootItemLevelOffset?: number;
}

export const GUILD_PERKS: GuildPerkDef[] = [
  {
    id: 'fast_track',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 75,
    requiredGuildLevel: 1,
    iconKey: 'XP',
    perRank: { xpPct: 6 },
  },
  {
    id: 'cash_flow',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 80,
    requiredGuildLevel: 1,
    iconKey: 'GOLD',
    perRank: { goldPct: 8 },
  },
  {
    id: 'guild_war_banner',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 110,
    requiredGuildLevel: 1,
    iconKey: 'BANNER',
    perRank: { combatPowerPct: 4 },
  },
  {
    id: 'arcane_reclamation',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 85,
    requiredGuildLevel: 1,
    iconKey: 'DUST',
    perRank: { dustPct: 12 },
  },
  {
    id: 'for_great_justice',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 90,
    requiredGuildLevel: 1,
    iconKey: 'REP',
    perRank: { repPct: 10 },
  },
  {
    id: 'bountiful_harvest',
    maxRank: 5,
    baseGoldCost: 0,
    goldCostStep: 95,
    requiredGuildLevel: 1,
    iconKey: 'HARVEST',
    perRank: { missionSpeedPct: 8, missionYieldPct: 10 },
  },
];

export const GUILD_PERK_BY_ID: Record<GuildPerkId, GuildPerkDef> = Object.fromEntries(
  GUILD_PERKS.map((p) => [p.id, p]),
) as Record<GuildPerkId, GuildPerkDef>;

export const GUILD_MEMBERS: GuildMemberDef[] = [
  {
    id: 'mem_bramwell',
    nameEn: 'Bramwell Ironpick',
    nameZh: '布拉姆·铁镐',
    titleEn: 'Dwarven Master Miner',
    titleZh: '矮人采矿大师',
    specialty: 'MINING',
    specialtyBonusPct: 25,
    recruitGoldCost: 0,
    requiredGuildLevel: 1,
    startsRecruited: true,
    accentHex: '#f59e0b',
  },
  {
    id: 'mem_lyra',
    nameEn: 'Lyra Leafwhisper',
    nameZh: '莱拉·叶语',
    titleEn: 'Glade Herbalist',
    titleZh: '林地草药师',
    specialty: 'HERBALISM',
    specialtyBonusPct: 25,
    recruitGoldCost: 0,
    requiredGuildLevel: 1,
    startsRecruited: true,
    accentHex: '#4ade80',
  },
  {
    id: 'mem_toren',
    nameEn: 'Toren Runeweaver',
    nameZh: '托伦·符文织者',
    titleEn: 'Arcane Enchanter',
    titleZh: '奥术附魔师',
    specialty: 'ENCHANTING',
    specialtyBonusPct: 30,
    recruitGoldCost: 140,
    requiredGuildLevel: 1,
    startsRecruited: false,
    accentHex: '#38bdf8',
  },
  {
    id: 'mem_kragga',
    nameEn: 'Kragga Swiftpaw',
    nameZh: '克拉加·迅爪',
    titleEn: 'Outrider & Skinner',
    titleZh: '荒野斥候与剥皮师',
    specialty: 'SCOUTING',
    specialtyBonusPct: 30,
    recruitGoldCost: 260,
    requiredGuildLevel: 2,
    startsRecruited: false,
    accentHex: '#fb7185',
  },
  {
    id: 'mem_vaelis',
    nameEn: 'Vaelis Emberforge',
    nameZh: '瓦利斯·余烬锻师',
    titleEn: 'Expedition Quartermaster',
    titleZh: '远征军需官',
    specialty: 'EXPEDITION',
    specialtyBonusPct: 35,
    recruitGoldCost: 520,
    requiredGuildLevel: 3,
    startsRecruited: false,
    accentHex: '#c084fc',
  },
];

export const GUILD_MEMBER_BY_ID: Record<string, GuildMemberDef> = Object.fromEntries(
  GUILD_MEMBERS.map((m) => [m.id, m]),
);

export const GATHERING_MISSIONS: GatheringMissionDef[] = [
  {
    id: 'mis_copper_vein',
    specialty: 'MINING',
    durationTicks: 180, // 18s
    requiredGuildLevel: 1,
    baseGold: 32,
    baseDust: 5,
    baseGuildXp: 45,
    baseMemberXp: 35,
    repFactionId: 'sunspire_vanguard',
    baseRep: 8,
  },
  {
    id: 'mis_sunleaf_herbs',
    specialty: 'HERBALISM',
    durationTicks: 260, // 26s
    requiredGuildLevel: 1,
    baseGold: 42,
    baseDust: 7,
    baseGuildXp: 60,
    baseMemberXp: 45,
    repFactionId: 'sunspire_vanguard',
    baseRep: 18,
  },
  {
    id: 'mis_leyline_siphon',
    specialty: 'ENCHANTING',
    durationTicks: 400, // 40s
    requiredGuildLevel: 1,
    baseGold: 38,
    baseDust: 16,
    baseGuildXp: 85,
    baseMemberXp: 65,
    repFactionId: 'emerald_expedition',
    baseRep: 15,
  },
  {
    id: 'mis_wilds_pelts',
    specialty: 'SCOUTING',
    durationTicks: 540, // 54s
    requiredGuildLevel: 1,
    baseGold: 78,
    baseDust: 10,
    baseGuildXp: 110,
    baseMemberXp: 85,
    repFactionId: 'emerald_expedition',
    baseRep: 24,
    lootChance: 0.75,
    lootMinRarity: 'UNCOMMON',
    lootItemLevelOffset: 1,
  },
  {
    id: 'mis_frostcore_haul',
    specialty: 'MINING',
    durationTicks: 750, // 75s
    requiredGuildLevel: 2,
    baseGold: 135,
    baseDust: 22,
    baseGuildXp: 165,
    baseMemberXp: 120,
    repFactionId: 'ironforge_hearthguard',
    baseRep: 40,
  },
  {
    id: 'mis_molten_salvage',
    specialty: 'ENCHANTING',
    durationTicks: 1000, // 100s
    requiredGuildLevel: 3,
    baseGold: 190,
    baseDust: 36,
    baseGuildXp: 240,
    baseMemberXp: 170,
    repFactionId: 'argent_dawnblade',
    baseRep: 55,
    lootChance: 1.0,
    lootMinRarity: 'RARE',
    lootItemLevelOffset: 3,
  },
];

export const GATHERING_MISSION_BY_ID: Record<string, GatheringMissionDef> = Object.fromEntries(
  GATHERING_MISSIONS.map((m) => [m.id, m]),
);

export const MAX_GUILD_LEVEL = 25;
export const GUILD_DONATE_GOLD_COST = 75;
export const GUILD_DONATE_XP_GAIN = 90;

export function guildXpForLevel(level: number): number {
  return Math.floor(200 * Math.pow(Math.max(1, level), 1.45));
}

export function memberXpForLevel(level: number): number {
  return Math.floor(80 * Math.pow(Math.max(1, level), 1.38));
}

export function getPerkUpgradeGoldCost(perk: GuildPerkDef, currentRank: number): number {
  if (currentRank <= 0) return perk.baseGoldCost;
  return perk.baseGoldCost + perk.goldCostStep * currentRank;
}

export function createInitialGuildState(): GuildState {
  const members: GuildMemberState[] = GUILD_MEMBERS.map((def) => ({
    id: def.id,
    recruited: def.startsRecruited,
    level: 1,
    xp: 0,
    xpToNext: memberXpForLevel(1),
    missionsCompleted: 0,
  }));

  return {
    name: 'Dawnbreak Vanguard',
    level: 1,
    xp: 0,
    xpToNext: guildXpForLevel(1),
    perkPointsAvailable: 2,
    perks: {
      fast_track: 0,
      cash_flow: 0,
      guild_war_banner: 0,
      arcane_reclamation: 0,
      for_great_justice: 0,
      bountiful_harvest: 0,
    },
    members,
    activeMissions: [],
    totalMissionsCompleted: 0,
  };
}

export function computeGuildBonuses(guild?: GuildState): GuildBonuses {
  const bonuses: GuildBonuses = {
    xpPct: 0,
    goldPct: 0,
    dustPct: 0,
    repPct: 0,
    combatPowerPct: 0,
    missionSpeedPct: 0,
    missionYieldPct: 0,
  };
  if (!guild) return bonuses;

  for (const perk of GUILD_PERKS) {
    const rank = Math.max(0, Math.min(perk.maxRank, guild.perks[perk.id] ?? 0));
    if (rank <= 0) continue;
    if (perk.perRank.xpPct) bonuses.xpPct += perk.perRank.xpPct * rank;
    if (perk.perRank.goldPct) bonuses.goldPct += perk.perRank.goldPct * rank;
    if (perk.perRank.dustPct) bonuses.dustPct += perk.perRank.dustPct * rank;
    if (perk.perRank.repPct) bonuses.repPct += perk.perRank.repPct * rank;
    if (perk.perRank.combatPowerPct) bonuses.combatPowerPct += perk.perRank.combatPowerPct * rank;
    if (perk.perRank.missionSpeedPct) bonuses.missionSpeedPct += perk.perRank.missionSpeedPct * rank;
    if (perk.perRank.missionYieldPct) bonuses.missionYieldPct += perk.perRank.missionYieldPct * rank;
  }

  return bonuses;
}

export function memberMatchesMission(memberDef: GuildMemberDef, missionDef: GatheringMissionDef): boolean {
  return memberDef.specialty === 'EXPEDITION' || memberDef.specialty === missionDef.specialty;
}

export function computeMissionDurationTicks(
  missionDef: GatheringMissionDef,
  memberState: GuildMemberState,
  bonuses: GuildBonuses,
): number {
  const memberSpeedPct = Math.min(30, (memberState.level - 1) * 2);
  const totalSpeedReductionPct = Math.min(60, bonuses.missionSpeedPct + memberSpeedPct);
  return Math.max(40, Math.round(missionDef.durationTicks * (1 - totalSpeedReductionPct / 100)));
}

export interface ComputedMissionReward {
  gold: number;
  dust: number;
  guildXp: number;
  memberXp: number;
  rep: number;
  repFactionId?: FactionId;
  specialtyMatched: boolean;
}

export function computeMissionRewards(
  missionDef: GatheringMissionDef,
  memberDef: GuildMemberDef,
  memberState: GuildMemberState,
  bonuses: GuildBonuses,
  avgPartyLevel: number,
): ComputedMissionReward {
  const specialtyMatched = memberMatchesMission(memberDef, missionDef);
  const specPct = specialtyMatched ? memberDef.specialtyBonusPct : 0;
  const memberLvlPct = (memberState.level - 1) * 5;
  const yieldMult = 1 + (bonuses.missionYieldPct + specPct + memberLvlPct) / 100;
  const partyScale = 1 + Math.max(0, avgPartyLevel - 1) * 0.08;

  const gold = Math.round(missionDef.baseGold * yieldMult * partyScale * (1 + bonuses.goldPct / 100));
  const dust = Math.round(missionDef.baseDust * yieldMult * (1 + bonuses.dustPct / 100));
  const guildXp = Math.round(missionDef.baseGuildXp * (1 + specPct / 200));
  const memberXp = Math.round(missionDef.baseMemberXp * (specialtyMatched ? 1.2 : 1.0));
  const rep = missionDef.baseRep
    ? Math.round(missionDef.baseRep * yieldMult * (1 + bonuses.repPct / 100))
    : 0;

  return {
    gold,
    dust,
    guildXp,
    memberXp,
    rep,
    repFactionId: missionDef.repFactionId,
    specialtyMatched,
  };
}
