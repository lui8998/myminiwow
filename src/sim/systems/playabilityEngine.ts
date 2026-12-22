/**
 * Chronicles of Dawnshire — High-Playability Action-RPG & Roguelike Synergy Engine
 *
 * Pure TypeScript simulation module (zero Three/React/DOM imports):
 * 1. Warband Tactical Stances (Spearhead Assault / Phalanx Bulwark / Arcane Skirmish)
 * 2. Killstreak Fever Tiers (10x Blooded -> 25x Unstoppable -> 50x Rampage -> 100x Godlike)
 * 3. Perfect Dodge Counter-Window ("极限闪反": 2.5x Guaranteed Crit + Counter-Shockwave)
 * 4. Elemental Chain Reactions (Shatter Nova / Eclipse Judgment / Wildfire Detonation)
 * 5. Dynamic Live Mini-Bounties (real-time battlefield objectives with instant chest/gold payouts)
 * 6. Stackable Roguelike Synergy Boons & 2-Piece Set Bonuses (Executioner / Arcane Echo / Vanguard / Golden Crusade)
 */

import type { SeededRNG } from '../rng';
import type { DamageSchool } from '../types';
import type { WaveShrineBuffId } from './wavePacingEngine';

export type WarbandStance = 'SPEARHEAD' | 'PHALANX' | 'SKIRMISH';

export interface StanceModifiers {
  id: WarbandStance;
  nameZh: string;
  nameEn: string;
  shortZh: string;
  shortEn: string;
  descZh: string;
  descEn: string;
  accentHex: string;
  damageMult: number;
  damageTakenMult: number;
  healReceivedMult: number;
  critChanceBonus: number;
  hasteBonus: number;
  moveSpeedMult: number;
  threatMult: number;
  /** Offset adjustments (dx, dz) relative to standard party formation */
  formationSpread: number;
  frontlinePushX: number;
}

export const WARBAND_STANCES: Record<WarbandStance, StanceModifiers> = {
  SPEARHEAD: {
    id: 'SPEARHEAD',
    nameZh: '锋矢突击阵',
    nameEn: 'Spearhead Assault',
    shortZh: '锋矢突击',
    shortEn: 'Spearhead',
    descZh: '全队伤害 +12% · 暴击 +10% · 压迫前推爆发',
    descEn: '+12% Party Damage · +10% Crit · Aggressive Press',
    accentHex: '#f97316',
    damageMult: 1.12,
    damageTakenMult: 1.06,
    healReceivedMult: 1.0,
    critChanceBonus: 0.1,
    hasteBonus: 0.06,
    moveSpeedMult: 1.1,
    threatMult: 1.0,
    formationSpread: 0.92,
    frontlinePushX: 1.25,
  },
  PHALANX: {
    id: 'PHALANX',
    nameZh: '铁壁圆阵',
    nameEn: 'Phalanx Bulwark',
    shortZh: '铁壁圆阵',
    shortEn: 'Phalanx',
    descZh: '全队减伤 22% · 受治疗 +20% · 坦克仇恨 +35%',
    descEn: '-22% Damage Taken · +20% Healing · +35% Tank Threat',
    accentHex: '#38bdf8',
    damageMult: 0.95,
    damageTakenMult: 0.78,
    healReceivedMult: 1.2,
    critChanceBonus: 0,
    hasteBonus: 0,
    moveSpeedMult: 0.92,
    threatMult: 1.35,
    formationSpread: 0.72,
    frontlinePushX: -0.6,
  },
  SKIRMISH: {
    id: 'SKIRMISH',
    nameZh: '游击散阵',
    nameEn: 'Arcane Skirmish',
    shortZh: '游击散阵',
    shortEn: 'Skirmish',
    descZh: '移速 +22% · 施法/攻速 +16% · 自动分散规避红圈',
    descEn: '+22% Move Speed · +16% Haste · Wide AoE Spread',
    accentHex: '#a855f7',
    damageMult: 1.06,
    damageTakenMult: 0.94,
    healReceivedMult: 1.05,
    critChanceBonus: 0.05,
    hasteBonus: 0.16,
    moveSpeedMult: 1.22,
    threatMult: 1.05,
    formationSpread: 1.48,
    frontlinePushX: -0.2,
  },
};

export type FeverTier = 0 | 1 | 2 | 3 | 4;

export interface FeverTierDef {
  tier: FeverTier;
  minKills: number;
  nameZh: string;
  nameEn: string;
  accentHex: string;
  hasteBonus: number;
  critBonus: number;
  goldMultBonus: number;
}

export const FEVER_TIERS: readonly FeverTierDef[] = [
  { tier: 0, minKills: 0, nameZh: '蓄势', nameEn: 'Ready', accentHex: '#94a3b8', hasteBonus: 0, critBonus: 0, goldMultBonus: 0 },
  { tier: 1, minKills: 8, nameZh: '锋芒毕露', nameEn: 'Blooded', accentHex: '#38bdf8', hasteBonus: 0.1, critBonus: 0.06, goldMultBonus: 0.12 },
  { tier: 2, minKills: 20, nameZh: '势不可挡', nameEn: 'Unstoppable', accentHex: '#f59e0b', hasteBonus: 0.2, critBonus: 0.14, goldMultBonus: 0.25 },
  { tier: 3, minKills: 45, nameZh: '战神降临', nameEn: 'Rampage', accentHex: '#f97316', hasteBonus: 0.3, critBonus: 0.24, goldMultBonus: 0.4 },
  { tier: 4, minKills: 80, nameZh: '传奇狂热', nameEn: 'GODLIKE', accentHex: '#fde047', hasteBonus: 0.42, critBonus: 0.36, goldMultBonus: 0.65 },
];

export type ElementalReactionId = 'SHATTER_NOVA' | 'ECLIPSE_JUDGMENT' | 'WILDFIRE_DETONATION';

export interface ElementalReactionResult {
  reactionId: ElementalReactionId;
  labelZh: string;
  labelEn: string;
  school: DamageSchool;
  bonusDamageMult: number;
  aoeRadius: number;
  partyHealRatio: number;
}

export type RunSynergyTag = 'EXECUTIONER' | 'ARCANE_ECHO' | 'VANGUARD' | 'GOLDEN_CRUSADE';

export interface RunSynergyDef {
  tag: RunSynergyTag;
  nameZh: string;
  nameEn: string;
  bonusZh: string;
  bonusEn: string;
  accentHex: string;
  threshold: number;
}

export const RUN_SYNERGY_DEFS: Record<RunSynergyTag, RunSynergyDef> = {
  EXECUTIONER: {
    tag: 'EXECUTIONER',
    nameZh: '处决者羁绊',
    nameEn: 'Executioner',
    bonusZh: '2件：敌人阵亡时引发尸爆（18%最大生命范围伤害）',
    bonusEn: '2pc: Slain foes detonate for 18% Max HP AoE',
    accentHex: '#ef4444',
    threshold: 2,
  },
  ARCANE_ECHO: {
    tag: 'ARCANE_ECHO',
    nameZh: '奥术回响羁绊',
    nameEn: 'Arcane Echo',
    bonusZh: '2件：技能攻击有 28% 概率触发免费双重回响（+55%伤害）',
    bonusEn: '2pc: 28% chance for abilities to Echo (+55% bonus burst)',
    accentHex: '#a855f7',
    threshold: 2,
  },
  VANGUARD: {
    tag: 'VANGUARD',
    nameZh: '铁壁圣盾羁绊',
    nameEn: 'Vanguard',
    bonusZh: '2件：每 6 秒全队回复 6% 生命并反伤 15%',
    bonusEn: '2pc: Pulse 6% Party Heal every 6s & +15% Thorns',
    accentHex: '#38bdf8',
    threshold: 2,
  },
  GOLDEN_CRUSADE: {
    tag: 'GOLDEN_CRUSADE',
    nameZh: '黄金圣战羁绊',
    nameEn: 'Golden Crusade',
    bonusZh: '2件：金币掉落 +45%，每击杀 5 怪额外掉落奥术之尘',
    bonusEn: '2pc: +45% Gold & bonus Arcane Dust every 5 kills',
    accentHex: '#facc15',
    threshold: 2,
  },
};

export const SHRINE_BUFF_TO_SYNERGY: Record<WaveShrineBuffId, RunSynergyTag> = {
  WARLORD_MIGHT: 'EXECUTIONER',
  GALE_WARHORN: 'EXECUTIONER',
  ARCANE_WELLSPRING: 'ARCANE_ECHO',
  TITAN_BASTION: 'VANGUARD',
  LIGHT_RENEWAL: 'VANGUARD',
  PLUNDER_COMPASS: 'GOLDEN_CRUSADE',
};

export type LiveBountyKind =
  | 'SLAY_RAPID'
  | 'ELEMENTAL_COMBOS'
  | 'PERFECT_COUNTER'
  | 'STANCE_TACTICIAN';

export interface LiveBountyState {
  id: string;
  kind: LiveBountyKind;
  titleZh: string;
  titleEn: string;
  progress: number;
  target: number;
  rewardGold: number;
  rewardDust: number;
  completedCount: number;
}

export interface ElementalPrimerEntry {
  school: DamageSchool;
  expiresAtTick: number;
  cooldownUntilTick: number;
}

export interface PlayabilityState {
  stance: WarbandStance;
  feverKills: number;
  feverTimerTicks: number;
  feverTier: FeverTier;
  bestFeverKills: number;
  counterWindowTicks: number;
  counterStrikesLanded: number;
  reactionsTriggered: number;
  synergyCounts: Record<RunSynergyTag, number>;
  activeSynergies: RunSynergyTag[];
  bounty: LiveBountyState;
  bountiesCompleted: number;
  bountyStreak: number;
  synergyPulseTick: number;
  goldenKillsCounter: number;
  empoweredProcTicks: number;
  empoweredSkillId: string | null;
  empoweredProcsConsumed: number;
  bossStaggersTriggered: number;
}

export function createInitialBounty(seq = 1, kind: LiveBountyKind = 'SLAY_RAPID'): LiveBountyState {
  switch (kind) {
    case 'ELEMENTAL_COMBOS':
      return {
        id: `bounty-${seq}`,
        kind,
        titleZh: '元素连携大师：触发 2 次元素连锁爆裂',
        titleEn: 'Elemental Master: Trigger 2 Elemental Reactions',
        progress: 0,
        target: 2,
        rewardGold: 85 + seq * 20,
        rewardDust: 3 + Math.floor(seq / 2),
        completedCount: seq - 1,
      };
    case 'PERFECT_COUNTER':
      return {
        id: `bounty-${seq}`,
        kind,
        titleZh: '极限破招：闪避红圈或打断读条触发反击',
        titleEn: 'Perfect Counter: Dodge Hazard or Interrupt Cast',
        progress: 0,
        target: 1,
        rewardGold: 110 + seq * 25,
        rewardDust: 4 + Math.floor(seq / 2),
        completedCount: seq - 1,
      };
    case 'STANCE_TACTICIAN':
      return {
        id: `bounty-${seq}`,
        kind,
        titleZh: '战阵指挥官：切换战阵并击杀 6 名敌人',
        titleEn: 'Tactician: Switch Stance & Slay 6 Foes',
        progress: 0,
        target: 6,
        rewardGold: 75 + seq * 18,
        rewardDust: 3 + Math.floor(seq / 2),
        completedCount: seq - 1,
      };
    case 'SLAY_RAPID':
    default:
      return {
        id: `bounty-${seq}`,
        kind: 'SLAY_RAPID',
        titleZh: '狂热清剿令：连斩 8 名敌人',
        titleEn: 'Fever Hunt: Slay 8 Foes in Combat',
        progress: 0,
        target: 8,
        rewardGold: 70 + seq * 18,
        rewardDust: 2 + Math.floor(seq / 2),
        completedCount: seq - 1,
      };
  }
}

export function createInitialPlayabilityState(): PlayabilityState {
  return {
    stance: 'SPEARHEAD',
    feverKills: 0,
    feverTimerTicks: 0,
    feverTier: 0,
    bestFeverKills: 0,
    counterWindowTicks: 0,
    counterStrikesLanded: 0,
    reactionsTriggered: 0,
    synergyCounts: {
      EXECUTIONER: 0,
      ARCANE_ECHO: 0,
      VANGUARD: 0,
      GOLDEN_CRUSADE: 0,
    },
    activeSynergies: [],
    bounty: createInitialBounty(1, 'SLAY_RAPID'),
    bountiesCompleted: 0,
    bountyStreak: 0,
    synergyPulseTick: 0,
    goldenKillsCounter: 0,
    empoweredProcTicks: 0,
    empoweredSkillId: null,
    empoweredProcsConsumed: 0,
    bossStaggersTriggered: 0,
  };
}

export function normalizePlayabilityState(raw?: Partial<PlayabilityState> | null): PlayabilityState {
  const base = createInitialPlayabilityState();
  if (!raw) return base;
  const counts: Record<RunSynergyTag, number> = {
    EXECUTIONER: Math.max(0, Math.floor(raw.synergyCounts?.EXECUTIONER ?? 0)),
    ARCANE_ECHO: Math.max(0, Math.floor(raw.synergyCounts?.ARCANE_ECHO ?? 0)),
    VANGUARD: Math.max(0, Math.floor(raw.synergyCounts?.VANGUARD ?? 0)),
    GOLDEN_CRUSADE: Math.max(0, Math.floor(raw.synergyCounts?.GOLDEN_CRUSADE ?? 0)),
  };
  const activeSynergies = (Object.keys(counts) as RunSynergyTag[]).filter(
    (tag) => counts[tag] >= RUN_SYNERGY_DEFS[tag].threshold,
  );
  const stance: WarbandStance =
    raw.stance === 'PHALANX' || raw.stance === 'SKIRMISH' || raw.stance === 'SPEARHEAD'
      ? raw.stance
      : 'SPEARHEAD';
  return {
    stance,
    feverKills: Math.max(0, Math.floor(raw.feverKills ?? 0)),
    feverTimerTicks: Math.max(0, Math.floor(raw.feverTimerTicks ?? 0)),
    feverTier: computeFeverTier(raw.feverKills ?? 0),
    bestFeverKills: Math.max(0, Math.floor(raw.bestFeverKills ?? 0)),
    counterWindowTicks: Math.max(0, Math.floor(raw.counterWindowTicks ?? 0)),
    counterStrikesLanded: Math.max(0, Math.floor(raw.counterStrikesLanded ?? 0)),
    reactionsTriggered: Math.max(0, Math.floor(raw.reactionsTriggered ?? 0)),
    synergyCounts: counts,
    activeSynergies,
    bounty: raw.bounty && typeof raw.bounty.target === 'number' ? { ...raw.bounty } : base.bounty,
    bountiesCompleted: Math.max(0, Math.floor(raw.bountiesCompleted ?? 0)),
    bountyStreak: Math.max(0, Math.floor(raw.bountyStreak ?? 0)),
    synergyPulseTick: Math.max(0, Math.floor(raw.synergyPulseTick ?? 0)),
    goldenKillsCounter: Math.max(0, Math.floor(raw.goldenKillsCounter ?? 0)),
    empoweredProcTicks: Math.max(0, Math.floor(raw.empoweredProcTicks ?? 0)),
    empoweredSkillId: typeof raw.empoweredSkillId === 'string' ? raw.empoweredSkillId : null,
    empoweredProcsConsumed: Math.max(0, Math.floor(raw.empoweredProcsConsumed ?? 0)),
    bossStaggersTriggered: Math.max(0, Math.floor(raw.bossStaggersTriggered ?? 0)),
  };
}

export function computeFeverTier(kills: number): FeverTier {
  if (kills >= 80) return 4;
  if (kills >= 45) return 3;
  if (kills >= 20) return 2;
  if (kills >= 8) return 1;
  return 0;
}

export function getFeverModifiers(state: PlayabilityState): FeverTierDef {
  return FEVER_TIERS[state.feverTier] ?? FEVER_TIERS[0];
}

export function recordFeverKill(state: PlayabilityState): { tierUp: boolean; newTier: FeverTier } {
  const prevTier = state.feverTier;
  state.feverKills += 1;
  state.feverTimerTicks = 110; // 11 seconds before killstreak fever decays
  if (state.feverKills > state.bestFeverKills) {
    state.bestFeverKills = state.feverKills;
  }
  state.feverTier = computeFeverTier(state.feverKills);
  return { tierUp: state.feverTier > prevTier, newTier: state.feverTier };
}

export function tickPlayabilityTimers(state: PlayabilityState, inRespite: boolean): void {
  // Freeze fever timer during safe campfire respite so player never loses their streak while shopping!
  if (!inRespite && state.feverTimerTicks > 0) {
    state.feverTimerTicks -= 1;
    if (state.feverTimerTicks === 0) {
      state.feverKills = 0;
      state.feverTier = 0;
    }
  }
  if (state.counterWindowTicks > 0) {
    state.counterWindowTicks -= 1;
  }
  if (!inRespite && state.empoweredProcTicks > 0) {
    state.empoweredProcTicks -= 1;
    if (state.empoweredProcTicks === 0) {
      state.empoweredSkillId = null;
    }
  }
}

export function triggerPerfectCounterWindow(state: PlayabilityState, durationTicks = 22): void {
  state.counterWindowTicks = Math.max(state.counterWindowTicks, durationTicks);
}

export function consumePerfectCounterStrike(state: PlayabilityState): boolean {
  if (state.counterWindowTicks <= 0) return false;
  state.counterWindowTicks = 0;
  state.counterStrikesLanded += 1;
  return true;
}

/**
 * Primes a free, instant +65% Empowered Proc on a signature MC skill.
 */
export function triggerEmpoweredProc(
  state: PlayabilityState,
  skillId: string,
  durationTicks = 60,
): void {
  state.empoweredSkillId = skillId;
  state.empoweredProcTicks = Math.max(state.empoweredProcTicks, durationTicks);
}

export function consumeEmpoweredProc(state: PlayabilityState, skillId: string): boolean {
  if (state.empoweredProcTicks <= 0 || state.empoweredSkillId !== skillId) {
    return false;
  }
  state.empoweredProcTicks = 0;
  state.empoweredSkillId = null;
  state.empoweredProcsConsumed += 1;
  return true;
}

/**
 * Depletes a Boss/Elite unit's Stagger Guard Gauge; reaching 0 triggers a 4.0s Stagger Break (+50% dmg vuln).
 */
export function applyStaggerDamage(
  unit: { stagger?: number; maxStagger?: number; staggeredTicks?: number },
  amount: number,
  staggerDurationTicks = 40,
): { broken: boolean; remaining: number } {
  if (!unit.maxStagger || unit.maxStagger <= 0) {
    return { broken: false, remaining: 0 };
  }
  if ((unit.staggeredTicks ?? 0) > 0) {
    return { broken: false, remaining: 0 };
  }
  const cur = unit.stagger ?? unit.maxStagger;
  const next = Math.max(0, cur - Math.max(0, amount));
  unit.stagger = next;
  if (next <= 0) {
    unit.staggeredTicks = staggerDurationTicks;
    return { broken: true, remaining: 0 };
  }
  return { broken: false, remaining: next };
}

export function getBountyStreakMultiplier(streak: number): number {
  if (streak >= 6) return 3.0;
  if (streak >= 4) return 2.5;
  if (streak >= 3) return 2.0;
  if (streak >= 2) return 1.5;
  if (streak >= 1) return 1.25;
  return 1.0;
}

/**
 * Resolves Warcraft Elemental Chain Reactions when a primed enemy is struck by a catalytic school.
 */
export function evaluateElementalReaction(
  primers: Map<string, ElementalPrimerEntry>,
  targetId: string,
  incomingSchool: DamageSchool,
  currentTick: number,
): ElementalReactionResult | null {
  const existing = primers.get(targetId);

  if (existing && currentTick <= existing.expiresAtTick && currentTick >= existing.cooldownUntilTick) {
    const a = existing.school;
    const b = incomingSchool;
    let reaction: ElementalReactionResult | null = null;

    if ((a === 'FROST' && (b === 'PHYSICAL' || b === 'FIRE')) || (b === 'FROST' && a === 'FIRE')) {
      reaction = {
        reactionId: 'SHATTER_NOVA',
        labelZh: '碎冰爆裂!',
        labelEn: 'SHATTER NOVA!',
        school: 'FROST',
        bonusDamageMult: 0.65,
        aoeRadius: 3.6,
        partyHealRatio: 0,
      };
    } else if (
      (a === 'HOLY' && (b === 'SHADOW' || b === 'ARCANE')) ||
      ((a === 'SHADOW' || a === 'ARCANE') && b === 'HOLY')
    ) {
      reaction = {
        reactionId: 'ECLIPSE_JUDGMENT',
        labelZh: '圣蚀天罚!',
        labelEn: 'ECLIPSE JUDGMENT!',
        school: 'HOLY',
        bonusDamageMult: 0.58,
        aoeRadius: 3.4,
        partyHealRatio: 0.14,
      };
    } else if (
      (a === 'FIRE' && (b === 'NATURE' || b === 'SHADOW')) ||
      ((a === 'NATURE' || a === 'SHADOW') && b === 'FIRE')
    ) {
      reaction = {
        reactionId: 'WILDFIRE_DETONATION',
        labelZh: '烈焰毒爆!',
        labelEn: 'WILDFIRE BLAST!',
        school: 'FIRE',
        bonusDamageMult: 0.62,
        aoeRadius: 3.8,
        partyHealRatio: 0,
      };
    }

    if (reaction) {
      primers.set(targetId, {
        school: incomingSchool,
        expiresAtTick: currentTick,
        cooldownUntilTick: currentTick + 16, // 1.6s reaction ICD per target for crisp cadence
      });
      return reaction;
    }
  }

  // Prime the target if the incoming school is an elemental primer
  if (
    incomingSchool === 'FROST' ||
    incomingSchool === 'FIRE' ||
    incomingSchool === 'HOLY' ||
    incomingSchool === 'ARCANE' ||
    incomingSchool === 'SHADOW' ||
    incomingSchool === 'NATURE'
  ) {
    const prevCd = existing?.cooldownUntilTick ?? 0;
    primers.set(targetId, {
      school: incomingSchool,
      expiresAtTick: currentTick + 50, // 5.0s primer window
      cooldownUntilTick: prevCd,
    });
  }

  return null;
}

export function addSynergyFromShrineBuff(
  state: PlayabilityState,
  buffId: WaveShrineBuffId,
): { tag: RunSynergyTag; unlockedSetBonus: boolean } {
  const tag = SHRINE_BUFF_TO_SYNERGY[buffId] ?? 'EXECUTIONER';
  const prev = state.synergyCounts[tag] ?? 0;
  const next = prev + 1;
  state.synergyCounts[tag] = next;
  const threshold = RUN_SYNERGY_DEFS[tag].threshold;
  const unlockedSetBonus = prev < threshold && next >= threshold;
  if (next >= threshold && !state.activeSynergies.includes(tag)) {
    state.activeSynergies.push(tag);
  }
  return { tag, unlockedSetBonus };
}

const BOUNTY_ROTATION: readonly LiveBountyKind[] = [
  'SLAY_RAPID',
  'ELEMENTAL_COMBOS',
  'PERFECT_COUNTER',
  'STANCE_TACTICIAN',
];

export function advanceLiveBounty(
  state: PlayabilityState,
  kind: LiveBountyKind,
  delta = 1,
  rng?: SeededRNG | null,
): {
  completed: boolean;
  rewardGold: number;
  rewardDust: number;
  streakMult: number;
  nextBounty?: LiveBountyState;
} {
  if (state.bounty.kind !== kind) {
    return { completed: false, rewardGold: 0, rewardDust: 0, streakMult: getBountyStreakMultiplier(state.bountyStreak) };
  }
  state.bounty.progress = Math.min(state.bounty.target, state.bounty.progress + delta);
  if (state.bounty.progress < state.bounty.target) {
    return { completed: false, rewardGold: 0, rewardDust: 0, streakMult: getBountyStreakMultiplier(state.bountyStreak) };
  }

  state.bountyStreak += 1;
  const streakMult = getBountyStreakMultiplier(state.bountyStreak);
  const rewardGold = Math.round(state.bounty.rewardGold * streakMult);
  const rewardDust = Math.max(1, Math.round(state.bounty.rewardDust * streakMult));
  state.bountiesCompleted += 1;
  // Pick next distinct bounty kind deterministically
  const candidates = BOUNTY_ROTATION.filter((k) => k !== kind);
  const idx = rng
    ? Math.floor(rng.next() * candidates.length)
    : state.bountiesCompleted % candidates.length;
  const nextKind = candidates[idx] ?? 'SLAY_RAPID';
  state.bounty = createInitialBounty(state.bountiesCompleted + 1, nextKind);
  return { completed: true, rewardGold, rewardDust, streakMult, nextBounty: state.bounty };
}
